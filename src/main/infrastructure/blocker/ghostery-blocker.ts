import type { Request } from '@ghostery/adblocker-electron';
import {
  adsAndTrackingLists,
  ElectronBlocker,
  FiltersEngine,
  parseFilter,
} from '@ghostery/adblocker-electron';
import { createRequire } from 'node:module';
import {
  ipcMain,
  type CallbackResponse,
  type HeadersReceivedResponse,
  type IpcMainInvokeEvent,
  type OnBeforeRequestListenerDetails,
  type OnHeadersReceivedListenerDetails,
  type Session,
  type WebFrameMain,
} from 'electron';
import type { BlockCategory } from '../../../contracts/block-count';
import type {
  BlockedRequest,
  ContentBlocker,
  CustomRuleEngine,
  ExemptionRule,
  FilterLists,
  Logger,
  ProtectionScope,
} from '../../application/ports';
import { requestGateOf } from '../electron/request-gate';
import { BUNDLED_FILES, bundledEngine, cachedEngine, writeAtomically } from './engine-files';
import { loadEngine, type LoadedEngine } from './engine-source';
import { diffRules } from '../../domain/blocker/custom-filters';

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

/** Script que o Ghostery injeta em cada frame para pedir os filtros cosméticos. */
const COSMETIC_PRELOAD_PATH = createRequire(__filename).resolve(
  '@ghostery/adblocker-electron-preload',
);
/** Canais que esse script usa. São do Ghostery, não do contrato da UI (ADR-0008). */
const COSMETIC_CHANNELS = {
  inject: '@ghostery/adblocker/inject-cosmetic-filters',
  mutationObserver: '@ghostery/adblocker/is-mutation-observer-enabled',
} as const;
const ALL_URLS = { urls: ['<all_urls>'] };

type CosmeticMessage = Parameters<ElectronBlocker['onInjectCosmeticFilters']>[2];

export type GhosteryBlockerOptions = {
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
export class GhosteryBlocker implements ContentBlocker, CustomRuleEngine {
  private engine: ElectronBlocker | null = null;
  private trackerEngine: FiltersEngine | null = null;
  private enabled = false;
  private readonly listeners: ((event: BlockedRequest) => void)[] = [];
  private isExempt: ExemptionRule = () => false;
  /** Sessões de navegação cobertas pelo bloqueador e o escopo de cada uma (FEAT-004). */
  private readonly sessions = new Map<Session, ProtectionScope>();
  /** Preload cosmético registrado em cada sessão protegida agora. */
  private readonly preloads = new Map<Session, string>();
  /** Última navegação do documento principal pedida por cada WebContents (ver `isExemptPage`). */
  private readonly navigations = new Map<number, string>();
  /** Regras do usuário (FEAT-032) e as que já estão no motor atual. */
  private customRules: readonly string[] = [];
  private learnedRules: readonly string[] = [];
  private appliedCustomRules: readonly string[] = [];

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
    // Os handlers das sessões consultam `this.engine` a cada evento: basta trocar o motor.
    this.attach(engine);
    return { updatedAt };
  }

  invalidRules(lines: readonly string[]): string[] {
    return lines.filter((line) => parseFilter(line) === null);
  }

  /**
   * Põe as regras do usuário no motor sem recompilar as listas: entra e sai só a diferença. O
   * motor guardado em cache continua sem elas, então um motor novo recebe todas outra vez.
   */
  setCustomRules(lines: readonly string[]): void {
    this.customRules = lines;
    this.applyCustomRules();
  }

  /** Regras dos domínios que o detector de fingerprinting aprendeu (FEAT-057). */
  setLearnedRules(lines: readonly string[]): void {
    this.learnedRules = lines;
    this.applyCustomRules();
  }

  private applyCustomRules(): void {
    if (!this.engine) return;
    const wanted = [...this.customRules, ...this.learnedRules];
    const { added, removed } = diffRules(this.appliedCustomRules, wanted);
    if (added.length > 0 || removed.length > 0) this.engine.updateFromDiff({ added, removed });
    this.appliedCustomRules = wanted;
  }

  setExemption(isExempt: ExemptionRule): void {
    this.isExempt = isExempt;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.syncSessions();
  }

  onRequestBlocked(listener: (event: BlockedRequest) => void): void {
    this.listeners.push(listener);
  }

  /** Passa a cobrir esta sessão de navegação. Chamado pela composição ao criar cada janela. */
  addSession(session: Session, scope: ProtectionScope): void {
    this.sessions.set(session, scope);
    this.syncSessions();
  }

  removeSession(session: Session): void {
    this.sessions.delete(session);
    this.unprotect(session);
    this.syncSessions();
  }

  /**
   * Deixa cada sessão conforme o estado atual: protegida só com o bloqueio ligado e o motor
   * carregado. Substitui o `enableBlockingInSession` do Ghostery, que registra handlers
   * `ipcMain` globais a cada sessão e falha a partir da segunda.
   */
  private syncSessions(): void {
    const active = this.enabled && this.engine !== null;
    for (const [session, scope] of this.sessions) {
      if (active) this.protect(session, scope);
      else this.unprotect(session);
    }
    this.syncCosmeticChannels(active && this.preloads.size > 0);
  }

  private protect(session: Session, scope: ProtectionScope): void {
    if (this.preloads.has(session)) return;
    this.preloads.set(
      session,
      session.registerPreloadScript({ type: 'frame', filePath: COSMETIC_PRELOAD_PATH }),
    );
    requestGateOf(session).setHandler((details, callback) => {
      this.handleBeforeRequest(scope, details, callback);
    });
    session.webRequest.onHeadersReceived(ALL_URLS, (details, callback) => {
      this.handleHeadersReceived(scope, details, callback);
    });
  }

  private unprotect(session: Session): void {
    const preload = this.preloads.get(session);
    if (preload === undefined) return;
    this.preloads.delete(session);
    session.unregisterPreloadScript(preload);
    requestGateOf(session).setHandler(null);
    session.webRequest.onHeadersReceived(null);
  }

  private cosmeticChannelsOpen = false;

  private syncCosmeticChannels(open: boolean): void {
    if (open === this.cosmeticChannelsOpen) return;
    this.cosmeticChannelsOpen = open;
    if (!open) {
      ipcMain.removeHandler(COSMETIC_CHANNELS.inject);
      ipcMain.removeHandler(COSMETIC_CHANNELS.mutationObserver);
      return;
    }
    ipcMain.handle(COSMETIC_CHANNELS.inject, (event, url: string, message?: CosmeticMessage) =>
      this.handleInjectCosmeticFilters(event, url, message),
    );
    ipcMain.handle(
      COSMETIC_CHANNELS.mutationObserver,
      () => this.engine?.config.enableMutationObserver ?? false,
    );
  }

  private handleBeforeRequest(
    scope: ProtectionScope,
    details: OnBeforeRequestListenerDetails,
    callback: (response: CallbackResponse) => void,
  ): void {
    if (details.resourceType === 'mainFrame') this.trackNavigation(details);
    if (!this.engine || this.isExemptRequest(scope, details)) callback({});
    else this.engine.onBeforeRequest(details, callback);
  }

  private handleHeadersReceived(
    scope: ProtectionScope,
    details: OnHeadersReceivedListenerDetails,
    callback: (response: HeadersReceivedResponse) => void,
  ): void {
    if (!this.engine || this.isExemptRequest(scope, details)) callback({});
    else this.engine.onHeadersReceived(details, callback);
  }

  private async handleInjectCosmeticFilters(
    event: IpcMainInvokeEvent,
    url: string,
    message: CosmeticMessage,
  ): Promise<void> {
    // O canal é global: só responde a páginas de sessões protegidas agora.
    const scope = this.sessions.get(event.sender.session);
    if (!this.engine || scope === undefined || !this.preloads.has(event.sender.session)) return;
    const documentUrl = topFrameUrl(event.senderFrame) ?? url;
    if (this.isExemptPage(scope, event.sender.id, documentUrl)) return;
    await this.engine.onInjectCosmeticFilters(event, url, message);
  }

  /** Passa a usar este motor e liga os eventos de bloqueio dele. */
  private attach(engine: ElectronBlocker): void {
    // Algumas regras não cancelam a requisição: trocam o script por uma versão inofensiva
    // (`$redirect`, ex.: analytics.js, gpt.js). Para o usuário, ambos são bloqueios.
    for (const event of ['request-blocked', 'request-redirected'] as const) {
      engine.on(event, (request) => {
        this.emit(request);
      });
    }
    this.engine = engine;
    // Motor novo (da partida ou de uma atualização) chega sem as regras do usuário.
    this.appliedCustomRules = [];
    this.applyCustomRules();
    this.syncSessions();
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

  private isExemptRequest(
    scope: ProtectionScope,
    details: OnBeforeRequestListenerDetails | OnHeadersReceivedListenerDetails,
  ): boolean {
    if (details.resourceType === 'mainFrame') return this.isExempt(details.url, scope);
    return this.isExemptPage(scope, details.webContentsId, topFrameUrl(details.frame));
  }

  /**
   * A exceção vale para a página inteira, inclusive anúncios de outros domínios e iframes, então
   * a pergunta é sobre o documento principal. Há duas fontes para ele, e elas divergem por um
   * instante a cada troca de página: a URL do frame só muda quando o novo documento é
   * confirmado, mas as primeiras requisições dele podem chegar antes. Só liberamos quando as
   * duas fontes concordam; na dúvida, a proteção continua. Sem página (ex.: service worker),
   * nada é liberado.
   */
  private isExemptPage(
    scope: ProtectionScope,
    contentsId: number | undefined,
    frameDocumentUrl: string | null,
  ): boolean {
    const navigation = contentsId === undefined ? undefined : this.navigations.get(contentsId);
    const documents = [frameDocumentUrl, navigation].filter(
      (url): url is string => typeof url === 'string' && url !== '',
    );
    return documents.length > 0 && documents.every((url) => this.isExempt(url, scope));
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
    const contentsId = request.tabId > 0 ? request.tabId : null;
    const event: BlockedRequest = {
      contentsId,
      category: this.categorize(request),
      requestUrl: request.url,
      // A página que a aba pediu por último (FEAT-056); serve também à exceção por site.
      pageUrl: (contentsId === null ? undefined : this.navigations.get(contentsId)) ?? null,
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
