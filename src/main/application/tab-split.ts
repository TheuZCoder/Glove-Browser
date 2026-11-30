import type { SplitState } from '../../contracts/browser-state';
import { clampSplitRatio } from '../../contracts/layout';
import type { SplitViews, TabSurface, TabView } from './ports';
import type { TabHost } from './tab-host';
import type { TabRecord } from './tab-record';

/** Duas abas lado a lado (FEAT-123): quem fica à esquerda, à direita e a proporção. */
export type { SplitState };

/** As views na janela agora: a da aba ativa e, na tela dividida, a da outra metade. */
export type FrontViews = { main: TabView | null; partner: TabView | null };

/** A tela dividida de uma janela. A aba ativa é sempre uma das metades enquanto ela dura. */
export class TabSplit {
  private state: SplitState | null = null;

  get current(): SplitState | null {
    return this.state;
  }

  has(id: number): boolean {
    return this.state !== null && (this.state.leftId === id || this.state.rightId === id);
  }

  /** A outra metade, para quem está numa delas. */
  partnerOf(id: number): number | null {
    if (!this.state || !this.has(id)) return null;
    return this.state.leftId === id ? this.state.rightId : this.state.leftId;
  }

  /** A aba ativa fica à esquerda; a escolhida, à direita. */
  start(activeId: number, otherId: number): void {
    this.state = { leftId: activeId, rightId: otherId, ratio: this.state?.ratio ?? 0.5 };
  }

  /** Desfaz; `true` se havia divisão. */
  end(): boolean {
    const had = this.state !== null;
    this.state = null;
    return had;
  }

  /** A aba da outra metade da ativa, se houver divisão. */
  partnerTab(active: TabRecord | undefined, host: Pick<TabHost, 'find'>): TabRecord | undefined {
    const id = active ? this.partnerOf(active.id) : null;
    return id === null ? undefined : host.find(id);
  }

  setRatio(ratio: number): void {
    if (this.state) this.state = { ...this.state, ratio: clampSplitRatio(ratio) };
  }
}

/** A página da aba pode aparecer: tem view e não é nova guia nem página de erro. */
export function showableView(tab: TabRecord | undefined): TabView | null {
  return tab?.view && !tab.isNewTab && !tab.error ? tab.view : null;
}

/**
 * O que deve estar na janela. A outra metade só aparece se a ativa também aparece: com uma das
 * duas na nova guia ou na página de erro, a ativa ocupa a área inteira.
 */
export function desiredFrontViews(
  active: TabRecord | undefined,
  partner: TabRecord | undefined,
  overlayOpen: boolean,
): FrontViews {
  const main = overlayOpen ? null : showableView(active);
  return { main, partner: main ? showableView(partner) : null };
}

/** Põe na janela as views desejadas e tira as outras; devolve o que ficou. */
export function syncFrontViews(
  surface: TabSurface,
  shown: FrontViews,
  desired: FrontViews,
  split: SplitViews | null,
): FrontViews {
  surface.setSplit(split);
  const wanted = [desired.main, desired.partner];
  for (const view of [shown.main, shown.partner]) {
    if (view && !wanted.includes(view)) surface.hide(view);
  }
  for (const view of wanted) {
    if (view && view !== shown.main && view !== shown.partner) surface.show(view);
  }
  return desired;
}

/** As views da divisão para a superfície, na ordem esquerda e direita. */
export function splitViewsOf(
  state: SplitState | null,
  activeId: number | null,
  views: FrontViews,
): SplitViews | null {
  if (!state || !views.main || !views.partner) return null;
  const activeIsLeft = state.leftId === activeId;
  return {
    left: activeIsLeft ? views.main : views.partner,
    right: activeIsLeft ? views.partner : views.main,
    ratio: state.ratio,
  };
}

/** A view sai da janela (a página fechou ou foi suspensa); devolve o que ficou. */
export function hideFrontView(surface: TabSurface, shown: FrontViews, view: TabView): FrontViews {
  if (view !== shown.main && view !== shown.partner) return shown;
  surface.hide(view);
  return {
    main: shown.main === view ? null : shown.main,
    partner: shown.partner === view ? null : shown.partner,
  };
}

/** O que a tela dividida oferece de fora do TabManager (FEAT-123). */
export type SplitControl = {
  /** A aba ativa à esquerda e esta à direita. */
  splitWith(id: number): void;
  unsplit(): void;
  /** A divisória foi arrastada; com `announce`, a UI também fica sabendo (desenha a divisória). */
  setRatio(ratio: number, announce?: boolean): void;
  readonly state: SplitState | null;
  /** A página da outra metade ganhou o foco: ela vira a ativa, e a divisão continua. */
  pageFocused(id: number): void;
};

type SplitManager = {
  activeId: () => number | null;
  activate: (id: number) => void;
  wake: (tab: TabRecord) => Promise<void>;
  /** Refaz só a posição das views, sem avisar a UI. */
  layout: () => void;
};

export function splitControlOf(
  split: TabSplit,
  host: Pick<TabHost, 'find' | 'refresh'>,
  manager: SplitManager,
): SplitControl {
  return {
    splitWith(id) {
      const other = host.find(id);
      const activeId = manager.activeId();
      if (!other || activeId === null || id === activeId) return;
      split.start(activeId, id);
      // A cópia leve (FEAT-052) não aparece ao lado: a página volta de verdade.
      void manager.wake(other);
      host.refresh();
    },
    unsplit() {
      if (split.end()) host.refresh();
    },
    setRatio(ratio, announce = false) {
      split.setRatio(ratio);
      if (announce) host.refresh();
      else manager.layout();
    },
    get state() {
      return split.current;
    },
    pageFocused(id) {
      if (split.has(id)) manager.activate(id);
    },
  };
}

/** As views na frente da janela e a divisão: o que o TabManager põe e tira da janela. */
export class TabFront {
  readonly split = new TabSplit();
  private shown: FrontViews = { main: null, partner: null };

  constructor(
    private readonly surface: TabSurface,
    private readonly host: Pick<TabHost, 'find'>,
  ) {}

  /** A view da aba ativa na janela, se houver. */
  get mainView(): TabView | null {
    return this.shown.main;
  }

  /** A aba está na frente: a ativa e, na tela dividida, a outra metade. */
  isFront(id: number, activeId: number | null): boolean {
    return id === activeId || this.split.has(id);
  }

  /** Põe na janela a ativa e, dividida, a outra metade; tira o resto. */
  sync(active: TabRecord | undefined, overlayOpen: boolean): void {
    const desired = desiredFrontViews(
      active,
      this.split.partnerTab(active, this.host),
      overlayOpen,
    );
    const split = splitViewsOf(this.split.current, active?.id ?? null, desired);
    this.shown = syncFrontViews(this.surface, this.shown, desired, split);
  }

  hide(view: TabView): void {
    this.shown = hideFrontView(this.surface, this.shown, view);
  }

  /** A janela fechou. */
  reset(): void {
    this.shown = { main: null, partner: null };
    this.split.end();
  }
}
