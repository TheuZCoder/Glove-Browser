import { shell, type Session } from 'electron';
import type { ExternalPageStatus } from '../../contracts/page-status';
import { FALLBACK_SEARCH_ENGINE, SEARCH_ENGINES } from '../../contracts/settings';
import type { BlockerService } from '../application/blocker-service';
import type { PermissionService } from '../application/permission-service';
import type {
  BookmarkRepository,
  HistoryRepository,
  Logger,
  ProtectionScope,
} from '../application/ports';
import { TabManager } from '../application/tab-manager';
import type { TorService } from '../application/tor-service';
import type { HttpExceptions } from '../domain/https-first';
import type { Preferences } from '../domain/preferences';
import { memorySiteZoom, type SiteZoomStore } from '../domain/zoom/site-zoom';
import type { TabManagerOptions } from '../application/tab-manager-options';
import type { ElectronTabSurface } from '../infrastructure/electron/tab-surface';
import type { BrowsingSessions } from './browsing-sessions';

const MAX_TABS = 30;

/** Os serviços do processo que as abas de cada janela usam. */
export type TabManagerSources = {
  logger: Logger;
  blocker: BlockerService;
  browsingSessions: BrowsingSessions;
  torService: TorService;
  permissions: PermissionService;
  preferences: () => Preferences;
  /** Lido a cada uso: a lista privada é trocada quando a última janela privada fecha. */
  httpExceptions: (scope: ProtectionScope) => HttpExceptions;
  history: () => Pick<HistoryRepository, 'recordVisit' | 'updateTitle'> | null;
  bookmarks: () => Pick<BookmarkRepository, 'isBookmarked'> | null;
  normalSiteZoom: SiteZoomStore;
  pageStatusOf: (contentsId: number) => ExternalPageStatus;
  /** O site do endereço está em modo cofre (FEAT-060). */
  isVault: (url: string) => boolean;
  /** O site do endereço está com o JavaScript desligado (FEAT-093). */
  isScriptsOff: (url: string) => boolean;
  /** O dia da visita, para a faxina dos sites esquecidos (FEAT-108). */
  recordSiteVisit: (url: string, visitedAt: number) => void;
  /** Sites de golpe e malware (FEAT-119). */
  dangerousSites: NonNullable<TabManagerOptions['dangerousSites']>;
};

type History = Pick<HistoryRepository, 'recordVisit' | 'updateTitle'>;

/**
 * As visitas das janelas normais: o histórico, sem os sites em modo cofre (FEAT-060), e o dia
 * da visita para a faxina (FEAT-108), que vale mesmo se o histórico não abriu.
 */
function normalVisits(
  history: History | null,
  { isVault, recordSiteVisit }: Pick<TabManagerSources, 'isVault' | 'recordSiteVisit'>,
): History {
  return {
    recordVisit: (url, visitedAt) => {
      recordSiteVisit(url, visitedAt);
      if (!isVault(url)) history?.recordVisit(url, visitedAt);
    },
    updateTitle: (url, title) => {
      if (!isVault(url)) history?.updateTitle(url, title);
    },
  };
}

type WindowKind = { scope: ProtectionScope; tor: boolean; target: Session };

/** As abas de uma janela, ligadas ao bloqueador, ao proxy, às permissões e às preferências. */
export function createTabManager(
  surface: ElectronTabSurface,
  { scope, tor, target }: WindowKind,
  onChange: () => void,
  sources: TabManagerSources,
): TabManager {
  const { logger, blocker, permissions } = sources;
  const history = sources.history();
  return new TabManager({
    surface,
    logger,
    maxTabs: MAX_TABS,
    beforeNavigate: async () => {
      await blocker.settled();
      await sources.browsingSessions.proxyReady(target);
      // Na janela Tor, a página espera a conexão à rede. Se o tor falhar, a navegação segue e
      // falha no proxy: nunca sai direto.
      if (tor) await sources.torService.whenReady().catch(() => undefined);
    },
    openExternal: (url) => {
      // O esquema foi conferido pela lista do FEAT-012 e o usuário confirmou.
      // O erro não vai para o log: ele traz o endereço, que pode ter e-mail ou telefone.
      shell.openExternal(url).catch(() => {
        logger.warn('Glove: nenhum aplicativo abriu o endereço externo.');
      });
    },
    searchShortcuts: () => sources.preferences().searchShortcuts,
    searchUrl: () =>
      SEARCH_ENGINES[sources.preferences().searchEngine ?? FALLBACK_SEARCH_ENGINE].searchUrl,
    httpExceptions: {
      allow: (host) => {
        sources.httpExceptions(scope).allow(host);
      },
      isAllowed: (host) => sources.httpExceptions(scope).isAllowed(host),
    },
    removesTrackingParams: (url) => blocker.protects(url, scope),
    usesCameraOrMicrophone: (contentsId, url) =>
      permissions.usesCameraOrMicrophone(contentsId, url, scope),
    sendsNotifications: (contentsId, url) =>
      permissions.isGranted({ contentsId, url, kinds: ['notifications'], scope }),
    mediaCaptureOf: (contentsId) => permissions.mediaCaptureOf(contentsId),
    // Janela privada não grava histórico (RF-PRV-02).
    ...(scope === 'normal' && { history: normalVisits(history, sources) }),
    isBookmarked: (url) => sources.bookmarks()?.isBookmarked(url) ?? false,
    siteZoom: scope === 'private' ? memorySiteZoom() : sources.normalSiteZoom,
    pageStatusOf: sources.pageStatusOf,
    isVault: sources.isVault,
    isScriptsOff: sources.isScriptsOff,
    dangerousSites: sources.dangerousSites,
    loadsBackgroundTabsAtOnce: () => sources.preferences().resourceProfile === 'performance',
    autoMiniPlayer: () => sources.preferences().autoMiniPlayer,
    onChange,
  });
}
