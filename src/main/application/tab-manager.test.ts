import { describe, expect, it } from 'vitest';
import type { MediaCaptureKind } from '../../contracts/permissions';
import { GloveFailure } from '../domain/glove-failure';
import { setup } from './tab-manager.fixtures';

const NONE = { cover: false, beside: false };
const COVER = { cover: true, beside: false };
const BESIDE = { cover: false, beside: true };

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
    manager.goBy(-1);
    expect(view.goToOffset).not.toHaveBeenCalled();
    view.history = { back: true, forward: true };
    manager.goBy(-1);
    manager.goBy(1);
    expect(view.goToOffset.mock.calls).toEqual([[-1], [1]]);
  });

  it('FEAT-158 CA-03: pula várias páginas de uma vez e devolve a lista da aba ativa', () => {
    const { manager, surface } = setup();
    manager.open('example.com');
    const view = surface.view(0);
    const pages = [1, 2, 3].map((n) => ({
      url: `https://a.test/${String(n)}`,
      title: `P${String(n)}`,
    }));
    view.pages = { pages, index: 2 };
    expect(manager.activeHistory()).toEqual({ pages, index: 2 });
    manager.goBy(0);
    expect(view.goToOffset).not.toHaveBeenCalled();
    view.history = { back: true, forward: false };
    manager.goBy(-2);
    expect(view.goToOffset).toHaveBeenCalledWith(-2);
  });

  it('FEAT-158: sem aba com página, não há lista', () => {
    const { manager } = setup();
    expect(manager.activeHistory()).toBeNull();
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

      await expect(manager.setOverlay(COVER)).resolves.toBe('foto:https://example.com/');
      expect(surface.visible.size).toBe(0);

      await expect(manager.setOverlay(NONE)).resolves.toBeNull();
      expect(surface.visible.has(view)).toBe(true);
    });

    it('painel da barra encolhe a página sem tirá-la da janela nem tirar foto (FEAT-075)', async () => {
      const { manager, surface } = setup();
      manager.open();
      await manager.navigate('example.com');
      const view = surface.view(0);

      await expect(manager.setOverlay(BESIDE)).resolves.toBeNull();
      expect(surface.visible.has(view)).toBe(true);
      expect(surface.sidePanelOpen).toBe(true);

      await manager.setOverlay(NONE);
      expect(surface.sidePanelOpen).toBe(false);
      expect(surface.visible.has(view)).toBe(true);
    });

    it('cobrir com um painel da barra aberto tira a página e mantém a faixa do painel', async () => {
      const { manager, surface } = setup();
      manager.open();
      await manager.navigate('example.com');
      await manager.setOverlay(BESIDE);

      await expect(manager.setOverlay({ cover: true, beside: true })).resolves.toBe(
        'foto:https://example.com/',
      );
      expect(surface.visible.size).toBe(0);
      expect(surface.sidePanelOpen).toBe(true);
    });

    it('foto que falha não deixa a página na frente do painel (BUG-001)', async () => {
      const { manager, surface } = setup();
      manager.open();
      await manager.navigate('example.com');
      surface.capture = () => Promise.reject(new Error('sem quadro'));

      await expect(manager.setOverlay(COVER)).resolves.toBeNull();
      expect(surface.visible.size).toBe(0);
    });

    it('sobreposição na nova guia não tira foto', async () => {
      const { manager } = setup();
      manager.open();
      await expect(manager.setOverlay(COVER)).resolves.toBeNull();
    });

    it('trocar de aba com sobreposição aberta mantém a página fora da janela', async () => {
      const { manager, surface } = setup();
      manager.open('a.com');
      manager.open('b.com');
      await Promise.resolve();
      await manager.setOverlay(COVER);
      manager.activate(1);
      expect(surface.visible.size).toBe(0);
      await manager.setOverlay(NONE);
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
});
