import type {
  CallbackResponse,
  HeadersReceivedResponse,
  OnBeforeRequestListenerDetails,
  OnHeadersReceivedListenerDetails,
  Session,
} from 'electron';
import { isTrimmable } from '../../domain/resources/page-diet';

type BeforeRequestHandler = (
  details: OnBeforeRequestListenerDetails,
  callback: (response: CallbackResponse) => void,
) => void;

type HeadersHandler = (
  details: OnHeadersReceivedListenerDetails,
  callback: (response: HeadersReceivedResponse) => void,
) => void;

/** O pedido (ou a resposta) é de uma página com JavaScript desligado (FEAT-093). */
export type ScriptsOffCheck = (details: {
  webContentsId?: number;
  url: string;
  resourceType: string;
}) => boolean;

/** Política que não deixa rodar script nenhum, nem o embutido no HTML (FEAT-093). */
export const NO_SCRIPTS_POLICY = "script-src 'none'";

/** A resposta com a política a mais; várias CSPs valem juntas, então a do site continua. */
export function withNoScriptsPolicy(
  headers: Record<string, string[] | string> | undefined,
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const [name, value] of Object.entries(headers ?? {})) {
    result[name] = Array.isArray(value) ? [...value] : [value];
  }
  const key =
    Object.keys(result).find((name) => name.toLowerCase() === 'content-security-policy') ??
    'Content-Security-Policy';
  result[key] = [...(result[key] ?? []), NO_SCRIPTS_POLICY];
  return result;
}

/** Examina um pedido de um conteúdo vigiado; `true` cancela. */
export type RequestInspector = (details: OnBeforeRequestListenerDetails) => boolean;

const ALL_URLS = { urls: ['<all_urls>'] };

const isDocument = (resourceType: string) =>
  resourceType === 'mainFrame' || resourceType === 'subFrame';

/**
 * Dono único do `webRequest.onBeforeRequest` de uma sessão. O Electron aceita um só ouvinte por
 * evento; o bloqueador (Ghostery), o corte de rede da aba (FEAT-054), o escudo de formulário
 * (FEAT-055), a dieta de página (FEAT-059), o modo cofre (FEAT-060) e os incorporados (FEAT-121) passam por aqui. O ouvinte só existe enquanto
 * alguém precisa dele: sem bloqueador, sem aba cortada e sem conteúdo vigiado, nenhum pedido
 * passa por código do Glove.
 */
export class RequestGate {
  private handler: BeforeRequestHandler | null = null;
  /** Conteúdos web cuja rede foi cortada: nenhum pedido novo sai deles. */
  private readonly cut = new Set<number>();
  /** Conteúdos cujos pedidos são examinados antes de sair. */
  private readonly inspectors = new Map<number, RequestInspector>();
  /** Conteúdos em dieta: o que é pesado e dispensável não sai, e cada pedido parado é avisado. */
  private readonly trimmed = new Map<number, () => void>();
  /** Examina todo pedido da sessão enquanto há site em modo cofre (FEAT-060). */
  private vault: RequestInspector | null = null;
  /** Páginas com JavaScript desligado (FEAT-093): script não sai e o HTML ganha a CSP. */
  private scriptsOff: ScriptsOffCheck | null = null;
  /** Sites de golpe e malware (FEAT-119): só páginas e frames são conferidos. */
  private danger: RequestInspector | null = null;
  /** Vídeos e posts incorporados que só carregam ao clicar (FEAT-121): só quadros. */
  private embeds: RequestInspector | null = null;
  /** O `onHeadersReceived` do bloqueador; também tem um dono só. */
  private headersHandler: HeadersHandler | null = null;
  /** Lê as respostas sem mudar nada (o `Onion-Location` das janelas Tor, FEAT-116). */
  private headersObserver: ((details: OnHeadersReceivedListenerDetails) => void) | null = null;
  private installed = false;
  private headersInstalled = false;

  constructor(private readonly session: Session) {}

  /** O bloqueador entra (ou sai, com `null`). */
  setHandler(handler: BeforeRequestHandler | null): void {
    this.handler = handler;
    this.sync();
  }

  setCut(contentsId: number, cut: boolean): void {
    if (cut) this.cut.add(contentsId);
    else this.cut.delete(contentsId);
    this.sync();
  }

  /** Passa a examinar (ou para, com `null`) os pedidos do conteúdo. */
  setInspector(contentsId: number, inspector: RequestInspector | null): void {
    if (inspector) this.inspectors.set(contentsId, inspector);
    else this.inspectors.delete(contentsId);
    this.sync();
  }

  /** Põe (ou tira, com `null`) o conteúdo em dieta (FEAT-059). */
  setTrimmed(contentsId: number, onTrimmed: (() => void) | null): void {
    if (onTrimmed) this.trimmed.set(contentsId, onTrimmed);
    else this.trimmed.delete(contentsId);
    this.sync();
  }

  /** Passa a examinar (ou para, com `null`) todo pedido da sessão pelo modo cofre. */
  setVault(inspector: RequestInspector | null): void {
    this.vault = inspector;
    this.sync();
  }

  /** O bloqueador entra (ou sai, com `null`) nas respostas. */
  setHeadersHandler(handler: HeadersHandler | null): void {
    this.headersHandler = handler;
    this.sync();
  }

  /** Passa a ler (ou para, com `null`) as respostas, sem mudá-las. */
  setHeadersObserver(observer: ((details: OnHeadersReceivedListenerDetails) => void) | null): void {
    this.headersObserver = observer;
    this.syncHeaders();
  }

  /** Passa a conferir (ou para, com `null`) as páginas e frames contra a lista de perigo. */
  setDanger(inspector: RequestInspector | null): void {
    this.danger = inspector;
    this.sync();
  }

  /** Passa a conferir (ou para, com `null`) os quadros incorporados (FEAT-121). */
  setEmbeds(inspector: RequestInspector | null): void {
    this.embeds = inspector;
    this.sync();
  }

  /** Passa a conferir (ou para, com `null`) as páginas com JavaScript desligado (FEAT-093). */
  setScriptsOff(check: ScriptsOffCheck | null): void {
    this.scriptsOff = check;
    this.sync();
  }

  private sync(): void {
    this.syncHeaders();
    const needed =
      this.handler !== null ||
      this.cut.size > 0 ||
      this.inspectors.size > 0 ||
      this.trimmed.size > 0 ||
      this.vault !== null ||
      this.scriptsOff !== null ||
      this.danger !== null ||
      this.embeds !== null;
    if (needed === this.installed) return;
    this.installed = needed;
    if (!needed) {
      this.session.webRequest.onBeforeRequest(null);
      return;
    }
    this.session.webRequest.onBeforeRequest(ALL_URLS, (details, callback) => {
      this.handle(details, callback);
    });
  }

  private syncHeaders(): void {
    const needed =
      this.headersHandler !== null || this.scriptsOff !== null || this.headersObserver !== null;
    if (needed === this.headersInstalled) return;
    this.headersInstalled = needed;
    if (!needed) {
      this.session.webRequest.onHeadersReceived(null);
      return;
    }
    this.session.webRequest.onHeadersReceived(ALL_URLS, (details, callback) => {
      this.handleHeaders(details, callback);
    });
  }

  private handleHeaders(
    details: OnHeadersReceivedListenerDetails,
    callback: (response: HeadersReceivedResponse) => void,
  ): void {
    this.headersObserver?.(details);
    const noScripts = isDocument(details.resourceType) && this.scriptsOff?.(details) === true;
    const finish = (response: HeadersReceivedResponse) => {
      if (!noScripts || response.cancel === true) {
        callback(response);
        return;
      }
      callback({
        ...response,
        responseHeaders: withNoScriptsPolicy(response.responseHeaders ?? details.responseHeaders),
      });
    };
    if (this.headersHandler) this.headersHandler(details, finish);
    else finish({});
  }

  private handle(
    details: OnBeforeRequestListenerDetails,
    callback: (response: CallbackResponse) => void,
  ): void {
    if (this.cancels(details)) callback({ cancel: true });
    else if (this.handler) this.handler(details, callback);
    else callback({});
  }

  private cancels(details: OnBeforeRequestListenerDetails): boolean {
    const { webContentsId, resourceType } = details;
    if (webContentsId === undefined) return false;
    return (
      this.cut.has(webContentsId) ||
      this.inspectors.get(webContentsId)?.(details) === true ||
      this.trims(webContentsId, resourceType) ||
      this.vault?.(details) === true ||
      this.refusesByType(details)
    );
  }

  /**
   * Página ou frame da lista de perigo (FEAT-119); incorporado que espera o clique (FEAT-121);
   * script de página sem JavaScript (FEAT-093).
   */
  private refusesByType(details: OnBeforeRequestListenerDetails): boolean {
    if (isDocument(details.resourceType)) {
      return this.danger?.(details) === true || this.embeds?.(details) === true;
    }
    return details.resourceType === 'script' && this.scriptsOff?.(details) === true;
  }

  private trims(contentsId: number, resourceType: string): boolean {
    const onTrimmed = this.trimmed.get(contentsId);
    if (!onTrimmed || !isTrimmable(resourceType)) return false;
    onTrimmed();
    return true;
  }
}

const gates = new WeakMap<Session, RequestGate>();

/** A porta de pedidos da sessão, criada na primeira vez. */
export function requestGateOf(session: Session): RequestGate {
  let gate = gates.get(session);
  if (!gate) {
    gate = new RequestGate(session);
    gates.set(session, gate);
  }
  return gate;
}
