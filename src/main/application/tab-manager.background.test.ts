import { describe, expect, it, vi } from 'vitest';
import { GloveFailure } from '../domain/glove-failure';
import type { PopupContents } from './ports';
import { setup } from './tab-manager.fixtures';

describe('TabManager: abas em segundo plano (FEAT-085)', () => {
  const popup: PopupContents = { kind: 'popup-contents', state: 'conteúdo' };

  it('o link aberto pelo menu entra logo depois da aba ativa, sem trocar de aba', () => {
    const { manager } = setup();
    manager.open('a.example');
    manager.open('b.example');
    const [first] = manager.snapshot();
    if (!first) throw new Error('sem aba');
    manager.activate(first.id);

    manager.openInBackground('https://c.example/');

    const tabs = manager.snapshot();
    expect(tabs.map(({ url }) => url)).toEqual([
      'https://a.example/',
      'https://c.example/',
      'https://b.example/',
    ]);
    expect(manager.activeId).toBe(first.id);
    expect(tabs[1]).toMatchObject({ isNewTab: false, isLoading: false, isSuspended: true });
  });

  it('respeita o limite de abas', () => {
    const { manager } = setup({ maxTabs: 1 });
    manager.open('a.example');
    expect(() => {
      manager.openInBackground('https://b.example/');
    }).toThrow(GloveFailure);
    expect(manager.snapshot()).toHaveLength(1);
  });

  it('Ctrl+clique ou clique do meio abre o pop-up sem tirar o usuário da página', () => {
    const { manager, surface } = setup({ loadsBackgroundTabsAtOnce: () => true });
    manager.open('a.example');
    const activeBefore = manager.activeId;
    const accept = surface.view(0).events.onPopupRequested('https://b.example/', true);
    accept?.(popup);
    expect(manager.snapshot()).toHaveLength(2);
    expect(manager.activeId).toBe(activeBefore);
    expect(surface.visible.has(surface.view(1))).toBe(false);
  });
});

describe('TabManager: abas de fundo sob demanda (FEAT-102)', () => {
  function withBackgroundTab(loadsAtOnce = false) {
    const fixture = setup({ loadsBackgroundTabsAtOnce: () => loadsAtOnce });
    fixture.manager.open('a.example');
    fixture.manager.openInBackground('https://b.example/?utm_source=x');
    const waiting = fixture.manager.snapshot()[1];
    if (!waiting) throw new Error('sem aba');
    return { ...fixture, waitingId: waiting.id };
  }

  it('CA-01: a aba aberta em segundo plano não cria página até o usuário ir para ela', () => {
    const { manager, surface } = withBackgroundTab();
    expect(surface.views).toHaveLength(1);
    expect(manager.snapshot()[1]).toMatchObject({
      url: 'https://b.example/?utm_source=x',
      isSuspended: true,
      isLoading: false,
    });
    expect(manager.taskTabs()[1]?.state).toBe('suspended');
  });

  it('a aba esperando mostra o nome do site, ou o título conhecido (FEAT-120)', () => {
    const { manager } = withBackgroundTab();
    manager.openInBackground('https://c.example/', 'Título guardado');
    expect(manager.snapshot().map(({ title }) => title)).toEqual(
      expect.arrayContaining(['b.example', 'Título guardado']),
    );
  });

  it('CA-02: ao ativar, carrega pelas regras de toda navegação (sem rastreio)', async () => {
    const { manager, surface, waitingId } = withBackgroundTab();
    manager.activate(waitingId);
    expect(surface.views).toHaveLength(2);
    await vi.waitFor(() => {
      expect(surface.view(1).load).toHaveBeenCalledWith('https://b.example/');
    });
    expect(manager.snapshot()[1]).toMatchObject({ isSuspended: false });
  });

  it('CA-02: recarregar pelo menu da aba também carrega, uma vez só', async () => {
    const { manager, surface, waitingId } = withBackgroundTab();
    manager.reload(false, waitingId);
    manager.activate(waitingId);
    expect(surface.views).toHaveLength(2);
    await vi.waitFor(() => {
      expect(surface.view(1).load).toHaveBeenCalledTimes(1);
    });
  });

  it('CA-03: Ctrl+clique recusa o pop-up do Chromium e abre a aba que espera', () => {
    const { manager, surface } = setup();
    manager.open('a.example');
    const accept = surface.view(0).events.onPopupRequested('https://c.example/', true);
    expect(accept).toBeNull();
    expect(manager.snapshot()[1]).toMatchObject({ url: 'https://c.example/', isSuspended: true });
    expect(surface.views).toHaveLength(1);
  });

  it('CA-03: o pop-up que abre na frente segue como antes', () => {
    const { manager, surface } = setup();
    manager.open('a.example');
    const accept = surface.view(0).events.onPopupRequested('https://c.example/', false);
    expect(accept).not.toBeNull();
  });

  it('CA-04: no perfil Desempenho, carrega na hora', () => {
    const { manager, surface } = withBackgroundTab(true);
    expect(surface.views).toHaveLength(2);
    expect(manager.snapshot()[1]).toMatchObject({ isSuspended: false, isLoading: true });
  });

  it('CA-05: fechar a aba que espera guarda o endereço para reabrir', () => {
    const { manager, waitingId } = withBackgroundTab();
    manager.close(waitingId);
    manager.reopenClosed();
    expect(manager.snapshot().at(-1)?.url).toBe('https://b.example/');
  });
});
