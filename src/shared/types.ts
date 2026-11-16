export type TabState = {
  id: number;
  title: string;
  url: string;
  isNewTab: boolean;
  isLoading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  error: string | null;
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

export type BrowserAPI = {
  getState(): Promise<BrowserState>;
  newTab(url?: string): Promise<void>;
  activateTab(id: number): Promise<void>;
  closeTab(id: number): Promise<void>;
  navigate(value: string): Promise<void>;
  back(): Promise<void>;
  forward(): Promise<void>;
  reload(): Promise<void>;
  stop(): Promise<void>;
  toggleBlocker(): Promise<void>;
  onStateChanged(callback: (state: BrowserState) => void): () => void;
  onFocusAddress(callback: () => void): () => void;
};
