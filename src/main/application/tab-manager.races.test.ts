import { describe, expect, it, vi } from 'vitest';
import type { TabHistory } from './ports';
import { setup } from './tab-manager.fixtures';

/**
 * Corridas entre a suspensão, o carregamento e o usuário (FEAT-007, FEAT-041): a página demora a
 * sair ou a reabrir, e nesse meio tempo a aba é fechada, ativada ou navegada.
 */

/** Uma promessa que o teste resolve ou rejeita quando quiser. */
function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

async function twoTabs() {
  const context = setup({ now: () => 0 });
  context.manager.open('https://a.test/');
  await Promise.resolve();
  context.manager.open('https://b.test/');
  await Promise.resolve();
  for (const view of context.surface.views) view.events.onLoadingStopped();
  const [first, second] = context.manager.snapshot();
  return {
    ...context,
    background: context.surface.view(0),
    firstId: first?.id ?? 0,
    secondId: second?.id ?? 0,
  };
}

const HISTORY_A: TabHistory = { kind: 'tab-history', state: 'https://a.test/' };

describe('TabManager: corridas com a suspensão', () => {
  it('a aba fechada enquanto a página saía não volta como suspensa', async () => {
    const { manager, background, firstId } = await twoTabs();
    const leaving = deferred<TabHistory | null>();
    vi.spyOn(background, 'discard').mockReturnValue(leaving.promise);
    const suspending = manager.suspendTab(firstId);
    manager.close(firstId);
    leaving.resolve(HISTORY_A);
    await expect(suspending).resolves.toBe(false);
    expect(manager.snapshot().map(({ id }) => id)).not.toContain(firstId);
  });

  it('a aba ativada enquanto a página saía acorda na hora, sem ficar em branco', async () => {
    const { manager, surface, background, firstId } = await twoTabs();
    const leaving = deferred<TabHistory | null>();
    vi.spyOn(background, 'discard').mockReturnValue(leaving.promise);
    const suspending = manager.suspendTab(firstId);
    manager.activate(firstId);
    background.destroyed = true;
    leaving.resolve(HISTORY_A);
    await suspending;
    await Promise.resolve();
    const reopened = surface.views.at(-1);
    expect(reopened).not.toBe(background);
    expect(reopened?.restoredFrom).toEqual(HISTORY_A);
    expect(surface.visible.has(reopened ?? background)).toBe(true);
    expect(manager.activeContentsId()).toBe(reopened?.contentsId);
    expect(manager.snapshot()[0]?.isSuspended).toBe(false);
  });

  it('navegar enquanto a página saía mantém a navegação nova', async () => {
    const { manager, surface, background, firstId } = await twoTabs();
    const leaving = deferred<TabHistory | null>();
    vi.spyOn(background, 'discard').mockReturnValue(leaving.promise);
    const suspending = manager.suspendTab(firstId);
    manager.activate(firstId);
    // A navegação nova troca a view: a suspensão antiga não pode apagá-la.
    background.destroyed = true;
    background.url = '';
    await manager.navigate('https://c.test/');
    leaving.resolve(HISTORY_A);
    await suspending;
    expect(manager.snapshot()[0]).toMatchObject({ isSuspended: false, url: 'https://c.test/' });
    expect(surface.views.at(-1)?.isDestroyed()).toBe(false);
  });

  it('suspender a aba que já não tem página não faz nada', async () => {
    const { manager, background, firstId } = await twoTabs();
    await manager.suspendTab(firstId);
    const discard = vi.spyOn(background, 'discard');
    await expect(manager.suspendTab(firstId)).resolves.toBe(false);
    expect(discard).not.toHaveBeenCalled();
  });
});

describe('TabManager: falhas ao reabrir e carregar', () => {
  async function suspendedFirstTab(failure: Error) {
    const context = await twoTabs();
    await context.manager.suspendTab(context.firstId);
    // A próxima view criada falha ao restaurar o histórico.
    const createView = context.surface.createView.bind(context.surface);
    vi.spyOn(context.surface, 'createView').mockImplementation((events, popup) => {
      const view = createView(events, popup);
      vi.spyOn(view, 'restore').mockRejectedValue(failure);
      return view;
    });
    return context;
  }

  it('reabrir com erro de rede mostra o erro da página, com o endereço dela', async () => {
    const { manager, firstId } = await suspendedFirstTab(
      new Error('net::ERR_INTERNET_DISCONNECTED'),
    );
    manager.activate(firstId);
    await Promise.resolve();
    await Promise.resolve();
    expect(manager.snapshot()[0]).toMatchObject({
      isSuspended: false,
      isLoading: false,
      url: 'https://a.test/',
      error: { url: 'https://a.test/', kind: 'offline' },
    });
  });

  it('a aba fechada durante a reabertura não mostra erro em lugar nenhum', async () => {
    const { manager, surface, firstId, onChange } = await suspendedFirstTab(
      new Error('ERR_FAILED'),
    );
    manager.activate(firstId);
    manager.close(firstId);
    const calls = onChange.mock.calls.length;
    surface.views.at(-1)?.destroy();
    await Promise.resolve();
    await Promise.resolve();
    expect(manager.snapshot().every(({ error }) => error === null)).toBe(true);
    expect(onChange.mock.calls.length).toBe(calls);
  });

  it('a aba fechada enquanto carregava ignora o erro do carregamento', async () => {
    const { manager, surface, onChange } = setup();
    manager.open();
    const slow = deferred<undefined>();
    const loading = manager.navigate('https://lento.test/');
    // A view nasce na hora; o carregamento só começa depois de `beforeNavigate`.
    surface.view(0).load.mockReturnValueOnce(slow.promise);
    await Promise.resolve();
    expect(surface.view(0).load).toHaveBeenCalled();
    manager.open();
    manager.close(manager.snapshot()[0]?.id ?? 0);
    const calls = onChange.mock.calls.length;
    slow.reject(new Error('ERR_ABORTED'));
    await loading;
    // Nenhum redesenho por causa de uma aba que já não existe.
    expect(onChange.mock.calls.length).toBe(calls);
    expect(manager.snapshot()).toHaveLength(1);
    expect(manager.snapshot()[0]?.error).toBeNull();
  });

  it('erro sem mensagem conhecida vira texto genérico, sem quebrar', async () => {
    const { manager, surface } = setup();
    manager.open();
    const loading = manager.navigate('https://a.test/');
    surface.view(0).load.mockRejectedValueOnce('não é um Error');
    await loading;
    expect(manager.snapshot()[0]?.error).toMatchObject({ description: 'Falha na navegação.' });
  });
});
