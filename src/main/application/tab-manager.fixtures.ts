import { vi } from 'vitest';
import type { TabFossil } from '../../contracts/fossil';
import type { PageHistoryList } from '../domain/page-menu/history-menu';
import type {
  Logger,
  PopupContents,
  SplitViews,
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
  readonly goToOffset = vi.fn();
  /** As páginas de voltar e avançar (FEAT-158); `history` decide se dá para ir. */
  pages: PageHistoryList = { pages: [], index: -1 };
  readonly find = vi.fn();
  readonly stopFind = vi.fn();
  readonly setZoomFactor = vi.fn();
  readonly setNetworkCut = vi.fn();
  readonly setAudioMuted = vi.fn();
  /** A página tem vídeo para o modo mini (FEAT-125). */
  hasVideo = true;
  readonly openMiniPlayer = vi.fn(() => {
    if (this.hasVideo) this.events.onMiniPlayerChanged('open');
    return Promise.resolve(this.hasVideo);
  });
  readonly closeMiniPlayer = vi.fn(() => {
    this.events.onMiniPlayerChanged(this.hasVideo ? 'available' : 'none');
    return Promise.resolve();
  });
  audible = false;
  frozen = false;
  readonly setFrozen = vi.fn((frozen: boolean) => {
    this.frozen = frozen;
    return Promise.resolve();
  });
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
  canGoToOffset(offset: number): boolean {
    return offset < 0 ? this.history.back : this.history.forward;
  }
  historyList(): PageHistoryList {
    return this.pages;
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
  isFrozen(): boolean {
    return this.frozen;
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
  split: SplitViews | null = null;
  setSplit(split: SplitViews | null): void {
    this.split = split;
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

/** As opções do TabManager que os testes trocam; o resto vem com valor de teste. */
export type SetupOptions = Partial<Pick<TabManagerOptions, 'maxTabs' | 'beforeNavigate'>> &
  Pick<
    TabManagerOptions,
    | 'now'
    | 'usesCameraOrMicrophone'
    | 'sendsNotifications'
    | 'removesTrackingParams'
    | 'mediaCaptureOf'
    | 'history'
    | 'isBookmarked'
    | 'siteZoom'
    | 'isVault'
    | 'loadsBackgroundTabsAtOnce'
    | 'dangerousSites'
    | 'autoMiniPlayer'
  >;

export function setup({ maxTabs, beforeNavigate, ...callbacks }: SetupOptions = {}) {
  const surface = new FakeSurface();
  const logger: Logger = { warn: vi.fn(), error: vi.fn() };
  const onChange = vi.fn();
  const manager = new TabManager({
    surface,
    logger,
    maxTabs: maxTabs ?? 5,
    beforeNavigate: beforeNavigate ?? (() => Promise.resolve()),
    onChange,
    ...callbacks,
  });
  return { manager, surface, logger, onChange };
}
