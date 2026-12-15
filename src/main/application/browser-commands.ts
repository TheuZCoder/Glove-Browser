import type { BrowserCommand } from '../domain/shortcuts';
import type { TabManager } from './tab-manager';

export type BrowserCommandDependencies = {
  tabs: Pick<
    TabManager,
    | 'open'
    | 'closeActive'
    | 'reload'
    | 'goBy'
    | 'activateNext'
    | 'moveActive'
    | 'reopenClosed'
    | 'canReopenClosed'
    | 'zoomActive'
    | 'toggleNetworkCut'
    | 'toggleMute'
    | 'miniPlayers'
    | 'openReader'
    | 'activateAt'
    | 'stop'
  >;
  /** Ctrl+P e Ctrl+S na página da aba ativa (FEAT-091). */
  printPage: () => void;
  savePage: () => void;
  /** Ctrl+Shift+S: captura a área visível da página da aba ativa (FEAT-110). */
  capturePage: () => void;
  /** F11: a janela em tela cheia, com a barra do navegador (FEAT-087). */
  toggleFullScreen: () => void;
  focusAddressBar: () => void;
  /** Ctrl+N: uma janela normal nova (FEAT-148). */
  openWindow: () => void;
  openPrivateWindow: () => void;
  /** Abre (ou foca) a barra de busca na página (FEAT-010). */
  openFindBar: () => void;
  /** Abre a página de histórico (FEAT-019). */
  openHistory: () => void;
  /** Favorita ou tira dos favoritos a página da aba ativa (FEAT-020). */
  toggleBookmark: () => void;
  /** Abre a página de favoritos (FEAT-020). */
  openBookmarks: () => void;
  /** Abre o gerenciador de tarefas (FEAT-031). */
  openTaskManager: () => void;
  /** Guarda as abas da janela numa lista e mostra a lista (FEAT-120). */
  saveTabs: () => void;
  /** Ctrl+Shift+T sem aba fechada na janela: reabre a última janela fechada (FEAT-148). */
  reopenClosedWindow: () => void;
  /** Abre a busca nas abas abertas (FEAT-106). */
  openTabSearch: () => void;
  /** Ctrl+J: a lista de downloads, mesmo sem download na sessão (FEAT-161). */
  openDownloads: () => void;
  /** Ctrl+Shift+Delete: as configurações em "Limpar dados" (FEAT-161). */
  openClearData: () => void;
  /** Liga ou desliga o modo tela compartilhada, em todas as janelas (FEAT-061). */
  togglePresenting: () => void;
  toggleGameMode: () => void;
  /** Ctrl+Shift+B: mostra ou esconde a barra de favoritos em todas as janelas (FEAT-162). */
  toggleBookmarksBar: () => void;
};

type Action = (dependencies: BrowserCommandDependencies) => void;

type SelectTab = Extract<BrowserCommand, `select-tab-${string}`>;

/** Ctrl+1 a Ctrl+8 (FEAT-087). */
function selectTabActions(): Record<SelectTab, Action> {
  const actions: Partial<Record<SelectTab, Action>> = {};
  for (let digit = 1; digit <= 8; digit++) {
    actions[`select-tab-${String(digit)}` as SelectTab] = ({ tabs }) => {
      tabs.activateAt(digit);
    };
  }
  return actions as Record<SelectTab, Action>;
}

/**
 * O que cada comando faz. Ser um `Record` de todos os comandos faz o TypeScript reclamar
 * quando um atalho novo não tem ação. Criado uma vez, não a cada tecla.
 */
const ACTIONS: Record<BrowserCommand, Action> = {
  'print-page': (d) => {
    d.printPage();
  },
  'save-page': (d) => {
    d.savePage();
  },
  'capture-page': (d) => {
    d.capturePage();
  },
  'focus-address': (d) => {
    d.focusAddressBar();
  },
  'open-tab': ({ tabs }) => {
    tabs.open();
  },
  'open-window': (d) => {
    d.openWindow();
  },
  'open-private-window': (d) => {
    d.openPrivateWindow();
  },
  'close-active-tab': ({ tabs }) => {
    tabs.closeActive();
  },
  reload: ({ tabs }) => {
    tabs.reload();
  },
  'go-back': ({ tabs }) => {
    tabs.goBy(-1);
  },
  'go-forward': ({ tabs }) => {
    tabs.goBy(1);
  },
  'find-in-page': (d) => {
    d.openFindBar();
  },
  'next-tab': ({ tabs }) => {
    tabs.activateNext(1);
  },
  'previous-tab': ({ tabs }) => {
    tabs.activateNext(-1);
  },
  'move-tab-left': ({ tabs }) => {
    tabs.moveActive(-1);
  },
  'move-tab-right': ({ tabs }) => {
    tabs.moveActive(1);
  },
  'reopen-closed-tab': ({ tabs, reopenClosedWindow }) => {
    if (tabs.canReopenClosed) tabs.reopenClosed();
    else reopenClosedWindow();
  },
  'open-history': (d) => {
    d.openHistory();
  },
  'toggle-bookmark': (d) => {
    d.toggleBookmark();
  },
  'open-bookmarks': (d) => {
    d.openBookmarks();
  },
  'open-task-manager': (d) => {
    d.openTaskManager();
  },
  'save-tabs': (d) => {
    d.saveTabs();
  },
  'open-tab-search': (d) => {
    d.openTabSearch();
  },
  'open-downloads': (d) => {
    d.openDownloads();
  },
  'open-clear-data': (d) => {
    d.openClearData();
  },
  'zoom-in': ({ tabs }) => {
    tabs.zoomActive(1);
  },
  'zoom-out': ({ tabs }) => {
    tabs.zoomActive(-1);
  },
  'zoom-reset': ({ tabs }) => {
    tabs.zoomActive(0);
  },
  'toggle-network-cut': ({ tabs }) => {
    tabs.toggleNetworkCut();
  },
  'toggle-mute': ({ tabs }) => {
    tabs.toggleMute();
  },
  'toggle-mini-player': ({ tabs }) => {
    void tabs.miniPlayers.toggle();
  },
  'toggle-presenting': (d) => {
    d.togglePresenting();
  },
  'toggle-game-mode': (d) => {
    d.toggleGameMode();
  },
  'toggle-bookmarks-bar': (d) => {
    d.toggleBookmarksBar();
  },
  'reload-ignoring-cache': ({ tabs }) => {
    tabs.reload(true);
  },
  'stop-loading': ({ tabs }) => {
    tabs.stop();
  },
  'toggle-fullscreen': (d) => {
    d.toggleFullScreen();
  },
  ...selectTabActions(),
  'select-last-tab': ({ tabs }) => {
    tabs.activateAt(9);
  },
  // Pelo atalho, sem artigo nada acontece; o botão da barra avisa (FEAT-086).
  'open-reader': ({ tabs }) => {
    void tabs.openReader();
  },
};

/** Executa o comando de um atalho de teclado. */
export function executeBrowserCommand(
  command: BrowserCommand,
  dependencies: BrowserCommandDependencies,
): void {
  ACTIONS[command](dependencies);
}
