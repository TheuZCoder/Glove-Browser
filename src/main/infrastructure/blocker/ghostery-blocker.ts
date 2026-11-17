import type { Request } from '@ghostery/adblocker-electron';
import { adsAndTrackingLists, ElectronBlocker, FiltersEngine } from '@ghostery/adblocker-electron';
import type {
  OnBeforeRequestListenerDetails,
  OnHeadersReceivedListenerDetails,
  Session,
  WebFrameMain,
} from 'electron';
import type { BlockCategory } from '../../../contracts/block-count';
import type { BlockedRequest, ContentBlocker, FilterLists, Logger } from '../../application/ports';
import { BUNDLED_FILES, bundledEngine, cachedEngine, writeAtomically } from './engine-files';
import { loadEngine, type LoadedEngine } from './engine-source';

/**
 * Listas de privacidade usadas só para classificar um bloqueio como "rastreador" (FEAT-001).
 * O motor principal mistura todas as listas e não guarda de qual lista veio cada regra; por
 * isso um segundo motor, só com regras de rede de privacidade (~6 MB), responde à pergunta
 * "isto é rastreador?". O que ele não reconhece conta como anúncio.
 * `scripts/build-filter-engines.mjs` usa as mesmas listas e a mesma configuração.
 */
const TRACKER_LISTS = adsAndTrackingLists.filter((url) =>
  /\/(easyprivacy|privacy)\.txt$/.test(url),
);
const TRACKER_ENGINE_CONFIG = { loadCosmeticFilters: false, loadCSPFilters: false };

const DOWNLOAD_TIMEOUT_MS = 30_000;

export type GhosteryBlockerOptions = {
  /** A sessão só existe depois de `app.whenReady()`, por isso é obtida sob demanda. */
  session: () => Session;
  engineCachePath: string;
  trackerEngineCachePath: string;
  /** Pasta com as listas embutidas no instalador (FEAT-003); pode não existir em desenvolvimento. */
  bundledDirectory: string;
  logger: Logger;
};

/**
 * O `fetch` do Ghostery lê o corpo sem conferir o status. Sem esta checagem, uma página de erro
 * do servidor viraria uma lista de filtros vazia e apagaria a proteção.
 */
async function fetchList(url: string): Promise<Response> {
  const response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Lista de filtros indisponível (HTTP ${response.status}).`);
  return response;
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

  async initialize({ allowDownload }: { allowDownload: boolean }): Promise<FilterLists> {
    const { engineCachePath, bundledDirectory } = this.options;
    const deserialize = (bytes: Uint8Array) => ElectronBlocker.deserialize(bytes);
    const [{ engine, updatedAt }] = await Promise.all([
      loadEngine({
        stored: [
          cachedEngine(engineCachePath, deserialize),
          bundledEngine(bundledDirectory, BUNDLED_FILES.engine, deserialize),
        ],
        download: () => this.downloadEngine(),
        allowDownload,
      }),
      this.loadTrackerEngine(allowDownload),
    ]);
    this.attach(engine);
    return { updatedAt };
  }

  async update(): Promise<FilterLists> {
    const [{ engine, updatedAt }] = await Promise.all([
      this.downloadEngine(),
      // Sem o classificador novo, o antigo continua servindo.
      this.downloadTrackerEngine()
        .then(({ engine: trackers }) => (this.trackerEngine = trackers))
        .catch((error: unknown) => {
          this.options.logger.warn('Glove: classificador de rastreadores não atualizado.', error);
        }),
    ]);
    const session = this.options.session();
    const previous = this.engine;
    const wasBlocking = previous?.isBlockingEnabled(session) ?? false;
    if (wasBlocking) previous?.disableBlockingInSession(session);
    this.attach(engine);
    if (wasBlocking) engine.enableBlockingInSession(session);
    return { updatedAt };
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

  /** Passa a usar este motor: liga os eventos de bloqueio e a checagem de exceções. */
  private attach(engine: ElectronBlocker): void {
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

  private async downloadEngine(): Promise<LoadedEngine<ElectronBlocker>> {
    const engine = await ElectronBlocker.fromLists(fetchList, adsAndTrackingLists);
    await writeAtomically(this.options.engineCachePath, engine.serialize());
    return { engine, updatedAt: Date.now() };
  }

  private async downloadTrackerEngine(): Promise<LoadedEngine<FiltersEngine>> {
    const engine = await FiltersEngine.fromLists(fetchList, TRACKER_LISTS, TRACKER_ENGINE_CONFIG);
    await writeAtomically(this.options.trackerEngineCachePath, engine.serialize());
    return { engine, updatedAt: Date.now() };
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
  private async loadTrackerEngine(allowDownload: boolean): Promise<void> {
    const deserialize = (bytes: Uint8Array) => FiltersEngine.deserialize(bytes);
    try {
      const { engine } = await loadEngine({
        stored: [
          cachedEngine(this.options.trackerEngineCachePath, deserialize),
          bundledEngine(this.options.bundledDirectory, BUNDLED_FILES.trackerEngine, deserialize),
        ],
        download: () => this.downloadTrackerEngine(),
        allowDownload,
      });
      this.trackerEngine = engine;
    } catch (error) {
      this.options.logger.warn(
        'Glove: classificador de rastreadores indisponível; bloqueios contam como anúncio.',
        error,
      );
    }
  }
}
