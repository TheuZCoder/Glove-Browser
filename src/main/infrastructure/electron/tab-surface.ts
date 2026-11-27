import { WebContentsView, type BrowserWindow, type WebContents } from 'electron';
import type { BrowserWindowConstructorOptions, NavigationEntry } from 'electron';
import type { TabFossil } from '../../../contracts/fossil';
import { CHROME_HEIGHT, SIDE_PANEL_WIDTH } from '../../../contracts/layout';
import type {
  PopupContents,
  TabHistory,
  TabSurface,
  TabView,
  TabViewEvents,
} from '../../application/ports';
import { externalSchemeOf } from '../../domain/external-protocols';
import { isSafeWebUrl } from '../../domain/navigation';
import { isActivatingInput, UserActivation } from '../../domain/popups/popup-policy';
import type { KeyInput } from '../../domain/shortcuts';
import { tabWebPreferences } from './web-preferences';
import { capturePageFossil } from './page-fossil';
import { requestGateOf } from './request-gate';

/** Opções que o Electron passa a `createWindow`; levam o WebContents do pop-up, fora dos tipos. */
type PopupWindowOptions = BrowserWindowConstructorOptions & { webContents?: WebContents };

/** Código do Chromium para navegação cancelada (comum em redirects); não é erro para o usuário. */
const ERR_ABORTED = -3;

/** Histórico guardado de uma aba suspensa; o Electron recria a aba a partir dele. */
type SavedHistory = { entries: NavigationEntry[]; index: number };

/** Quanto esperar a página aceitar ou recusar sair antes de desistir de suspendê-la. */
const DISCARD_TIMEOUT_MS = 5_000;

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
    try {
      await this.contents.loadURL(url);
    } catch (error) {
      // Navegação substituída por outra; o evento `did-fail-load` cobre as falhas reais.
      if (!isAbortError(error)) throw error;
    }
  }
  reload(): void {
    this.contents.reload();
  }
  recover(): void {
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
  goBack(): void {
    this.contents.navigationHistory.goBack();
  }
  goForward(): void {
    this.contents.navigationHistory.goForward();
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

  discard(): Promise<TabHistory | null> {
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

  fossil(): Promise<TabFossil | null> {
    return capturePageFossil(this.contents);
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
};

/** Adaptador de abas sobre `WebContentsView`: cria, posiciona e mostra as abas na janela. */
export class ElectronTabSurface implements TabSurface {
  private readonly views = new Set<ElectronTabView>();
  /** Views na janela agora; só elas encolhem com o painel, as de fundo ajustam ao aparecer. */
  private readonly shown = new Set<ElectronTabView>();
  private sidePanelOpen = false;

  constructor(private readonly options: ElectronTabSurfaceOptions) {
    options.window.on('resize', () => {
      this.layout();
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

  private layout(): void {
    for (const view of this.views) this.applyBounds(view);
  }

  private applyBounds(view: ElectronTabView): void {
    if (this.options.window.isDestroyed()) return;
    const [width = 0, height = 0] = this.options.window.getContentSize();
    // Só muda a largura: a página refaz o layout uma vez e o vídeo segue tocando (FEAT-075).
    const sidePanel = this.sidePanelOpen ? SIDE_PANEL_WIDTH : 0;
    view.native.setBounds({
      x: 0,
      y: CHROME_HEIGHT,
      width: Math.max(0, width - sidePanel),
      height: Math.max(0, height - CHROME_HEIGHT),
    });
  }

  private electronViewOf(view: TabView): ElectronTabView {
    if (!(view instanceof ElectronTabView) || !this.views.has(view)) {
      throw new Error('Esta aba não pertence a esta janela.');
    }
    return view;
  }

  private registerEvents(contents: WebContents, events: TabViewEvents): void {
    // Evita que o IP local vaze por WebRTC fora de um proxy (RF-PRV-04).
    contents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
    forwardPageEvents(contents, events);

    // Pop-up só com gesto do usuário, e sempre como aba do Glove, nunca janela (FEAT-009).
    const activation = new UserActivation();
    contents.on('input-event', (_event, input) => {
      const key =
        'keyCode' in input && typeof input.keyCode === 'string' ? input.keyCode : undefined;
      if (isActivatingInput(input.type, key)) activation.record(Date.now());
    });
    // Fora da web, só esquemas da lista e com gesto, e o usuário confirma (FEAT-012). O resto
    // (`file:`, `javascript:`...) é ignorado.
    const requestExternal = (url: string) => {
      if (externalSchemeOf(url) !== null && activation.consume(Date.now())) {
        events.onExternalProtocol(url);
      }
    };
    this.handleWindowOpen(contents, events, activation, requestExternal);
    guardNavigation(contents, events, requestExternal);
    contents.on('before-input-event', (event, input) => {
      if (this.options.onKeyInput(input)) event.preventDefault();
    });
  }

  /** Pedidos de `window.open` e `target=_blank`: viram aba do Glove ou são negados. */
  private handleWindowOpen(
    contents: WebContents,
    events: TabViewEvents,
    activation: UserActivation,
    requestExternal: (url: string) => void,
  ): void {
    contents.setWindowOpenHandler(({ url }) => {
      if (!isSafeWebUrl(url)) {
        requestExternal(url);
        return { action: 'deny' };
      }
      if (!activation.consume(Date.now())) {
        events.onPopupBlocked(url);
        return { action: 'deny' };
      }
      const accept = events.onPopupRequested(url);
      if (!accept) return { action: 'deny' };
      return {
        action: 'allow',
        // A aba do pop-up vive por conta própria, mesmo se a aba de origem fechar.
        outlivesOpener: true,
        // Mesmas proteções de toda aba, por cima do que a página pedir em `features`.
        overrideBrowserWindowOptions: {
          webPreferences: tabWebPreferences(this.options.partition),
        },
        createWindow: (options) => {
          const view = accept({ kind: 'popup-contents', state: options });
          return this.electronViewOf(view).webContents;
        },
      };
    });
  }
}

/** Repassa ao gerenciador o que a página informa: título, carregamento, navegação e busca. */
function forwardPageEvents(contents: WebContents, events: TabViewEvents): void {
  contents.on('page-title-updated', (_event, title) => {
    events.onTitleChanged(title);
  });
  contents.on('did-start-loading', () => {
    events.onLoadingStarted();
  });
  contents.on('did-stop-loading', () => {
    events.onLoadingStopped();
  });
  contents.on('did-navigate', () => {
    events.onNavigated();
  });
  contents.on('did-navigate-in-page', () => {
    events.onNavigated();
  });
  contents.on('did-start-navigation', (details) => {
    if (details.isMainFrame) {
      events.onDocumentNavigationStarted({ isSameDocument: details.isSameDocument });
    }
  });
  contents.on('found-in-page', (_event, result) => {
    events.onFindResult({ activeMatch: result.activeMatchOrdinal, matches: result.matches });
  });
  contents.on('did-fail-load', (...[, code, description, validatedUrl, isMainFrame]) => {
    if (code === ERR_ABORTED || !isMainFrame) return;
    events.onLoadFailed(validatedUrl, description);
  });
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
}

/**
 * Links, scripts e redirecionamentos passam pelo HTTPS por padrão (FEAT-011) e perdem os
 * parâmetros de rastreio (FEAT-018). Esquemas fora da web nunca carregam na aba.
 */
function guardNavigation(
  contents: WebContents,
  events: TabViewEvents,
  requestExternal: (url: string) => void,
): void {
  contents.on('will-navigate', (event) => {
    if (!isSafeWebUrl(event.url)) {
      event.preventDefault();
      requestExternal(event.url);
    } else if (events.onNavigationRequested(event.url)) {
      event.preventDefault();
    }
  });
  contents.on('will-redirect', (event) => {
    if (!isSafeWebUrl(event.url)) {
      event.preventDefault();
    } else if (event.isMainFrame && events.onNavigationRequested(event.url)) {
      event.preventDefault();
    }
  });
}
