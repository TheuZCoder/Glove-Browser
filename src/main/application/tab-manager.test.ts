import { describe, expect, it, vi } from 'vitest';
import type { MediaCaptureKind } from '../../contracts/permissions';
import { GloveFailure } from '../domain/glove-failure';
import type {
  Logger,
  PopupContents,
  TabHistory,
  TabSurface,
  TabView,
  TabViewEvents,
} from './ports';
import { MAX_CLOSED_TABS, TabManager, type TabManagerOptions } from './tab-manager';

let nextContentsId = 100;

class FakeTabView implements TabView {
  readonly contentsId = nextContentsId++;
  url = '';
  destroyed = false;
  history = { back: false, forward: false };
  readonly load = vi.fn((url: string) => {
    this.url = url;
    return Promise.resolve();
  });
  readonly reload = vi.fn();
  readonly stop = vi.fn();
  readonly goBack = vi.fn();
  readonly goForward = vi.fn();
  readonly find = vi.fn();
  readonly stopFind = vi.fn();
  readonly setZoomFactor = vi.fn();
  audible = false;
  /** Simula uma página com formulário editado, que recusa sair. */
  refusesToLeave = false;
  restoredFrom: TabHistory | null = null;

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
  historySnapshot(): TabHistory | null {
    return this.url === '' ? null : { kind: 'tab-history', state: this.url };
  }
  restore(history: TabHistory): Promise<void> {
    this.restoredFrom = history;
    this.url = history.state as string;
    return Promise.resolve();
  }
}

class FakeSurface implements TabSurface {
  readonly views: FakeTabView[] = [];
  readonly visible = new Set<TabView>();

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
  historyOf({ url }: { url: string; title: string }): TabHistory {
    return { kind: 'tab-history', state: url };
  }
  view(index: number): FakeTabView {
    const view = this.views[index];
    if (!view) throw new Error(`Sem view ${index}`);
    return view;
  }
}

type SetupOptions = {
  maxTabs?: number;
  beforeNavigate?: () => Promise<void>;
  now?: () => number;
  usesCameraOrMicrophone?: (contentsId: number, url: string) => boolean;
  removesTrackingParams?: (url: string) => boolean;
  mediaCaptureOf?: (contentsId: number) => readonly MediaCaptureKind[];
  history?: TabManagerOptions['history'];
  isBookmarked?: (url: string) => boolean;
  siteZoom?: TabManagerOptions['siteZoom'];
};

function setup(options: SetupOptions = {}) {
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
  });
  return { manager, surface, logger, onChange };
}

describe('TabManager', () => {
  it('abre uma nova guia ativa sem criar view até haver navegação', () => {
    const { manager, surface } = setup();
    manager.open();
    const [tab] = manager.snapshot();
    expect(tab).toMatchObject({ id: 1, isNewTab: true, title: '', canGoBack: false });
    expect(manager.activeId).toBe(1);
    expect(surface.views).toHaveLength(0);
  });

  it('navega a aba ativa, mostra a view e resolve o endereço', async () => {
    const { manager, surface } = setup();
    manager.open();
    await manager.navigate('example.com');
    expect(surface.view(0).load).toHaveBeenCalledWith('https://example.com/');
    expect(surface.visible.has(surface.view(0))).toBe(true);
    expect(manager.snapshot()[0]).toMatchObject({
      url: 'https://example.com/',
      title: 'example.com',
      isNewTab: false,
      isLoading: true,
    });
  });

  describe('parâmetros de rastreio (FEAT-018)', () => {
    const TRACKED = 'https://loja.example/item?id=7&utm_source=news&fbclid=abc';
    const CLEAN = 'https://loja.example/item?id=7';

    it('o endereço digitado abre sem os parâmetros, e a barra mostra o limpo', async () => {
      const { manager, surface } = setup();
      manager.open();
      await manager.navigate(TRACKED);
      expect(surface.view(0).load).toHaveBeenCalledWith(CLEAN);
      expect(manager.snapshot()[0]?.url).toBe(CLEAN);
    });

    it('link ou redirecionamento com rastreio é trocado pelo limpo', async () => {
      const { manager, surface } = setup();
      manager.open('loja.example');
      await Promise.resolve();
      const view = surface.view(0);
      expect(view.events.onNavigationRequested(TRACKED)).toBe(true);
      await Promise.resolve();
      expect(view.load).toHaveBeenLastCalledWith(CLEAN);
      expect(view.events.onNavigationRequested(CLEAN)).toBe(false);
    });

    it('com a proteção desligada no site, o endereço fica como está', async () => {
      const { manager, surface } = setup({ removesTrackingParams: () => false });
      manager.open();
      await manager.navigate(TRACKED);
      expect(surface.view(0).load).toHaveBeenCalledWith(TRACKED);
      expect(surface.view(0).events.onNavigationRequested(TRACKED)).toBe(false);
    });
  });

  describe('restaurar sessão (FEAT-024)', () => {
    const saved = {
      tabs: [
        { url: 'https://a.example/', title: 'A' },
        { url: 'https://b.example/', title: 'B' },
        { url: 'https://c.example/', title: 'C' },
      ],
      active: 1,
    };

    it('reabre as abas e só carrega a da frente', () => {
      const { manager, surface } = setup();
      manager.restore(saved);
      const tabs = manager.snapshot();
      expect(tabs.map(({ url, title }) => [url, title])).toEqual([
        ['https://a.example/', 'A'],
        ['https://b.example/', 'B'],
        ['https://c.example/', 'C'],
      ]);
      expect(manager.activeId).toBe(tabs[1]?.id);
      expect(tabs.map(({ isSuspended }) => isSuspended)).toEqual([true, false, true]);
      expect(surface.views).toHaveLength(1);
      expect(surface.view(0).restoredFrom).toEqual({
        kind: 'tab-history',
        state: 'https://b.example/',
      });

      manager.activate(tabs[2]?.id ?? 0);
      expect(surface.views).toHaveLength(2);
      expect(manager.snapshot()[2]?.isSuspended).toBe(false);
    });

    it('respeita o limite de abas', () => {
      const { manager } = setup({ maxTabs: 2 });
      manager.restore({ ...saved, active: 2 });
      expect(manager.snapshot().map(({ url }) => url)).toEqual([
        'https://a.example/',
        'https://b.example/',
      ]);
    });

    it('guarda só as páginas web da janela', async () => {
      const { manager } = setup();
      manager.open('a.example');
      await Promise.resolve();
      manager.open();
      expect(manager.sessionWindow()).toEqual({
        tabs: [{ url: 'https://a.example/', title: 'a.example' }],
        active: 0,
      });
    });
  });

  describe('reabrir aba fechada (FEAT-017)', () => {
    async function withPages(...addresses: string[]) {
      const context = setup();
      for (const address of addresses) {
        context.manager.open(address);
        await Promise.resolve();
      }
      const order = () => context.manager.snapshot().map((tab) => tab.url);
      return { ...context, order };
    }

    it('reabre a última aba fechada no mesmo lugar, ativa e com o histórico', async () => {
      const { manager, surface, order } = await withPages('a.example', 'b.example', 'c.example');
      const closedView = surface.view(1);
      manager.close(manager.snapshot()[1]?.id ?? 0);
      expect(order()).toEqual(['https://a.example/', 'https://c.example/']);
      expect(manager.canReopenClosed).toBe(true);

      manager.reopenClosed();
      await Promise.resolve();
      expect(order()).toEqual(['https://a.example/', 'https://b.example/', 'https://c.example/']);
      const reopened = manager.snapshot()[1];
      expect(manager.activeId).toBe(reopened?.id);
      expect(reopened).toMatchObject({ title: 'b.example', isNewTab: false });
      const restored = surface.views.at(-1);
      expect(restored).not.toBe(closedView);
      expect(restored?.restoredFrom).toEqual({ kind: 'tab-history', state: 'https://b.example/' });
      expect(manager.canReopenClosed).toBe(false);
    });

    it('reabre na ordem inversa do fechamento', async () => {
      const { manager, order } = await withPages('a.example', 'b.example', 'c.example');
      const [, second, third] = manager.snapshot();
      manager.close(third?.id ?? 0);
      manager.close(second?.id ?? 0);
      manager.reopenClosed();
      expect(order()).toEqual(['https://a.example/', 'https://b.example/']);
      manager.reopenClosed();
      expect(order()).toEqual(['https://a.example/', 'https://b.example/', 'https://c.example/']);
    });

    it('apagar o histórico esquece as abas fechadas do site, ou todas (FEAT-023)', async () => {
      const { manager, order } = await withPages('a.example', 'b.example', 'c.example');
      const [, second, third] = manager.snapshot();
      manager.close(third?.id ?? 0);
      manager.close(second?.id ?? 0);

      manager.forgetClosedTabs('b.example');
      manager.reopenClosed();
      expect(order()).toEqual(['https://a.example/', 'https://c.example/']);

      manager.close(manager.snapshot()[1]?.id ?? 0);
      manager.forgetClosedTabs(null);
      expect(manager.canReopenClosed).toBe(false);
    });

    it('nova guia fechada não entra na lista; sem nada para reabrir, não faz nada', () => {
      const { manager, onChange } = setup();
      manager.open();
      manager.open();
      manager.close(2);
      onChange.mockClear();
      manager.reopenClosed();
      expect(manager.snapshot()).toHaveLength(1);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('aba suspensa fechada volta com o histórico guardado', async () => {
      const now = { value: 0 };
      const context = setup({ now: () => now.value });
      context.manager.open('a.example');
      await Promise.resolve();
      context.manager.open('b.example');
      await Promise.resolve();
      for (const view of context.surface.views) view.events.onLoadingStopped();
      now.value = 10_000;
      await context.manager.suspendInactive(1000);
      expect(context.manager.snapshot()[0]?.isSuspended).toBe(true);
      context.manager.close(1);
      context.manager.reopenClosed();
      await Promise.resolve();
      expect(context.surface.views.at(-1)?.restoredFrom).toEqual({
        kind: 'tab-history',
        state: 'https://a.example/',
      });
    });

    it('no limite de abas, não reabre e guarda a aba para depois', async () => {
      const { manager } = await withPages('a.example', 'b.example');
      manager.close(2);
      manager.open('c.example');
      manager.open('d.example');
      manager.open('e.example');
      manager.open('f.example');
      expect(manager.snapshot()).toHaveLength(5);
      manager.reopenClosed();
      expect(manager.snapshot()).toHaveLength(5);
      expect(manager.canReopenClosed).toBe(true);
    });

    it('lembra no máximo as últimas abas fechadas', async () => {
      const { manager } = setup({ maxTabs: 100 });
      manager.open('a.example');
      for (let index = 0; index < MAX_CLOSED_TABS + 5; index++) {
        manager.open(`p${String(index)}.example`);
        await Promise.resolve();
        manager.closeActive();
      }
      let reopened = 0;
      while (manager.canReopenClosed) {
        manager.reopenClosed();
        reopened++;
      }
      expect(reopened).toBe(MAX_CLOSED_TABS);
      // Todas voltam para a posição 1; a última a voltar é a mais antiga lembrada, a sexta.
      expect(manager.snapshot()[1]?.url).toBe('https://p5.example/');
    });
  });

  describe('navegação que vira download (FEAT-016)', () => {
    it('a nova guia volta a ser nova guia, sem erro', async () => {
      const { manager, surface } = setup();
      manager.open();
      const view = () => surface.view(0);
      const loading = manager.navigate('arquivos.example.com/relatorio.pdf');
      await Promise.resolve();
      view().load.mockRejectedValueOnce(new Error('ERR_FAILED'));
      view().url = '';
      manager.downloadStarted(view().contentsId);
      await loading;
      view().events.onLoadFailed('https://arquivos.example.com/relatorio.pdf', 'ERR_FAILED');
      expect(manager.snapshot()[0]).toMatchObject({
        isNewTab: true,
        url: '',
        title: '',
        error: null,
        isLoading: false,
      });
    });

    it('uma página aberta continua com o endereço e o título dela', async () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      await Promise.resolve();
      const view = surface.view(0);
      view.events.onTitleChanged('Exemplo');
      await manager.navigate('example.com/baixar.zip');
      view.url = 'https://example.com/';
      manager.downloadStarted(view.contentsId);
      view.events.onLoadFailed('https://example.com/baixar.zip', 'ERR_ABORTED');
      expect(manager.snapshot()[0]).toMatchObject({
        url: 'https://example.com/',
        title: 'Exemplo',
        error: null,
        isNewTab: false,
      });
    });

    it('a próxima navegação volta a mostrar erros', async () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      await Promise.resolve();
      const view = surface.view(0);
      manager.downloadStarted(view.contentsId);
      await manager.navigate('example.com/outra');
      view.events.onLoadFailed('https://example.com/outra', 'ERR_CONNECTION_REFUSED');
      expect(manager.snapshot()[0]?.error).toMatchObject({ kind: 'connection' });
    });

    it('download de um conteúdo que não é aba é ignorado', () => {
      const { manager, onChange } = setup();
      manager.open();
      onChange.mockClear();
      manager.downloadStarted(9999);
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('alternar e reordenar abas (FEAT-015)', () => {
    function threeTabs() {
      const context = setup();
      context.manager.open();
      context.manager.open();
      context.manager.open();
      context.onChange.mockClear();
      const order = () => context.manager.snapshot().map((tab) => tab.id);
      return { ...context, order };
    }

    it('Ctrl+Tab e Ctrl+Shift+Tab ativam a aba ao lado, dando a volta nas pontas', () => {
      const { manager } = threeTabs();
      expect(manager.activeId).toBe(3);
      manager.activateNext(1);
      expect(manager.activeId).toBe(1);
      manager.activateNext(-1);
      expect(manager.activeId).toBe(3);
      manager.activateNext(-1);
      expect(manager.activeId).toBe(2);
    });

    it('com uma aba só, alternar não faz nada', () => {
      const { manager, onChange } = setup();
      manager.open();
      onChange.mockClear();
      manager.activateNext(1);
      expect(manager.activeId).toBe(1);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('arrastar põe a aba na posição pedida e mantém a aba ativa', () => {
      const { manager, order, onChange } = threeTabs();
      manager.move(3, 0);
      expect(order()).toEqual([3, 1, 2]);
      expect(manager.activeId).toBe(3);
      expect(onChange).toHaveBeenCalledOnce();
      manager.move(3, 2);
      expect(order()).toEqual([1, 2, 3]);
    });

    it('posição fora da lista vai para a ponta; aba inexistente ou mesma posição não muda nada', () => {
      const { manager, order, onChange } = threeTabs();
      manager.move(1, 99);
      expect(order()).toEqual([2, 3, 1]);
      onChange.mockClear();
      manager.move(1, 2);
      manager.move(42, 0);
      expect(order()).toEqual([2, 3, 1]);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('Ctrl+Shift+PageUp/PageDown move a aba ativa uma casa, sem dar a volta', () => {
      const { manager, order } = threeTabs();
      manager.moveActive(1);
      expect(order()).toEqual([1, 2, 3]);
      manager.moveActive(-1);
      expect(order()).toEqual([1, 3, 2]);
      manager.moveActive(-1);
      manager.moveActive(-1);
      expect(order()).toEqual([3, 1, 2]);
    });
  });

  it('publica a câmera e o microfone que a página da aba usa (RF-PRM-04)', async () => {
    const capturing = new Map<number, readonly MediaCaptureKind[]>();
    const { manager, surface } = setup({
      mediaCaptureOf: (contentsId) => capturing.get(contentsId) ?? [],
    });
    manager.open();
    expect(manager.snapshot()[0]?.mediaCapture).toEqual([]);
    await manager.navigate('meet.example.com');
    capturing.set(surface.view(0).contentsId, ['camera', 'microphone']);
    manager.open();
    expect(manager.snapshot().map((tab) => tab.mediaCapture)).toEqual([
      ['camera', 'microphone'],
      [],
    ]);
  });

  it('espera o bloqueador antes de carregar a página', async () => {
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const { manager, surface } = setup({ beforeNavigate: () => gate });
    manager.open();
    const navigation = manager.navigate('example.com');
    await Promise.resolve();
    expect(surface.view(0).load).not.toHaveBeenCalled();
    release();
    await navigation;
    expect(surface.view(0).load).toHaveBeenCalledOnce();
  });

  it('rejeita endereço inválido sem criar aba', () => {
    const { manager } = setup();
    expect(() => {
      manager.open('javascript:alert(1)');
    }).toThrow(GloveFailure);
    expect(manager.snapshot()).toHaveLength(0);
  });

  it('respeita o limite de abas com erro tipado', () => {
    const { manager } = setup({ maxTabs: 2 });
    manager.open();
    manager.open();
    expect(() => {
      manager.open();
    }).toThrow(expect.objectContaining({ code: 'TAB_LIMIT_REACHED' }) as Error);
  });

  it('ao fechar a aba ativa, ativa a vizinha e destrói a view', () => {
    const { manager, surface } = setup();
    manager.open('a.com');
    manager.open('b.com');
    manager.open('c.com');
    manager.activate(2);
    manager.close(2);
    expect(surface.view(1).destroyed).toBe(true);
    expect(manager.activeId).toBe(3);
    expect(manager.snapshot().map((tab) => tab.id)).toEqual([1, 3]);
  });

  it('ao fechar a última aba, abre uma nova guia', () => {
    const { manager } = setup();
    manager.open();
    manager.close(1);
    expect(manager.snapshot()).toEqual([expect.objectContaining({ id: 2, isNewTab: true })]);
    expect(manager.activeId).toBe(2);
  });

  it('troca a view visível ao ativar outra aba', async () => {
    const { manager, surface } = setup();
    manager.open('a.com');
    manager.open('b.com');
    await Promise.resolve();
    manager.activate(1);
    expect(surface.visible.has(surface.view(0))).toBe(true);
    expect(surface.visible.has(surface.view(1))).toBe(false);
  });

  it('atualiza título, carregamento e erro a partir dos eventos da view', () => {
    const { manager, surface } = setup();
    manager.open('example.com');
    const { events } = surface.view(0);
    events.onLoadingStarted();
    events.onTitleChanged('  Exemplo  ');
    events.onLoadFailed('https://x.test/', 'ERR_NAME_NOT_RESOLVED');
    expect(manager.snapshot()[0]).toMatchObject({
      title: 'Exemplo',
      isLoading: false,
      error: { url: 'https://x.test/', description: 'ERR_NAME_NOT_RESOLVED' },
    });
  });

  it('só adota a URL da view quando ela é HTTP ou HTTPS', () => {
    const { manager, surface } = setup();
    manager.open('example.com');
    const view = surface.view(0);
    view.url = 'chrome-error://chromewebdata/';
    view.events.onNavigated();
    expect(manager.snapshot()[0]).toMatchObject({ url: 'https://example.com/' });
    view.url = 'https://example.org/';
    view.events.onLoadingStopped();
    expect(manager.snapshot()[0]).toMatchObject({ url: 'https://example.org/', isNewTab: false });
  });

  it('publica o site da página e nenhum site na nova guia ou na página de erro (FEAT-002)', () => {
    const { manager, surface } = setup();
    manager.open();
    expect(manager.activeSite()).toBeNull();
    manager.open('news.example.co.uk');
    expect(manager.activeSite()).toBe('example.co.uk');
    expect(manager.snapshot()[1]).toMatchObject({ site: 'example.co.uk' });
    surface.view(0).events.onLoadFailed('https://news.example.co.uk/', 'ERR_FAILED');
    expect(manager.activeSite()).toBeNull();
  });

  describe('pop-ups (FEAT-009)', () => {
    const popup: PopupContents = { kind: 'popup-contents', state: 'conteúdo do pop-up' };

    it('com gesto, abre o pop-up numa aba nova ativa, com o conteúdo já criado', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      const accept = surface.view(0).events.onPopupRequested('https://login.example/');
      expect(accept).not.toBeNull();
      const view = accept?.(popup);
      expect(view).toBe(surface.view(1));
      expect(surface.view(1).popup).toBe(popup);
      expect(surface.view(1).load).not.toHaveBeenCalled();
      expect(manager.snapshot()[1]).toMatchObject({
        url: 'https://login.example/',
        isNewTab: false,
        isLoading: true,
      });
      expect(manager.activeId).toBe(manager.snapshot()[1]?.id);
      expect(surface.visible.has(surface.view(1))).toBe(true);
    });

    it('recusa o pop-up e registra quando passa do limite de abas', () => {
      const { manager, surface, logger } = setup({ maxTabs: 1 });
      manager.open('example.com');
      expect(surface.view(0).events.onPopupRequested('https://popup.example/')).toBeNull();
      expect(manager.snapshot()).toHaveLength(1);
      expect(logger.warn).toHaveBeenCalledOnce();
    });

    it('sem gesto, lembra o pop-up bloqueado na aba, sem abrir aba', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      surface.view(0).events.onPopupBlocked('https://ads.example/');
      surface.view(0).events.onPopupBlocked('https://ads.example/2');
      expect(manager.snapshot()).toHaveLength(1);
      expect(manager.snapshot()[0]?.blockedPopups).toEqual([
        'https://ads.example/',
        'https://ads.example/2',
      ]);
    });

    it('a lista zera numa página nova, mas não em navegação dentro da página', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      const events = surface.view(0).events;
      events.onPopupBlocked('https://ads.example/');
      events.onDocumentNavigationStarted({ isSameDocument: true });
      expect(manager.snapshot()[0]?.blockedPopups).toHaveLength(1);
      events.onDocumentNavigationStarted({ isSameDocument: false });
      expect(manager.snapshot()[0]?.blockedPopups).toEqual([]);
    });

    it('abre depois o pop-up bloqueado pedido pelo usuário e o tira da lista', async () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      surface.view(0).events.onPopupBlocked('https://a.example/');
      surface.view(0).events.onPopupBlocked('https://b.example/');
      manager.openBlockedPopup(1);
      await Promise.resolve();
      expect(manager.snapshot()).toHaveLength(2);
      expect(manager.snapshot()[0]?.blockedPopups).toEqual(['https://a.example/']);
      expect(surface.view(1).load).toHaveBeenCalledWith('https://b.example/');
    });

    it('posição inexistente não abre nada', () => {
      const { manager } = setup();
      manager.open('example.com');
      manager.openBlockedPopup(0);
      expect(manager.snapshot()).toHaveLength(1);
    });

    it('no limite de abas, falha e mantém o pop-up na lista', () => {
      const { manager, surface } = setup({ maxTabs: 1 });
      manager.open('example.com');
      surface.view(0).events.onPopupBlocked('https://a.example/');
      expect(() => {
        manager.openBlockedPopup(0);
      }).toThrow(GloveFailure);
      expect(manager.snapshot()[0]?.blockedPopups).toEqual(['https://a.example/']);
    });

    it('fecha a aba quando a própria página se fecha (fim do login OAuth)', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      surface.view(0).events.onPopupRequested('https://login.example/')?.(popup);
      const popupView = surface.view(1);
      popupView.destroyed = true;
      popupView.events.onClosedByPage();
      expect(manager.snapshot()).toHaveLength(1);
      expect(surface.visible.has(popupView)).toBe(false);
      expect(surface.visible.has(surface.view(0))).toBe(true);
    });
  });

  it('registra o erro de carregamento quando a view rejeita', async () => {
    const { manager, surface } = setup();
    manager.open('example.com');
    await Promise.resolve();
    surface
      .view(0)
      .load.mockRejectedValueOnce(
        new Error("ERR_CONNECTION_REFUSED (-102) loading 'http://localhost:1/'"),
      );
    await manager.navigate('localhost:1');
    expect(manager.snapshot()[0]?.error).toEqual({
      url: 'http://localhost:1/',
      description: 'ERR_CONNECTION_REFUSED',
      kind: 'connection',
    });
  });

  it('não recarrega a nova guia, mas recarrega páginas', async () => {
    const { manager, surface } = setup();
    manager.open();
    manager.reload();
    expect(surface.views).toHaveLength(0);
    await manager.navigate('example.com');
    manager.reload();
    expect(surface.view(0).reload).toHaveBeenCalledOnce();
  });

  it('volta e avança somente quando o histórico permite', () => {
    const { manager, surface } = setup();
    manager.open('example.com');
    const view = surface.view(0);
    manager.goBack();
    expect(view.goBack).not.toHaveBeenCalled();
    view.history = { back: true, forward: true };
    manager.goBack();
    manager.goForward();
    expect(view.goBack).toHaveBeenCalledOnce();
    expect(view.goForward).toHaveBeenCalledOnce();
  });

  it('destroyAll encerra todas as views', () => {
    const { manager, surface } = setup();
    manager.open('a.com');
    manager.open('b.com');
    manager.destroyAll();
    expect(surface.views.every((view) => view.destroyed)).toBe(true);
    expect(manager.snapshot()).toEqual([]);
  });

  describe('visibilidade da view (BUG-001)', () => {
    it('tira a view da janela quando o carregamento falha e a recoloca ao tentar de novo', async () => {
      const { manager, surface } = setup();
      manager.open();
      await manager.navigate('example.com');
      const view = surface.view(0);
      expect(surface.visible.has(view)).toBe(true);

      view.events.onLoadFailed('https://example.com/', 'ERR_NAME_NOT_RESOLVED');
      expect(surface.visible.has(view)).toBe(false);

      view.events.onLoadingStarted();
      expect(surface.visible.has(view)).toBe(true);
    });

    it('abrir sobreposição devolve a foto e tira a view; fechar recoloca', async () => {
      const { manager, surface } = setup();
      manager.open();
      await manager.navigate('example.com');
      const view = surface.view(0);

      await expect(manager.setOverlay(true)).resolves.toBe('foto:https://example.com/');
      expect(surface.visible.size).toBe(0);

      await expect(manager.setOverlay(false)).resolves.toBeNull();
      expect(surface.visible.has(view)).toBe(true);
    });

    it('sobreposição na nova guia não tira foto', async () => {
      const { manager } = setup();
      manager.open();
      await expect(manager.setOverlay(true)).resolves.toBeNull();
    });

    it('trocar de aba com sobreposição aberta mantém a página fora da janela', async () => {
      const { manager, surface } = setup();
      manager.open('a.com');
      manager.open('b.com');
      await Promise.resolve();
      await manager.setOverlay(true);
      manager.activate(1);
      expect(surface.visible.size).toBe(0);
      await manager.setOverlay(false);
      expect([...surface.visible]).toEqual([surface.view(0)]);
    });

    it('nunca deixa mais de uma view na janela', async () => {
      const { manager, surface } = setup();
      manager.open('a.com');
      manager.open('b.com');
      manager.open('c.com');
      await Promise.resolve();
      manager.activate(1);
      manager.activate(3);
      manager.close(3);
      expect(surface.visible.size).toBe(1);
      expect(surface.visible.has(surface.view(1))).toBe(true);
    });
  });

  describe('contador de bloqueios (FEAT-001)', () => {
    it('conta na aba dona do conteúdo e começa em zero', async () => {
      const { manager, surface } = setup();
      manager.open();
      expect(manager.snapshot()[0]?.blocked).toEqual({ ads: 0, trackers: 0 });
      await manager.navigate('example.com');
      const { contentsId } = surface.view(0);
      expect(manager.recordBlocked(contentsId, 'ads')).toBe(true);
      manager.recordBlocked(contentsId, 'trackers');
      expect(manager.snapshot()[0]?.blocked).toEqual({ ads: 1, trackers: 1 });
    });

    it('devolve false quando nenhuma aba é dona do conteúdo', () => {
      const { manager } = setup();
      manager.open();
      expect(manager.recordBlocked(-1, 'ads')).toBe(false);
    });

    it('CA-02: navegação para outra página zera; CA-03: âncora mantém', async () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      await Promise.resolve();
      const view = surface.view(0);
      manager.recordBlocked(view.contentsId, 'ads');
      view.events.onDocumentNavigationStarted({ isSameDocument: true });
      expect(manager.snapshot()[0]?.blocked.ads).toBe(1);
      view.events.onDocumentNavigationStarted({ isSameDocument: false });
      expect(manager.snapshot()[0]?.blocked.ads).toBe(0);
    });

    it('CA-04: cada aba tem o próprio contador', async () => {
      const { manager, surface } = setup();
      manager.open('a.com');
      manager.open('b.com');
      await Promise.resolve();
      for (let i = 0; i < 5; i++) manager.recordBlocked(surface.view(0).contentsId, 'ads');
      manager.recordBlocked(surface.view(1).contentsId, 'trackers');
      manager.recordBlocked(surface.view(1).contentsId, 'trackers');
      const [first, second] = manager.snapshot();
      expect(first?.blocked).toEqual({ ads: 5, trackers: 0 });
      expect(second?.blocked).toEqual({ ads: 0, trackers: 2 });
    });
  });

  describe('suspensão de abas inativas (FEAT-007)', () => {
    const LIMIT = 1_000;

    /** Duas abas com página; a primeira fica em segundo plano desde `t = 0`. */
    async function twoTabs(options: SetupOptions = {}) {
      let time = 0;
      const context = setup({ now: () => time, ...options });
      context.manager.open('https://a.test/');
      await Promise.resolve();
      context.manager.open('https://b.test/');
      await Promise.resolve();
      for (const view of context.surface.views) view.events.onLoadingStopped();
      const advance = (ms: number) => (time += ms);
      return { ...context, advance, background: context.surface.view(0) };
    }

    it('CA-01: suspende a aba em segundo plano depois do limite e libera a view', async () => {
      const { manager, advance, background } = await twoTabs();
      advance(LIMIT - 1);
      await manager.suspendInactive(LIMIT);
      expect(manager.snapshot()[0]?.isSuspended).toBe(false);

      advance(1);
      await manager.suspendInactive(LIMIT);
      expect(background.isDestroyed()).toBe(true);
      expect(manager.snapshot()[0]).toMatchObject({
        isSuspended: true,
        url: 'https://a.test/',
        site: 'a.test',
      });
      expect(manager.snapshot()[1]?.isSuspended).toBe(false);
    });

    it('CA-02: ativar a aba suspensa recria a view com o histórico guardado', async () => {
      const { manager, surface, advance } = await twoTabs();
      advance(LIMIT);
      await manager.suspendInactive(LIMIT);
      const firstId = manager.snapshot()[0]?.id ?? 0;

      manager.activate(firstId);
      await Promise.resolve();
      const restored = surface.view(2);
      expect(restored.restoredFrom).toEqual({ kind: 'tab-history', state: 'https://a.test/' });
      expect(surface.visible.has(restored)).toBe(true);
      expect(manager.snapshot()[0]?.isSuspended).toBe(false);
    });

    it('CA-03: não suspende a aba que toca áudio ou usa câmera/microfone', async () => {
      const inCall = vi.fn(() => true);
      const { manager, advance, background } = await twoTabs({ usesCameraOrMicrophone: inCall });
      advance(LIMIT);
      await manager.suspendInactive(LIMIT);
      expect(inCall).toHaveBeenCalledWith(background.contentsId, 'https://a.test/');
      expect(background.isDestroyed()).toBe(false);

      inCall.mockReturnValue(false);
      background.audible = true;
      await manager.suspendInactive(LIMIT);
      expect(background.isDestroyed()).toBe(false);
    });

    it('CA-04: se a página recusa sair, ela continua aberta e não é tentada de novo', async () => {
      const { manager, advance, background } = await twoTabs();
      background.refusesToLeave = true;
      const discard = vi.spyOn(background, 'discard');
      advance(LIMIT);
      await manager.suspendInactive(LIMIT);
      await manager.suspendInactive(LIMIT);
      expect(discard).toHaveBeenCalledOnce();
      expect(manager.snapshot()[0]?.isSuspended).toBe(false);

      // Outra página na mesma aba pode ser suspensa.
      background.refusesToLeave = false;
      background.events.onDocumentNavigationStarted({ isSameDocument: false });
      await manager.suspendInactive(LIMIT);
      expect(manager.snapshot()[0]?.isSuspended).toBe(true);
    });

    it('conta o tempo a partir de quando a aba deixou de ser a ativa', async () => {
      const { manager, advance } = await twoTabs();
      const [first, second] = manager.snapshot();
      advance(LIMIT * 5);
      manager.activate(first?.id ?? 0);
      advance(LIMIT - 1);
      await manager.suspendInactive(LIMIT);
      expect(manager.snapshot().find(({ id }) => id === second?.id)?.isSuspended).toBe(false);
    });

    it('nunca suspende a aba ativa nem a nova guia', async () => {
      const { manager, advance } = await twoTabs();
      manager.open();
      advance(LIMIT * 10);
      await manager.suspendInactive(LIMIT);
      const [, second, newTab] = manager.snapshot();
      expect(second?.isSuspended).toBe(true);
      expect(newTab?.isSuspended).toBe(false);
    });

    it('FEAT-041: informa o próximo prazo e nenhum quando não há o que suspender', async () => {
      const { manager, advance } = await twoTabs();
      advance(100);
      expect(manager.nextSuspensionAt(LIMIT)).toBe(LIMIT);
      expect(manager.nextSuspensionAt(null)).toBeNull();
      advance(LIMIT);
      await manager.suspendInactive(LIMIT);
      expect(manager.nextSuspensionAt(LIMIT)).toBeNull();
    });

    it('navegar numa aba suspensa cria uma view nova', async () => {
      const { manager, surface, advance } = await twoTabs();
      advance(LIMIT);
      await manager.suspendInactive(LIMIT);
      manager.activate(manager.snapshot()[0]?.id ?? 0);
      await manager.navigate('https://c.test/');
      expect(surface.view(2).url).toBe('https://c.test/');
      expect(manager.snapshot()[0]?.isSuspended).toBe(false);
    });
  });

  describe('HTTPS por padrão (FEAT-011)', () => {
    it('tenta HTTPS no lugar do HTTP digitado', async () => {
      const { manager, surface } = setup();
      manager.open('http://example.com/a');
      await Promise.resolve();
      expect(surface.view(0).load).toHaveBeenCalledWith('https://example.com/a');
      expect(manager.snapshot()[0]?.url).toBe('https://example.com/a');
    });

    it('endereço local continua em HTTP', async () => {
      const { manager, surface } = setup();
      manager.open('http://localhost:3000/');
      await Promise.resolve();
      expect(surface.view(0).load).toHaveBeenCalledWith('http://localhost:3000/');
    });

    it('se o HTTPS falhar, o erro oferece o HTTP pedido', async () => {
      const { manager, surface } = setup();
      manager.open('http://example.com/a');
      await Promise.resolve();
      surface.view(0).events.onLoadFailed('https://example.com/a', 'ERR_SSL_PROTOCOL_ERROR');
      expect(manager.snapshot()[0]?.error).toEqual({
        url: 'https://example.com/a',
        description: 'ERR_SSL_PROTOCOL_ERROR',
        kind: 'tls',
        insecureUrl: 'http://example.com/a',
      });
    });

    it('erro de outra página não oferece HTTP', async () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      await Promise.resolve();
      surface.view(0).events.onLoadFailed('https://example.com/', 'ERR_CONNECTION_REFUSED');
      expect(manager.snapshot()[0]?.error).not.toHaveProperty('insecureUrl');
    });

    it('confirmar abre em HTTP e o host não é mais trocado', async () => {
      const { manager, surface } = setup();
      manager.open('http://example.com/a');
      await Promise.resolve();
      surface.view(0).events.onLoadFailed('https://example.com/a', 'ERR_SSL_PROTOCOL_ERROR');
      manager.continueInsecure();
      await Promise.resolve();
      expect(surface.view(0).load).toHaveBeenLastCalledWith('http://example.com/a');
      expect(manager.snapshot()[0]?.error).toBeNull();

      await manager.navigate('http://example.com/b');
      expect(surface.view(0).load).toHaveBeenLastCalledWith('http://example.com/b');
      await manager.navigate('http://other.example.com/');
      expect(surface.view(0).load).toHaveBeenLastCalledWith('https://other.example.com/');
    });

    it('sem o aviso na tela, confirmar não faz nada', async () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      await Promise.resolve();
      manager.continueInsecure();
      expect(surface.view(0).load).toHaveBeenCalledOnce();
    });

    it('link ou redirecionamento para HTTP é assumido e vai para HTTPS', async () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      await Promise.resolve();
      const events = surface.view(0).events;
      expect(events.onNavigationRequested('http://news.example.com/x')).toBe(true);
      await Promise.resolve();
      expect(surface.view(0).load).toHaveBeenLastCalledWith('https://news.example.com/x');
      expect(events.onNavigationRequested('https://news.example.com/x')).toBe(false);
      expect(events.onNavigationRequested('http://192.168.0.1/')).toBe(false);
    });

    it('usa a lista de hosts aceitos recebida', async () => {
      const allowed = new Set(['legacy.example.com']);
      const surface = new FakeSurface();
      const manager = new TabManager({
        surface,
        logger: { warn: vi.fn(), error: vi.fn() },
        maxTabs: 5,
        beforeNavigate: () => Promise.resolve(),
        onChange: vi.fn(),
        httpExceptions: {
          allow: (host) => allowed.add(host),
          isAllowed: (host) => allowed.has(host),
        },
      });
      manager.open('http://legacy.example.com/');
      await Promise.resolve();
      expect(surface.view(0).load).toHaveBeenCalledWith('http://legacy.example.com/');
    });
  });

  describe('busca na página (FEAT-010)', () => {
    it('texto novo começa uma busca; o mesmo texto vai ao próximo ou ao anterior', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      manager.findInPage('glove', true);
      manager.findInPage('glove', true);
      manager.findInPage('glove', false);
      expect(surface.view(0).find.mock.calls).toEqual([
        ['glove', { forward: true, newSession: true }],
        ['glove', { forward: true, newSession: false }],
        ['glove', { forward: false, newSession: false }],
      ]);
    });

    it('publica o resultado que a página informa', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      manager.findInPage('glove', true);
      surface.view(0).events.onFindResult({ activeMatch: 2, matches: 5 });
      expect(manager.snapshot()[0]?.find).toEqual({ activeMatch: 2, matches: 5 });
    });

    it('texto novo apaga o resultado anterior até chegar o novo', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      manager.findInPage('glove', true);
      surface.view(0).events.onFindResult({ activeMatch: 1, matches: 5 });
      manager.findInPage('gloves', true);
      expect(manager.snapshot()[0]?.find).toBeNull();
    });

    it('ignora resultado que chega depois de a busca acabar', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      manager.findInPage('glove', true);
      manager.stopFindInPage();
      surface.view(0).events.onFindResult({ activeMatch: 1, matches: 5 });
      expect(manager.snapshot()[0]?.find).toBeNull();
      expect(surface.view(0).stopFind).toHaveBeenCalledOnce();
    });

    it('texto vazio encerra a busca', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      manager.findInPage('glove', true);
      manager.findInPage('', true);
      expect(surface.view(0).stopFind).toHaveBeenCalledOnce();
      expect(surface.view(0).find).toHaveBeenCalledOnce();
    });

    it('não busca na nova guia nem na página de erro', () => {
      const { manager, surface } = setup();
      manager.open();
      manager.findInPage('glove', true);
      manager.navigate('example.com').catch(() => undefined);
      surface.view(0).events.onLoadFailed('https://example.com/', 'ERR_FAILED');
      manager.findInPage('glove', true);
      expect(surface.view(0).find).not.toHaveBeenCalled();
    });

    it('trocar de aba ou de página encerra a busca', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      manager.findInPage('glove', true);
      surface.view(0).events.onDocumentNavigationStarted({ isSameDocument: false });
      surface.view(0).events.onFindResult({ activeMatch: 1, matches: 1 });
      expect(manager.snapshot()[0]?.find).toBeNull();

      manager.findInPage('glove', true);
      const firstId = manager.activeId;
      manager.open('other.example');
      expect(surface.view(0).stopFind).toHaveBeenCalledOnce();
      if (firstId !== null) manager.activate(firstId);
      manager.findInPage('glove', true);
      expect(surface.view(0).find).toHaveBeenLastCalledWith('glove', {
        forward: true,
        newSession: true,
      });
    });
  });

  describe('protocolos externos (FEAT-012)', () => {
    function withOpener() {
      const openExternal = vi.fn();
      const surface = new FakeSurface();
      const manager = new TabManager({
        surface,
        logger: { warn: vi.fn(), error: vi.fn() },
        maxTabs: 5,
        beforeNavigate: () => Promise.resolve(),
        onChange: vi.fn(),
        openExternal,
      });
      manager.open('news.example.com');
      return { manager, surface, openExternal };
    }

    it('mostra o pedido com o site e só abre depois de confirmado', () => {
      const { manager, surface, openExternal } = withOpener();
      surface.view(0).events.onExternalProtocol('mailto:a@example.com');
      const prompt = manager.activeExternalPrompt();
      expect(prompt).toMatchObject({
        site: 'example.com',
        scheme: 'mailto',
        url: 'mailto:a@example.com',
      });
      expect(openExternal).not.toHaveBeenCalled();
      manager.answerExternalProtocol(prompt?.id ?? 0, true);
      expect(openExternal).toHaveBeenCalledWith('mailto:a@example.com');
      expect(manager.activeExternalPrompt()).toBeNull();
    });

    it('cancelar não abre nada', () => {
      const { manager, surface, openExternal } = withOpener();
      surface.view(0).events.onExternalProtocol('tel:123');
      manager.answerExternalProtocol(manager.activeExternalPrompt()?.id ?? 0, false);
      expect(openExternal).not.toHaveBeenCalled();
      expect(manager.activeExternalPrompt()).toBeNull();
    });

    it('resposta a um pedido antigo é ignorada', () => {
      const { manager, surface, openExternal } = withOpener();
      surface.view(0).events.onExternalProtocol('tel:1');
      const old = manager.activeExternalPrompt()?.id ?? 0;
      surface.view(0).events.onExternalProtocol('tel:2');
      manager.answerExternalProtocol(old, true);
      expect(openExternal).not.toHaveBeenCalled();
      expect(manager.activeExternalPrompt()?.url).toBe('tel:2');
    });

    it('esquema fora da lista é ignorado', () => {
      const { manager, surface } = withOpener();
      surface.view(0).events.onExternalProtocol('ms-msdt:/id x');
      expect(manager.activeExternalPrompt()).toBeNull();
    });

    it('o pedido some quando a página troca e é da aba que pediu', () => {
      const { manager, surface } = withOpener();
      surface.view(0).events.onExternalProtocol('tel:1');
      manager.open();
      expect(manager.activeExternalPrompt()).toBeNull();
      const first = manager.snapshot()[0]?.id ?? 0;
      manager.activate(first);
      expect(manager.activeExternalPrompt()?.url).toBe('tel:1');
      surface.view(0).events.onDocumentNavigationStarted({ isSameDocument: false });
      expect(manager.activeExternalPrompt()).toBeNull();
    });
  });

  describe('histórico (FEAT-019)', () => {
    const setupWithHistory = () => {
      const history = { recordVisit: vi.fn(), updateTitle: vi.fn() };
      return { history, ...setup({ history, now: () => 1000 }) };
    };

    it('registra cada página visitada e o título que ela publica', () => {
      const { manager, surface, history } = setupWithHistory();
      manager.open('example.com');
      const view = surface.view(0);
      view.url = 'https://example.com/';
      view.events.onNavigated();
      view.events.onTitleChanged('  Exemplo  ');

      expect(history.recordVisit).toHaveBeenCalledExactlyOnceWith('https://example.com/', 1000);
      expect(history.updateTitle).toHaveBeenCalledExactlyOnceWith(
        'https://example.com/',
        'Exemplo',
      );
    });

    it('não grava a nova guia, páginas de erro, títulos vazios nem endereços fora da web', () => {
      const { manager, surface, history } = setupWithHistory();
      manager.open('example.com');
      const view = surface.view(0);
      view.events.onTitleChanged('   ');
      view.url = 'chrome-error://chromewebdata/';
      view.events.onNavigated();
      view.url = 'https://example.com/';
      view.events.onLoadFailed('https://example.com/', 'ERR_CONNECTION_REFUSED');
      view.events.onNavigated();
      view.events.onTitleChanged('Erro');

      expect(history.recordVisit).not.toHaveBeenCalled();
      expect(history.updateTitle).not.toHaveBeenCalled();
    });

    it('nunca grava usuário e senha do endereço', () => {
      const { manager, surface, history } = setupWithHistory();
      manager.open('example.com');
      const view = surface.view(0);
      view.url = 'https://eu:segredo@example.com/x';
      view.events.onNavigated();

      expect(history.recordVisit).toHaveBeenCalledExactlyOnceWith('https://example.com/x', 1000);
    });

    it('sem histórico (janela privada), navegar não grava nada', () => {
      const { manager, surface } = setup();
      manager.open('example.com');
      expect(() => {
        surface.view(0).events.onNavigated();
        surface.view(0).events.onTitleChanged('Exemplo');
      }).not.toThrow();
    });
  });

  describe('favoritos (FEAT-020)', () => {
    it('marca a aba cuja página é favorita, nunca a nova guia ou a página de erro', () => {
      const { manager, surface } = setup({ isBookmarked: (url) => url === 'https://example.com/' });
      manager.open();
      expect(manager.snapshot()[0]?.isBookmarked).toBe(false);
      expect(manager.activePage()).toBeNull();

      manager.open('example.com');
      expect(manager.snapshot()[1]?.isBookmarked).toBe(true);
      surface.view(0).events.onTitleChanged('Exemplo');
      expect(manager.activePage()).toEqual({ url: 'https://example.com/', title: 'Exemplo' });

      surface.view(0).events.onLoadFailed('https://example.com/', 'ERR_FAILED');
      expect(manager.snapshot()[1]?.isBookmarked).toBe(false);
      expect(manager.activePage()).toBeNull();
    });
  });

  describe('zoom por site (FEAT-022)', () => {
    function withZoom(saved: Record<string, number> = {}) {
      const zooms = new Map(Object.entries(saved));
      const siteZoom = {
        get: (site: string) => zooms.get(site),
        set: vi.fn((site: string, factor: number) => {
          zooms.set(site, factor);
        }),
      };
      return { zooms, siteZoom, ...setup({ siteZoom }) };
    }

    it('aumenta, diminui e volta a 100%, lembrando por site', () => {
      const { manager, surface, siteZoom } = withZoom();
      manager.open('news.example.com');
      manager.zoomActive(1);
      manager.zoomActive(1);
      expect(surface.view(0).setZoomFactor).toHaveBeenLastCalledWith(1.25);
      expect(manager.snapshot()[0]?.zoom).toBe(1.25);
      expect(siteZoom.set).toHaveBeenLastCalledWith('example.com', 1.25);
      manager.zoomActive(-1);
      expect(manager.snapshot()[0]?.zoom).toBe(1.1);
      manager.zoomActive(0);
      expect(siteZoom.set).toHaveBeenLastCalledWith('example.com', 1);
      expect(manager.snapshot()[0]?.zoom).toBe(1);
    });

    it('vale para as outras abas do mesmo site, não para as de outro', () => {
      const { manager, surface } = withZoom();
      manager.open('a.example.com');
      manager.open('outro.org');
      manager.open('b.example.com');
      manager.zoomActive(1);
      expect(surface.view(0).setZoomFactor).toHaveBeenCalledWith(1.1);
      expect(surface.view(1).setZoomFactor).not.toHaveBeenCalled();
      expect(manager.snapshot().map(({ zoom }) => zoom)).toEqual([1.1, 1, 1.1]);
    });

    it('ao navegar, usa o zoom lembrado do site; sem lembrança, 100%', async () => {
      const { manager, surface } = withZoom({ 'example.com': 1.5 });
      manager.open('example.com');
      const view = surface.view(0);
      view.url = 'https://example.com/';
      view.events.onNavigated();
      expect(view.setZoomFactor).toHaveBeenLastCalledWith(1.5);
      await manager.navigate('outro.org');
      view.url = 'https://outro.org/';
      view.events.onNavigated();
      expect(view.setZoomFactor).toHaveBeenLastCalledWith(1);
      expect(manager.snapshot()[0]?.zoom).toBe(1);
    });

    it('a nova guia não tem zoom', () => {
      const { manager, siteZoom } = withZoom();
      manager.open();
      manager.zoomActive(1);
      expect(siteZoom.set).not.toHaveBeenCalled();
    });
  });

  describe('gerenciador de tarefas (FEAT-031)', () => {
    async function twoPages() {
      const context = setup();
      context.manager.open('https://a.test/');
      await Promise.resolve();
      context.manager.open('https://b.test/');
      await Promise.resolve();
      context.manager.open();
      return context;
    }

    it('lista as abas com o estado e o conteúdo de cada uma', async () => {
      const { manager, surface } = await twoPages();
      expect(manager.taskTabs()).toEqual([
        expect.objectContaining({
          id: 1,
          state: 'running',
          isActive: false,
          contentsId: surface.view(0).contentsId,
        }),
        expect.objectContaining({
          id: 2,
          state: 'running',
          contentsId: surface.view(1).contentsId,
        }),
        { id: 3, title: '', url: '', isActive: true, state: 'new', contentsId: null },
      ]);
    });

    it('suspende uma aba de fundo a pedido e ela aparece sem processo', async () => {
      const { manager, surface } = await twoPages();
      await expect(manager.suspendTab(1)).resolves.toBe(true);
      expect(surface.view(0).isDestroyed()).toBe(true);
      expect(manager.taskTabs()[0]).toMatchObject({ state: 'suspended', contentsId: null });
    });

    it('não suspende a aba ativa, a nova guia nem a página que recusa sair', async () => {
      const { manager, surface } = await twoPages();
      await expect(manager.suspendTab(3)).resolves.toBe(false);
      manager.activate(2);
      await expect(manager.suspendTab(2)).resolves.toBe(false);
      surface.view(0).refusesToLeave = true;
      await expect(manager.suspendTab(1)).resolves.toBe(false);
      expect(manager.taskTabs()[0]?.state).toBe('running');
    });
  });
});
