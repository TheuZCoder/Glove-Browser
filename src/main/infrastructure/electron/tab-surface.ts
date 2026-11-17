import { WebContentsView, type BrowserWindow, type WebContents } from 'electron';
import { CHROME_HEIGHT } from '../../../contracts/layout';
import type { NavigationEntry } from 'electron';
import type { TabHistory, TabSurface, TabView, TabViewEvents } from '../../application/ports';
import { isSafeWebUrl } from '../../domain/navigation';
import type { KeyInput } from '../../domain/shortcuts';
import { tabWebPreferences } from './web-preferences';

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

  constructor(readonly native: WebContentsView) {
    this.contentsId = native.webContents.id;
  }

  private get contents(): WebContents {
    return this.native.webContents;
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
        finish(null);
      };
      const closed = () => {
        finish({ kind: 'tab-history', state: { entries, index } satisfies SavedHistory });
      };
      const timer = setTimeout(refused, DISCARD_TIMEOUT_MS);
      contents.once('will-prevent-unload', refused);
      contents.once('destroyed', closed);
      contents.close({ waitForBeforeUnload: true });
    });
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

  constructor(private readonly options: ElectronTabSurfaceOptions) {
    options.window.on('resize', () => {
      this.layout();
    });
  }

  createView(events: TabViewEvents): TabView {
    const native = new WebContentsView({
      webPreferences: tabWebPreferences(this.options.partition),
    });
    const view = new ElectronTabView(native);
    this.views.add(view);
    this.registerEvents(native.webContents, events);
    native.webContents.once('destroyed', () => this.views.delete(view));
    this.applyBounds(view);
    return view;
  }

  show(view: TabView): void {
    const native = this.nativeOf(view);
    if (!this.options.window.isDestroyed()) {
      this.options.window.contentView.addChildView(native);
    }
  }

  hide(view: TabView): void {
    const native = this.nativeOf(view);
    if (!this.options.window.isDestroyed()) {
      this.options.window.contentView.removeChildView(native);
    }
  }

  async capture(view: TabView): Promise<string> {
    const image = await this.nativeOf(view).webContents.capturePage();
    return `data:image/jpeg;base64,${image.toJPEG(SNAPSHOT_JPEG_QUALITY).toString('base64')}`;
  }

  private layout(): void {
    for (const view of this.views) this.applyBounds(view);
  }

  private applyBounds(view: ElectronTabView): void {
    if (this.options.window.isDestroyed()) return;
    const [width = 0, height = 0] = this.options.window.getContentSize();
    view.native.setBounds({
      x: 0,
      y: CHROME_HEIGHT,
      width,
      height: Math.max(0, height - CHROME_HEIGHT),
    });
  }

  private nativeOf(view: TabView): WebContentsView {
    if (!(view instanceof ElectronTabView) || !this.views.has(view)) {
      throw new Error('Esta aba não pertence a esta janela.');
    }
    return view.native;
  }

  private registerEvents(contents: WebContents, events: TabViewEvents): void {
    // Evita que o IP local vaze por WebRTC fora de um proxy (RF-PRV-04).
    contents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');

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
    contents.on('did-fail-load', (_event, code, description, validatedUrl, isMainFrame) => {
      if (code === ERR_ABORTED || !isMainFrame) return;
      events.onLoadFailed(validatedUrl, description);
    });

    // Páginas não criam janelas nem navegam para esquemas privilegiados.
    contents.setWindowOpenHandler(({ url }) => {
      if (isSafeWebUrl(url)) events.onOpenRequested(url);
      return { action: 'deny' };
    });
    contents.on('will-navigate', (event, url) => {
      if (!isSafeWebUrl(url)) event.preventDefault();
    });
    contents.on('will-redirect', (event, url) => {
      if (!isSafeWebUrl(url)) event.preventDefault();
    });
    contents.on('before-input-event', (event, input) => {
      if (this.options.onKeyInput(input)) event.preventDefault();
    });
  }
}
