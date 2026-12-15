import {
  WebContentsView,
  type BrowserWindow,
  type ContextMenuParams,
  type WebContents,
} from 'electron';
import { STRICT_WEBRTC_POLICY } from '../../domain/webrtc/udp-sites';
import type { NavigationEntry } from 'electron';
import type { TabFossil } from '../../../contracts/fossil';
import type {
  PopupContents,
  SplitViews,
  TabHistory,
  TabSurface,
  TabView,
  TabViewEvents,
} from '../../application/ports';
import type { KeyInput } from '../../domain/shortcuts';
import type { PageHistoryList } from '../../domain/page-menu/history-menu';
import { guardPage, type PopupWindowOptions } from './tab-guards';
import { tabWebPreferences } from './web-preferences';
import { capturePageFossil } from './page-fossil';
import { readPageArticle } from './page-reader';
import { requestGateOf } from './request-gate';
import { pageBounds } from './page-bounds';
import { loadFavicon } from './page-favicon';
import { setPageFrozen } from './page-freeze';
import { forwardPageEvents } from './page-events';
import { closeMiniPlayer, followMiniPlayer, openMiniPlayer } from './page-mini-player';

/** Histórico guardado de uma aba suspensa; o Electron recria a aba a partir dele. */
type SavedHistory = { entries: NavigationEntry[]; index: number };

/** Quanto esperar a página aceitar ou recusar sair antes de desistir de suspendê-la. */
const DISCARD_TIMEOUT_MS = 5_000;

/** Mundo isolado só para sair da tela cheia; os scripts da página não alcançam este código. */
const FULLSCREEN_WORLD_ID = 1006;

/** Qualidade da foto da página exibida sob painéis; só precisa parecer a página. */
const SNAPSHOT_JPEG_QUALITY = 75;

function isAbortError(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ERR_ABORTED';
}

class ElectronTabView implements TabView {
  readonly contentsId: number;
  private watchingCut = false;
  /** O Glove pediu para fechar a página; sem isso, um `destroyed` foi a página se fechando. */
  closing = false;
  /** O Glove encerrou o processo travado para recarregar: essa queda não é erro (FEAT-044). */
  recovering = false;
  /** Congelada como o Glove pediu por último (FEAT-095) e como a página está de fato. */
  private wantsFrozen = false;
  private frozen = false;
  /** Os pedidos ao Chromium saem um de cada vez, na ordem em que vieram. */
  private lifecycle: Promise<void> = Promise.resolve();
  /** Confere o modo mini da página e avisa o gerenciador (FEAT-125). */
  checkMiniPlayer: () => void = () => undefined;

  /**
   * Guardado na criação: depois que a página se fecha, ler `native.webContents` trava o
   * processo principal no Electron 45, e `isDestroyed()` precisa continuar respondendo.
   */
  private readonly contents: WebContents;

  constructor(readonly native: WebContentsView) {
    this.contents = native.webContents;
    this.contentsId = this.contents.id;
  }

  /** Conteúdo web da aba, mesmo depois de destruído. */
  get webContents(): WebContents {
    return this.contents;
  }

  async load(url: string): Promise<void> {
    void this.setFrozen(false);
    try {
      await this.contents.loadURL(url);
    } catch (error) {
      // Navegação substituída por outra; o evento `did-fail-load` cobre as falhas reais.
      if (!isAbortError(error)) throw error;
    }
  }
  reload(ignoringCache = false): void {
    void this.setFrozen(false);
    if (ignoringCache) this.contents.reloadIgnoringCache();
    else this.contents.reload();
  }
  recover(): void {
    void this.setFrozen(false);
    if (!this.contents.isCrashed()) {
      // Como na documentação do Electron para `unresponsive`: encerra e recarrega.
      this.recovering = true;
      this.contents.forcefullyCrashRenderer();
    }
    this.contents.reload();
  }
  stop(): void {
    this.contents.stop();
  }
  goToOffset(offset: number): void {
    this.contents.navigationHistory.goToOffset(offset);
  }
  canGoToOffset(offset: number): boolean {
    return this.contents.navigationHistory.canGoToOffset(offset);
  }
  historyList(): PageHistoryList {
    if (this.contents.isDestroyed()) return { pages: [], index: -1 };
    const { navigationHistory } = this.contents;
    const pages = navigationHistory.getAllEntries().map(({ url, title }) => ({ url, title }));
    return { pages, index: navigationHistory.getActiveIndex() };
  }
  canGoBack(): boolean {
    return this.contents.navigationHistory.canGoBack();
  }
  canGoForward(): boolean {
    return this.contents.navigationHistory.canGoForward();
  }
  currentUrl(): string {
    return this.contents.getURL();
  }
  isDestroyed(): boolean {
    return this.contents.isDestroyed();
  }
  destroy(): void {
    this.closing = true;
    this.contents.close();
  }
  isAudible(): boolean {
    return this.contents.isCurrentlyAudible();
  }
  isFrozen(): boolean {
    return this.wantsFrozen;
  }
  setFrozen(frozen: boolean): Promise<void> {
    this.wantsFrozen = frozen;
    this.lifecycle = this.lifecycle.then(async () => {
      const wanted = this.wantsFrozen;
      // Sem conseguir congelar (depurador em uso), a página segue rodando, como antes.
      if (wanted !== this.frozen && (await setPageFrozen(this.contents, wanted))) {
        this.frozen = wanted;
      }
    });
    return this.lifecycle;
  }
  setAudioMuted(muted: boolean): void {
    if (!this.contents.isDestroyed()) this.contents.setAudioMuted(muted);
  }
  async openMiniPlayer(): Promise<boolean> {
    // Congelada, a página não responderia ao pedido.
    await this.setFrozen(false);
    const opened = await openMiniPlayer(this.contents);
    this.checkMiniPlayer();
    return opened;
  }
  async closeMiniPlayer(): Promise<void> {
    await closeMiniPlayer(this.contents);
    this.checkMiniPlayer();
  }
  find(text: string, { forward, newSession }: { forward: boolean; newSession: boolean }): void {
    // No Electron, `findNext: true` é que começa uma busca nova.
    this.contents.findInPage(text, { forward, findNext: newSession });
  }
  stopFind(): void {
    this.contents.stopFindInPage('keepSelection');
  }
  setZoomFactor(factor: number): void {
    this.contents.setZoomFactor(factor);
  }
  setNetworkCut(cut: boolean): void {
    const { contents } = this;
    if (contents.isDestroyed()) return;
    const gate = requestGateOf(contents.session);
    const id = contents.id;
    gate.setCut(id, cut);
    // A página fechada (ou suspensa) não deixa o corte para trás na sessão.
    if (cut && !this.watchingCut) {
      this.watchingCut = true;
      contents.once('destroyed', () => {
        gate.setCut(id, false);
      });
    }
  }

  async discard(): Promise<TabHistory | null> {
    // Congelada, a página não responderia ao `beforeunload` e a suspensão esperaria à toa.
    await this.setFrozen(false);
    const contents = this.contents;
    const entries = contents.navigationHistory.getAllEntries();
    const index = contents.navigationHistory.getActiveIndex();
    return new Promise((resolve) => {
      const finish = (history: TabHistory | null) => {
        clearTimeout(timer);
        contents.off('will-prevent-unload', refused);
        contents.off('destroyed', closed);
        resolve(history);
      };
      // Sem `preventDefault`, a recusa da página vale: ela continua aberta (ADR-0007).
      const refused = () => {
        this.closing = false;
        finish(null);
      };
      const closed = () => {
        finish({ kind: 'tab-history', state: { entries, index } satisfies SavedHistory });
      };
      const timer = setTimeout(refused, DISCARD_TIMEOUT_MS);
      this.closing = true;
      contents.once('will-prevent-unload', refused);
      contents.once('destroyed', closed);
      contents.close({ waitForBeforeUnload: true });
    });
  }

  async fossil(): Promise<TabFossil | null> {
    await this.setFrozen(false);
    return capturePageFossil(this.contents);
  }
  async article(): Promise<TabFossil | null> {
    await this.setFrozen(false);
    return readPageArticle(this.contents);
  }

  favicon(url: string): Promise<string | null> {
    if (this.contents.isDestroyed()) return Promise.resolve(null);
    return loadFavicon(this.contents.session, url);
  }
  historySnapshot(): TabHistory | null {
    if (this.contents.isDestroyed()) return null;
    const { navigationHistory } = this.contents;
    const entries = navigationHistory.getAllEntries();
    if (entries.length === 0) return null;
    const state: SavedHistory = { entries, index: navigationHistory.getActiveIndex() };
    return { kind: 'tab-history', state };
  }

  async restore(history: TabHistory): Promise<void> {
    // Só este adaptador cria `TabHistory`, sempre com um `SavedHistory` dentro.
    const saved = history.state as SavedHistory;
    try {
      await this.contents.navigationHistory.restore(saved);
    } catch (error) {
      if (!isAbortError(error)) throw error;
    }
  }
}

export type ElectronTabSurfaceOptions = {
  window: BrowserWindow;
  partition: string;
  /** Recebe teclas pressionadas dentro da página; retorna `true` se era um atalho do Glove. */
  onKeyInput: (input: KeyInput) => boolean;
  /** Clique com o botão direito na página (FEAT-085). */
  onContextMenu: (contents: WebContents, params: ContextMenuParams) => void;
  /** A barra de favoritos está ligada (FEAT-162): lido a cada vez que a página é posicionada. */
  bookmarksBar?: () => boolean;
};

/** Adaptador de abas sobre `WebContentsView`: cria, posiciona e mostra as abas na janela. */
export class ElectronTabSurface implements TabSurface {
  private readonly views = new Set<ElectronTabView>();
  /** Views na janela agora; só elas encolhem com o painel, as de fundo ajustam ao aparecer. */
  private readonly shown = new Set<ElectronTabView>();
  private sidePanelOpen = false;
  /** A aba cuja página está em tela cheia (BUG-006); só uma por janela. */
  private fullscreenView: ElectronTabView | null = null;
  /** Tela dividida (FEAT-123): as duas views e a proporção da esquerda. */
  private split: SplitViews | null = null;

  constructor(private readonly options: ElectronTabSurfaceOptions) {
    options.window.on('resize', () => {
      this.relayout();
    });
  }

  createView(events: TabViewEvents, popup?: PopupContents): TabView {
    // O pop-up já tem um WebContents ligado à página que o abriu (`window.opener`).
    const popupOptions = popup?.state as PopupWindowOptions | undefined;
    const native = new WebContentsView({
      webPreferences: tabWebPreferences(this.options.partition),
      ...(popupOptions?.webContents ? { webContents: popupOptions.webContents } : {}),
    });
    const view = new ElectronTabView(native);
    this.views.add(view);
    this.registerEvents(view.webContents, events);
    watchPageProcess(view, events);
    view.checkMiniPlayer = followMiniPlayer(view.webContents, (state) => {
      events.onMiniPlayerChanged(state);
    });
    this.watchFullscreen(view);
    view.webContents.once('destroyed', () => {
      // Avisa antes de esquecer a view, para o gerenciador ainda conseguir tirá-la da janela.
      if (!view.closing) events.onClosedByPage();
      this.views.delete(view);
    });
    this.applyBounds(view);
    return view;
  }

  show(view: TabView): void {
    const tabView = this.electronViewOf(view);
    // A aba que aparece volta a rodar na hora (FEAT-095).
    void tabView.setFrozen(false);
    if (!this.options.window.isDestroyed()) {
      this.applyBounds(tabView);
      this.options.window.contentView.addChildView(tabView.native);
      this.shown.add(tabView);
    }
  }

  hide(view: TabView): void {
    // Uma view cuja página já fechou pode ter saído de `views`; tirá-la da janela ainda vale.
    if (!(view instanceof ElectronTabView)) return;
    this.shown.delete(view);
    if (view === this.fullscreenView) this.leaveFullscreen(view);
    if (!this.options.window.isDestroyed()) {
      this.options.window.contentView.removeChildView(view.native);
    }
  }

  historyOf({ url, title }: { url: string; title: string }): TabHistory {
    return {
      kind: 'tab-history',
      state: { entries: [{ url, title }], index: 0 } satisfies SavedHistory,
    };
  }

  async capture(view: TabView): Promise<string> {
    const image = await this.electronViewOf(view).webContents.capturePage();
    return `data:image/jpeg;base64,${image.toJPEG(SNAPSHOT_JPEG_QUALITY).toString('base64')}`;
  }

  setSidePanel(open: boolean): void {
    if (open === this.sidePanelOpen) return;
    this.sidePanelOpen = open;
    // Abas de fundo não refazem o layout à toa: `show` acerta o tamanho delas ao aparecer.
    for (const view of this.shown) this.applyBounds(view);
  }

  setSplit(split: SplitViews | null): void {
    const current = this.split;
    if (
      current?.left === split?.left &&
      current?.right === split?.right &&
      current?.ratio === split?.ratio
    ) {
      return;
    }
    this.split = split;
    for (const view of this.shown) this.applyBounds(view);
  }

  /** Reposiciona todas as páginas: a janela mudou de tamanho ou a barra de favoritos (FEAT-162). */
  relayout(): void {
    for (const view of this.views) this.applyBounds(view);
  }

  private applyBounds(view: ElectronTabView): void {
    if (this.options.window.isDestroyed()) return;
    const [width = 0, height = 0] = this.options.window.getContentSize();
    view.native.setBounds(
      pageBounds(width, height, {
        sidePanelOpen: this.sidePanelOpen,
        fullscreen: view === this.fullscreenView,
        split: this.halfOf(view),
        bookmarksBar: this.options.bookmarksBar?.() ?? false,
      }),
    );
  }

  private halfOf(view: ElectronTabView): { half: 'left' | 'right'; ratio: number } | undefined {
    const { split } = this;
    if (split?.left === view) return { half: 'left', ratio: split.ratio };
    if (split?.right === view) return { half: 'right', ratio: split.ratio };
    return undefined;
  }

  /**
   * Vídeo em tela cheia (BUG-006): o Electron põe a janela em tela cheia, mas a página ficava
   * no mesmo retângulo, abaixo da barra. Agora ela cobre a janela até sair da tela cheia.
   */
  private watchFullscreen(view: ElectronTabView): void {
    const contents = view.webContents;
    contents.on('enter-html-full-screen', () => {
      if (!this.shown.has(view)) return;
      this.fullscreenView = view;
      this.applyBounds(view);
      // Na tela dividida, a página em tela cheia fica por cima da outra metade (FEAT-123).
      if (!this.options.window.isDestroyed())
        this.options.window.contentView.addChildView(view.native);
    });
    contents.on('leave-html-full-screen', () => {
      if (this.fullscreenView !== view) return;
      this.fullscreenView = null;
      this.applyBounds(view);
    });
    contents.once('destroyed', () => {
      if (this.fullscreenView === view) this.leaveFullscreen(view);
    });
  }

  /** A aba saiu da frente (outra aba, painel, fechou): a janela sai da tela cheia junto. */
  private leaveFullscreen(view: ElectronTabView): void {
    this.fullscreenView = null;
    const { window } = this.options;
    if (!window.isDestroyed() && window.isFullScreen()) window.setFullScreen(false);
    if (!view.isDestroyed()) {
      view.webContents
        .executeJavaScriptInIsolatedWorld(FULLSCREEN_WORLD_ID, [
          { code: 'document.fullscreenElement && document.exitFullscreen()' },
        ])
        .catch(() => undefined);
    }
  }

  private electronViewOf(view: TabView): ElectronTabView {
    if (!(view instanceof ElectronTabView) || !this.views.has(view)) {
      throw new Error('Esta aba não pertence a esta janela.');
    }
    return view;
  }

  private registerEvents(contents: WebContents, events: TabViewEvents): void {
    // Evita que o IP local vaze por WebRTC fora de um proxy (RF-PRV-04); os sites da lista de
    // chamadas e jogos na nuvem ganham UDP ao navegar (FEAT-163).
    contents.setWebRTCIPHandlingPolicy(STRICT_WEBRTC_POLICY);
    forwardPageEvents(contents, events);

    guardPage(contents, events, {
      partition: this.options.partition,
      adoptPopup: (accept, options) =>
        this.electronViewOf(accept({ kind: 'popup-contents', state: options })).webContents,
    });
    contents.on('context-menu', (_event, params) => {
      this.options.onContextMenu(contents, params);
    });
    contents.on('before-input-event', (event, input) => {
      if (this.options.onKeyInput(input)) event.preventDefault();
    });
  }
}

/** Queda e travamento do processo da página (FEAT-044). */
function watchPageProcess(view: ElectronTabView, events: TabViewEvents): void {
  const contents = view.webContents;
  contents.on('render-process-gone', (_event, details) => {
    // Fechar a aba ou suspendê-la também encerra o processo; isso não é queda.
    if (view.closing || contents.isDestroyed()) return;
    if (view.recovering) {
      view.recovering = false;
      return;
    }
    events.onPageGone(details.reason);
  });
  contents.on('unresponsive', () => {
    events.onUnresponsive();
  });
  contents.on('responsive', () => {
    events.onResponsive();
  });
  // Por evento, sem consultar de tempos em tempos (FEAT-077).
  contents.on('audio-state-changed', ({ audible }) => {
    events.onAudioStateChanged(audible);
  });
}
