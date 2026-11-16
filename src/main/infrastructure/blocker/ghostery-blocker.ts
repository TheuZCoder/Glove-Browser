import { promises as fs } from 'node:fs';
import type { Request } from '@ghostery/adblocker-electron';
import { ElectronBlocker, FiltersEngine } from '@ghostery/adblocker-electron';
import type {
  OnBeforeRequestListenerDetails,
  OnHeadersReceivedListenerDetails,
  Session,
  WebFrameMain,
} from 'electron';
import type { BlockCategory } from '../../../contracts/block-count';
import type { BlockedRequest, ContentBlocker, Logger } from '../../application/ports';

/**
 * Listas de privacidade usadas só para classificar um bloqueio como "rastreador" (FEAT-001).
 * O motor principal mistura todas as listas e não guarda de qual lista veio cada regra; por
 * isso um segundo motor, só com regras de rede de privacidade (~6 MB), responde à pergunta
 * "isto é rastreador?". O que ele não reconhece conta como anúncio.
 */
const TRACKER_LISTS = [
  'https://raw.githubusercontent.com/ghostery/adblocker/master/packages/adblocker/assets/easylist/easyprivacy.txt',
  'https://raw.githubusercontent.com/ghostery/adblocker/master/packages/adblocker/assets/ublock-origin/privacy.txt',
];

export type GhosteryBlockerOptions = {
  /** A sessão só existe depois de `app.whenReady()`, por isso é obtida sob demanda. */
  session: () => Session;
  engineCachePath: string;
  trackerEngineCachePath: string;
  logger: Logger;
};

function cache(path: string) {
  return { path, read: fs.readFile, write: fs.writeFile };
}

/** URL da página principal do frame; um frame já descartado lança ao ser lido. */
function topFrameUrl(frame: WebFrameMain | null | undefined): string | null {
  try {
    return frame?.top?.url ?? null;
  } catch {
    return null;
  }
}

/**
 * Adaptador do Ghostery Adblocker (ADR-0003). Na primeira execução baixa as listas e guarda os
 * motores em cache; depois lê do disco (ADR-0005).
 */
export class GhosteryBlocker implements ContentBlocker {
  private engine: ElectronBlocker | null = null;
  private trackerEngine: FiltersEngine | null = null;
  private readonly listeners: ((event: BlockedRequest) => void)[] = [];
  private isExempt: (documentUrl: string) => boolean = () => false;
  /** Última navegação do documento principal pedida por cada WebContents (ver `isExemptPage`). */
  private readonly navigations = new Map<number, string>();

  constructor(private readonly options: GhosteryBlockerOptions) {}

  async initialize(): Promise<void> {
    const [engine] = await Promise.all([
      ElectronBlocker.fromPrebuiltAdsAndTracking(fetch, cache(this.options.engineCachePath)),
      this.loadTrackerEngine(),
    ]);
    // Algumas regras não cancelam a requisição: trocam o script por uma versão inofensiva
    // (`$redirect`, ex.: analytics.js, gpt.js). Para o usuário, ambos são bloqueios.
    for (const event of ['request-blocked', 'request-redirected'] as const) {
      engine.on(event, (request) => {
        this.emit(request);
      });
    }
    this.guardWithExceptions(engine);
    this.engine = engine;
  }

  setExemption(isExempt: (documentUrl: string) => boolean): void {
    this.isExempt = isExempt;
  }

  setEnabled(enabled: boolean): void {
    if (!this.engine) return;
    const session = this.options.session();
    const active = this.engine.isBlockingEnabled(session);
    if (enabled && !active) this.engine.enableBlockingInSession(session);
    else if (!enabled && active) this.engine.disableBlockingInSession(session);
  }

  onRequestBlocked(listener: (event: BlockedRequest) => void): void {
    this.listeners.push(listener);
  }

  /**
   * Envolve os três pontos de entrada do Ghostery na sessão (rede, cabeçalhos CSP e filtros
   * cosméticos) com a checagem de exceção (FEAT-002). O `BlockingContext` do Ghostery chama
   * estas propriedades a cada evento, então a troca vale antes e depois de ligar a sessão.
   */
  private guardWithExceptions(engine: ElectronBlocker): void {
    const { onBeforeRequest, onHeadersReceived, onInjectCosmeticFilters } = engine;
    engine.onBeforeRequest = (details, callback) => {
      if (details.resourceType === 'mainFrame') this.trackNavigation(details);
      if (this.isExemptRequest(details)) callback({});
      else onBeforeRequest(details, callback);
    };
    engine.onHeadersReceived = (details, callback) => {
      if (this.isExemptRequest(details)) callback({});
      else onHeadersReceived(details, callback);
    };
    engine.onInjectCosmeticFilters = async (event, url, message) => {
      if (this.isExemptPage(event.sender.id, topFrameUrl(event.senderFrame) ?? url)) return;
      await onInjectCosmeticFilters(event, url, message);
    };
  }

  private isExemptRequest(
    details: OnBeforeRequestListenerDetails | OnHeadersReceivedListenerDetails,
  ): boolean {
    if (details.resourceType === 'mainFrame') return this.isExempt(details.url);
    return this.isExemptPage(details.webContentsId, topFrameUrl(details.frame));
  }

  /**
   * A exceção vale para a página inteira, inclusive anúncios de outros domínios e iframes, então
   * a pergunta é sobre o documento principal. Há duas fontes para ele, e elas divergem por um
   * instante a cada troca de página: a URL do frame só muda quando o novo documento é
   * confirmado, mas as primeiras requisições dele podem chegar antes. Só liberamos quando as
   * duas fontes concordam; na dúvida, a proteção continua. Sem página (ex.: service worker),
   * nada é liberado.
   */
  private isExemptPage(contentsId: number | undefined, frameDocumentUrl: string | null): boolean {
    const navigation = contentsId === undefined ? undefined : this.navigations.get(contentsId);
    const documents = [frameDocumentUrl, navigation].filter(
      (url): url is string => typeof url === 'string' && url !== '',
    );
    return documents.length > 0 && documents.every((url) => this.isExempt(url));
  }

  private trackNavigation(details: OnBeforeRequestListenerDetails): void {
    const { webContents, webContentsId } = details;
    if (webContentsId === undefined) return;
    if (!this.navigations.has(webContentsId)) {
      webContents?.once('destroyed', () => this.navigations.delete(webContentsId));
    }
    this.navigations.set(webContentsId, details.url);
  }

  private emit(request: Request): void {
    // O Ghostery usa o id do WebContents como `tabId`; sem WebContents, ele fica negativo ou 0.
    const event: BlockedRequest = {
      contentsId: request.tabId > 0 ? request.tabId : null,
      category: this.categorize(request),
    };
    for (const listener of this.listeners) listener(event);
  }

  private categorize(request: Request): BlockCategory {
    return this.trackerEngine?.match(request).match === true ? 'trackers' : 'ads';
  }

  /** Falhar aqui não impede o bloqueio: tudo passa a contar como anúncio. */
  private async loadTrackerEngine(): Promise<void> {
    try {
      this.trackerEngine = await FiltersEngine.fromLists(
        fetch,
        TRACKER_LISTS,
        { loadCosmeticFilters: false, loadCSPFilters: false },
        cache(this.options.trackerEngineCachePath),
      );
    } catch (error) {
      this.options.logger.warn(
        'Glove: classificador de rastreadores indisponível; bloqueios contam como anúncio.',
        error,
      );
    }
  }
}
