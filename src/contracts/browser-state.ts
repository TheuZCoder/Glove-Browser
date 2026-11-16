/** Estado publicado pelo processo principal para a UI. A UI apenas projeta este estado. */

import type { BlockCount } from './block-count';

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
  /** Bloqueios na página atual da aba; zera a cada página nova (FEAT-001). */
  blocked: BlockCount;
};

export type BlockerState = {
  enabled: boolean;
  ready: boolean;
  error: string | null;
  /** Bloqueios desde que o navegador abriu, inclusive os sem aba (ex.: service workers). */
  sessionBlocked: BlockCount;
};

export type BrowserState = {
  tabs: TabState[];
  activeTabId: number | null;
  blocker: BlockerState;
};
