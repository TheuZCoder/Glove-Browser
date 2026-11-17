import type { Preferences } from '../domain/preferences';

/**
 * Portas implementadas pela camada `infrastructure`. Os casos de uso dependem só destas
 * interfaces, o que permite testá-los com dublês sem iniciar o Electron.
 */

/** Eventos que uma aba web reporta ao gerenciador de abas. */
export type TabViewEvents = {
  onTitleChanged(title: string): void;
  onLoadingStarted(): void;
  onLoadingStopped(): void;
  onNavigated(): void;
  onLoadFailed(url: string, description: string): void;
  /** A página pediu uma janela nova (ex.: `target=_blank`). A URL já foi validada. */
  onOpenRequested(url: string): void;
};

/** Uma aba web isolada (no Electron, uma `WebContentsView`). */
export type TabView = {
  load(url: string): Promise<void>;
  reload(): void;
  stop(): void;
  goBack(): void;
  goForward(): void;
  canGoBack(): boolean;
  canGoForward(): boolean;
  currentUrl(): string;
  isDestroyed(): boolean;
  destroy(): void;
};

/** Cria abas e controla quais aparecem na janela. */
export type TabSurface = {
  createView(events: TabViewEvents): TabView;
  show(view: TabView): void;
  hide(view: TabView): void;
  /** Foto da página como data URL (JPEG), para a UI desenhar sob um painel. */
  capture(view: TabView): Promise<string>;
};

/** Motor de bloqueio de anúncios e rastreadores (ADR-0003). */
export type ContentBlocker = {
  initialize(): Promise<void>;
  setEnabled(enabled: boolean): void;
};

export type PreferencesRepository = {
  load(): Promise<Preferences>;
  save(preferences: Preferences): Promise<void>;
};

export type Logger = {
  warn(message: string, detail?: unknown): void;
  error(message: string, detail?: unknown): void;
};
