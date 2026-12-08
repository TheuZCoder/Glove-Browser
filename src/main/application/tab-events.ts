import { countAfterNavigation } from '../domain/blocker/block-counter';
import { siteOf } from '../domain/blocker/site';
import { externalSchemeOf } from '../domain/external-protocols';
import { faviconCandidate } from '../domain/favicon/favicon';
import { pageGoneKind } from '../domain/page-failure';
import { rememberBlockedPopup } from '../domain/popups/popup-policy';
import type { PopupAcceptor, TabViewEvents } from './ports';
import type { PublishUrgency } from './state-publisher';
import type { TabHost } from './tab-host';
import type { TabLoader } from './tab-loader';
import { recordTitle, recordVisit, restoreZoom, syncUrl } from './tab-page';
import { liveView, type TabRecord } from './tab-record';

/** O que os eventos da página pedem ao TabManager além do `TabHost`. */
export type TabEventsDeps = {
  host: TabHost;
  loader: TabLoader;
  acceptPopup: (url: string, inBackground: boolean) => PopupAcceptor | null;
  close: (id: number) => void;
  /** Id novo para o pedido de abrir outro aplicativo. */
  nextPromptId: () => number;
  /** A página da aba ganhou o foco (FEAT-123). */
  focused: (id: number) => void;
};

/** Aplica uma mudança na aba, se ela ainda existir, e avisa a UI. */
type WithTab = (update: (tab: TabRecord) => void, urgency?: PublishUrgency) => () => void;

/** Os eventos da página de uma aba, separados por grupo. */
export function tabViewEvents(id: number, deps: TabEventsDeps): TabViewEvents {
  const withTab: WithTab = (update, urgency) => () => {
    const tab = deps.host.find(id);
    if (!tab) return;
    update(tab);
    deps.host.refresh(urgency);
  };
  return {
    ...loadEvents(deps, withTab),
    ...navigationEvents(id, deps, withTab),
    ...pageRequestEvents(id, deps, withTab),
    ...processEvents(deps, withTab),
    ...iconEvents(id, deps, withTab),
    onFocused: () => {
      deps.focused(id);
    },
  };
}

/**
 * Trocas mais próximas que isso são uma rajada: um chat que pisca "(1) Nova mensagem", um
 * cronômetro ou um letreiro no título (FEAT-133), ou um ícone animado num canvas (FEAT-142). A
 * primeira troca chega à UI no próximo quadro; as seguintes da rajada vão juntas, no máximo uma
 * vez por segundo.
 */
export const PAGE_BURST_MS = 1000;

/** Pressa de cada troca de título ou de ícone da página, pelo tempo desde a anterior. */
export function burstUrgencyOf(now: () => number): () => PublishUrgency {
  let lastChangeAt = Number.NEGATIVE_INFINITY;
  return () => {
    const at = now();
    const urgency = at - lastChangeAt < PAGE_BURST_MS ? 'background' : 'interaction';
    lastChangeAt = at;
    return urgency;
  };
}

/** Título, carregamento e falha de carregamento. */
function loadEvents(
  { host, loader }: TabEventsDeps,
  withTab: WithTab,
): Pick<
  TabViewEvents,
  'onTitleChanged' | 'onLoadingStarted' | 'onLoadingStopped' | 'onNavigated' | 'onLoadFailed'
> {
  const titleUrgency = burstUrgencyOf(() => host.now());
  return {
    onTitleChanged: (title) => {
      withTab((tab) => {
        tab.title = title.trim();
        recordTitle(tab, host.options.history);
      }, titleUrgency())();
    },
    onLoadingStarted: withTab((tab) => {
      tab.isLoading = true;
      tab.error = null;
    }),
    onLoadingStopped: withTab((tab) => {
      tab.isLoading = false;
      syncUrl(tab);
    }),
    onNavigated: withTab((tab) => {
      syncUrl(tab);
      recordVisit(tab, host.options.history, host.now());
      restoreZoom(tab, host.options.siteZoom);
    }),
    onLoadFailed: (url, description) => {
      withTab((tab) => {
        if (tab.downloading) return;
        tab.error = loader.loadError(tab, url, description);
        tab.isLoading = false;
      })();
    },
  };
}

/** Troca de documento, HTTPS e parâmetros de rastreio nos links, e outros aplicativos. */
function navigationEvents(
  id: number,
  { host, loader, nextPromptId }: TabEventsDeps,
  withTab: WithTab,
): Pick<
  TabViewEvents,
  'onDocumentNavigationStarted' | 'onNavigationRequested' | 'onExternalProtocol'
> {
  return {
    onDocumentNavigationStarted: (navigation) => {
      withTab((tab) => {
        tab.blocked = countAfterNavigation(tab.blocked, navigation);
        if (!navigation.isSameDocument) {
          tab.refusedSuspension = false;
          tab.externalPrompt = null;
          // O Chromium encerra a busca quando a página troca.
          tab.findText = null;
          tab.find = null;
          tab.blockedPopups = [];
          tab.formLeaks = [];
          tab.receipt = [];
          tab.fingerprinters = [];
          tab.onionLocation = null;
          tab.favicon = null;
          tab.faviconRequest = null;
          // O Chromium fecha o modo mini quando o documento troca.
          tab.miniPlayer = 'none';
          tab.miniPlayerByLeaving = false;
        }
      })();
    },
    onNavigationRequested: (url) => {
      const tab = host.find(id);
      if (!tab) return false;
      // Com a rede cortada, a página não sai para outro endereço sozinha (FEAT-054).
      if (tab.networkCut) return true;
      if (!loader.changesOnNavigation(url)) return false;
      void loader.load(tab, url);
      return true;
    },
    onExternalProtocol: (url) => {
      const scheme = externalSchemeOf(url);
      if (scheme === null) return;
      withTab((tab) => {
        // O pedido mais novo substitui o anterior: só um diálogo por aba.
        const site = tab.isNewTab ? null : siteOf(tab.url);
        tab.externalPrompt = { id: nextPromptId(), site, scheme, url };
      })();
    },
  };
}

/** O que a página pede ou responde por conta própria: busca, pop-ups e fechar. */
function pageRequestEvents(
  id: number,
  { host, acceptPopup, close }: TabEventsDeps,
  withTab: WithTab,
): Pick<TabViewEvents, 'onFindResult' | 'onPopupRequested' | 'onPopupBlocked' | 'onClosedByPage'> {
  return {
    onFindResult: (result) => {
      withTab((tab) => {
        if (tab.findText !== null) tab.find = result;
      })();
    },
    onPopupRequested: (url, inBackground = false) => {
      // Uma janela nova teria rede: da aba cortada, o pop-up conta como bloqueado (FEAT-054).
      if (!host.find(id)?.networkCut) return acceptPopup(url, inBackground);
      withTab((tab) => (tab.blockedPopups = rememberBlockedPopup(tab.blockedPopups, url)))();
      return null;
    },
    onPopupBlocked: (url) => {
      withTab((tab) => (tab.blockedPopups = rememberBlockedPopup(tab.blockedPopups, url)))();
    },
    onClosedByPage: () => {
      close(id);
    },
  };
}

/**
 * O processo da página caiu ou travou (FEAT-044): a aba mostra a página de erro no lugar da
 * página em branco, e "Tentar novamente" recarrega num processo novo. Nada recarrega sozinho:
 * uma página que cai de novo em laço gastaria CPU sem ninguém olhando.
 */
function processEvents(
  { host }: TabEventsDeps,
  withTab: WithTab,
): Pick<
  TabViewEvents,
  'onPageGone' | 'onUnresponsive' | 'onResponsive' | 'onAudioStateChanged' | 'onMiniPlayerChanged'
> {
  return {
    onPageGone: (reason) => {
      const kind = pageGoneKind(reason);
      if (kind === null) return;
      withTab((tab) => {
        // Suspensa, a aba já não tem página para cair.
        if (!tab.view || tab.suspended) return;
        // Sem o endereço: o log não pode dizer que site o usuário abria.
        host.options.logger.warn(`Glove: o processo de uma aba terminou (${reason}).`);
        tab.error = { url: tab.url, description: reason, kind };
        tab.isLoading = false;
        tab.find = null;
        tab.findText = null;
      })();
    },
    onUnresponsive: withTab((tab) => {
      if (tab.error || !tab.view) return;
      tab.error = { url: tab.url, description: 'unresponsive', kind: 'unresponsive' };
    }),
    onResponsive: withTab((tab) => {
      if (tab.error?.kind === 'unresponsive') tab.error = null;
    }),
    onAudioStateChanged: (audible) => {
      withTab((tab) => {
        tab.audible = audible;
      })();
    },
    onMiniPlayerChanged: (state) => {
      withTab((tab) => {
        tab.miniPlayer = state;
        if (state !== 'open') tab.miniPlayerByLeaving = false;
      })();
    },
  };
}

/**
 * O ícone do site na aba (FEAT-089). Só o escolhido é baixado, e nada sai da aba de rede cortada.
 * A resposta de um pedido que outro já substituiu (a página trocou) é descartada.
 */
function iconEvents(
  id: number,
  { host }: TabEventsDeps,
  withTab: WithTab,
): Pick<TabViewEvents, 'onFaviconsFound'> {
  const iconUrgency = burstUrgencyOf(() => host.now());
  return {
    onFaviconsFound: (urls) => {
      const tab = host.find(id);
      const view = tab ? liveView(tab) : null;
      if (!tab || !view || tab.networkCut || tab.isNewTab) return;
      const candidate = faviconCandidate(urls, tab.url);
      if (candidate === null || candidate === tab.faviconRequest) return;
      tab.faviconRequest = candidate;
      const urgency = iconUrgency();
      void view.favicon(candidate).then((icon) => {
        withTab((current) => {
          if (current.faviconRequest === candidate) current.favicon = icon;
        }, urgency)();
      });
    },
  };
}
