import { vi } from 'vitest';
import type { MediaCaptureKind } from '../../contracts/permissions';
import type { TabFossil } from '../../contracts/fossil';
import type {
  Logger,
  PopupContents,
  TabHistory,
  TabSurface,
  TabView,
  TabViewEvents,
} from './ports';
import { TabManager, type TabManagerOptions } from './tab-manager';

/**
 * Dublês das abas para os testes do `TabManager`, divididos por assunto em
 * `tab-manager*.test.ts`. Uma view falsa registra o que o gerenciador pediu a ela.
 */

let nextContentsId = 100;

export class FakeTabView implements TabView {
  readonly contentsId = nextContentsId++;
  url = '';
  destroyed = false;
  history = { back: false, forward: false };
  readonly load = vi.fn((url: string) => {
    this.url = url;
    return Promise.resolve();
  });
  readonly reload = vi.fn();
  readonly recover = vi.fn();
  readonly stop = vi.fn();
  readonly goBack = vi.fn();
  readonly goForward = vi.fn();
  readonly find = vi.fn();
  readonly stopFind = vi.fn();
  readonly setZoomFactor = vi.fn();
  readonly setNetworkCut = vi.fn();
  readonly setAudioMuted = vi.fn();
  audible = false;
  /** Simula uma página com formulário editado, que recusa sair. */
  refusesToLeave = false;
  restoredFrom: TabHistory | null = null;
  /** O que `fossil()` devolve; sem cópia, a aba suspensa acorda ao ser aberta (FEAT-052). */
  fossilResult: TabFossil | null = null;

  constructor(
    readonly events: TabViewEvents,
    readonly popup?: PopupContents,
  ) {}

  canGoBack(): boolean {
    return this.history.back;
  }
  canGoForward(): boolean {
    return this.history.forward;
  }
  currentUrl(): string {
    return this.url;
  }
  isDestroyed(): boolean {
    return this.destroyed;
  }
  destroy(): void {
    this.destroyed = true;
  }
  isAudible(): boolean {
    return this.audible;
  }
  discard(): Promise<TabHistory | null> {
    if (this.refusesToLeave) return Promise.resolve(null);
    this.destroyed = true;
    return Promise.resolve({ kind: 'tab-history', state: this.url });
  }
  fossil(): Promise<TabFossil | null> {
    return Promise.resolve(this.fossilResult);
  }
  /** O que `article()` devolve no modo leitura (FEAT-086). */
  articleResult: TabFossil | null = null;
  article(): Promise<TabFossil | null> {
    return Promise.resolve(this.articleResult);
  }
  /** O que `favicon()` devolve (FEAT-089). */
  readonly favicon = vi.fn<(url: string) => Promise<string | null>>(() => Promise.resolve(null));
  historySnapshot(): TabHistory | null {
    return this.url === '' ? null : { kind: 'tab-history', state: this.url };
  }
  restore(history: TabHistory): Promise<void> {
    this.restoredFrom = history;
    this.url = history.state as string;
    return Promise.resolve();
  }
}

export class FakeSurface implements TabSurface {
  readonly views: FakeTabView[] = [];
  readonly visible = new Set<TabView>();
  sidePanelOpen = false;

  createView(events: TabViewEvents, popup?: PopupContents): TabView {
    const view = new FakeTabView(events, popup);
    this.views.push(view);
    return view;
  }
  show(view: TabView): void {
    this.visible.add(view);
  }
  hide(view: TabView): void {
    this.visible.delete(view);
  }
  capture(view: TabView): Promise<string> {
    return Promise.resolve(`foto:${view.currentUrl()}`);
  }
  setSidePanel(open: boolean): void {
    this.sidePanelOpen = open;
  }
  historyOf({ url }: { url: string; title: string }): TabHistory {
    return { kind: 'tab-history', state: url };
  }
  view(index: number): FakeTabView {
    const view = this.views[index];
    if (!view) throw new Error(`Sem view ${index}`);
    return view;
  }
}

export type SetupOptions = {
  maxTabs?: number;
  beforeNavigate?: () => Promise<void>;
  now?: () => number;
  usesCameraOrMicrophone?: (contentsId: number, url: string) => boolean;
  removesTrackingParams?: (url: string) => boolean;
  mediaCaptureOf?: (contentsId: number) => readonly MediaCaptureKind[];
  history?: TabManagerOptions['history'];
  isBookmarked?: (url: string) => boolean;
  siteZoom?: TabManagerOptions['siteZoom'];
  isVault?: (url: string) => boolean;
};

export function setup(options: SetupOptions = {}) {
  const surface = new FakeSurface();
  const logger: Logger = { warn: vi.fn(), error: vi.fn() };
  const onChange = vi.fn();
  const manager = new TabManager({
    surface,
    logger,
    maxTabs: options.maxTabs ?? 5,
    beforeNavigate: options.beforeNavigate ?? (() => Promise.resolve()),
    onChange,
    ...(options.now && { now: options.now }),
    ...(options.usesCameraOrMicrophone && {
      usesCameraOrMicrophone: options.usesCameraOrMicrophone,
    }),
    ...(options.mediaCaptureOf && { mediaCaptureOf: options.mediaCaptureOf }),
    ...(options.removesTrackingParams && { removesTrackingParams: options.removesTrackingParams }),
    ...(options.history && { history: options.history }),
    ...(options.isBookmarked && { isBookmarked: options.isBookmarked }),
    ...(options.siteZoom && { siteZoom: options.siteZoom }),
    ...(options.isVault && { isVault: options.isVault }),
  });
  return { manager, surface, logger, onChange };
}
