/** Estado publicado pelo processo principal para a UI. A UI apenas projeta este estado. */

export type TabLoadError = {
  url: string;
  description: string;
};

export type TabState = {
  id: number;
  /** Vazio enquanto a página não informou título; a UI decide o texto de fallback. */
  title: string;
  url: string;
  isNewTab: boolean;
  isLoading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  error: TabLoadError | null;
};

export type BlockerState = {
  enabled: boolean;
  ready: boolean;
  error: string | null;
};

export type BrowserState = {
  tabs: TabState[];
  activeTabId: number | null;
  blocker: BlockerState;
};
