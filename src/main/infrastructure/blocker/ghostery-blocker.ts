import { promises as fs } from 'node:fs';
import type { Request } from '@ghostery/adblocker-electron';
import { ElectronBlocker, FiltersEngine } from '@ghostery/adblocker-electron';
import type { Session } from 'electron';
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

/**
 * Adaptador do Ghostery Adblocker (ADR-0003). Na primeira execução baixa as listas e guarda os
 * motores em cache; depois lê do disco (ADR-0005).
 */
export class GhosteryBlocker implements ContentBlocker {
  private engine: ElectronBlocker | null = null;
  private trackerEngine: FiltersEngine | null = null;
  private readonly listeners: ((event: BlockedRequest) => void)[] = [];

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
    this.engine = engine;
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
