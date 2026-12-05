import { describe, expect, it, vi } from 'vitest';
import { runTabMenuCommand } from '../composition/tab-menu';
import { setup } from './tab-manager.fixtures';

vi.mock('electron', () => ({ Menu: { buildFromTemplate: vi.fn() } }));

/** FEAT-090: fixar a aba, duplicar e o menu da aba. */
async function threePages() {
  let time = 0;
  const context = setup({ now: () => time });
  for (const site of ['a', 'b', 'c']) {
    context.manager.open(`https://${site}.test/`);
    await Promise.resolve();
  }
  for (const view of context.surface.views) view.events.onLoadingStopped();
  const urls = () => context.manager.snapshot().map(({ url }) => url);
  const idOf = (index: number) => context.manager.snapshot()[index]?.id ?? -1;
  return { ...context, urls, idOf, advance: (ms: number) => (time += ms) };
}

describe('TabManager: aba fixada (FEAT-090)', () => {
  it('CA-01: fixar leva a aba para o fim das fixadas, e soltar, para logo depois delas', async () => {
    const { manager, urls, idOf } = await threePages();
    const c = idOf(2);
    manager.togglePin(c);
    expect(urls()).toEqual(['https://c.test/', 'https://a.test/', 'https://b.test/']);
    manager.togglePin(idOf(2));
    expect(urls()).toEqual(['https://c.test/', 'https://b.test/', 'https://a.test/']);
    expect(manager.snapshot().map(({ pinned }) => pinned)).toEqual([true, true, false]);
    manager.togglePin(c);
    expect(urls()).toEqual(['https://b.test/', 'https://c.test/', 'https://a.test/']);
  });

  it('CA-02: arrastar não mistura fixadas com as outras', async () => {
    const { manager, urls, idOf } = await threePages();
    manager.togglePin(idOf(0));
    manager.move(idOf(2), 0);
    expect(urls()[0]).toBe('https://a.test/');
    manager.move(idOf(0), 2);
    expect(urls()[0]).toBe('https://a.test/');
  });

  it('CA-03: Ctrl+W não fecha a fixada; o menu fecha', async () => {
    const { manager, idOf } = await threePages();
    const a = idOf(0);
    manager.togglePin(a);
    manager.activate(a);
    manager.closeActive();
    expect(manager.snapshot()).toHaveLength(3);
    runTabMenuCommand(manager, a, 'close');
    expect(manager.snapshot()).toHaveLength(2);
  });

  it('CA-04: a fixada não é suspensa sozinha, nem sob pressão de memória', async () => {
    const { manager, idOf, advance } = await threePages();
    manager.togglePin(idOf(0));
    manager.togglePin(idOf(1));
    advance(10_000);
    await manager.suspendInactive(1_000);
    expect(manager.snapshot().map(({ isSuspended }) => isSuspended)).toEqual([false, false, false]);
    expect(manager.pressureCandidate()).toBeNull();
    expect(manager.nextSuspensionAt(1_000)).toBeNull();
  });

  it('CA-05: volta fixada ao restaurar a sessão', async () => {
    const { manager, idOf } = await threePages();
    manager.togglePin(idOf(1));
    const saved = manager.sessionWindow();
    expect(saved?.tabs[0]).toMatchObject({ url: 'https://b.test/', pinned: true });
    const next = setup();
    if (saved) next.manager.restore(saved);
    expect(next.manager.snapshot().map(({ pinned }) => pinned)).toEqual([true, false, false]);
  });

  it('a nova guia não é fixada, e o link em segundo plano não entra entre as fixadas', async () => {
    const { manager, idOf } = await threePages();
    manager.open();
    manager.togglePin(manager.activeId ?? -1);
    expect(manager.snapshot().at(-1)?.pinned).toBe(false);
    const a = idOf(0);
    manager.togglePin(a);
    manager.togglePin(idOf(1));
    manager.activate(a);
    manager.openInBackground('https://d.test/');
    expect(manager.snapshot()[2]?.url).toBe('https://d.test/');
  });
});

describe('TabManager: menu da aba (FEAT-090)', () => {
  it('duplicar abre a cópia ao lado, com o histórico, e ativa', async () => {
    const { manager, surface, idOf, urls } = await threePages();
    runTabMenuCommand(manager, idOf(0), 'duplicate');
    expect(urls()).toEqual([
      'https://a.test/',
      'https://a.test/',
      'https://b.test/',
      'https://c.test/',
    ]);
    expect(manager.activeId).toBe(idOf(1));
    expect(surface.views.at(-1)?.restoredFrom).toEqual({
      kind: 'tab-history',
      state: 'https://a.test/',
    });
  });

  it('duplicar no limite de abas não abre nada nem quebra', async () => {
    const context = setup({ maxTabs: 1 });
    context.manager.open('https://a.test/');
    await Promise.resolve();
    runTabMenuCommand(context.manager, context.manager.activeId ?? -1, 'duplicate');
    expect(context.manager.snapshot()).toHaveLength(1);
  });

  it('fechar outras e à direita poupam as fixadas, e Ctrl+Shift+T reabre', async () => {
    const { manager, idOf, urls } = await threePages();
    manager.togglePin(idOf(2));
    runTabMenuCommand(manager, idOf(1), 'close-to-right');
    expect(urls()).toEqual(['https://c.test/', 'https://a.test/']);
    runTabMenuCommand(manager, idOf(0), 'close-others');
    expect(urls()).toEqual(['https://c.test/']);
    runTabMenuCommand(manager, idOf(0), 'reopen-closed');
    expect(urls()).toContain('https://a.test/');
  });

  it('recarregar e silenciar agem na aba clicada, não na ativa', async () => {
    const { manager, surface, idOf } = await threePages();
    runTabMenuCommand(manager, idOf(0), 'reload');
    expect(surface.view(0).reload).toHaveBeenCalled();
    expect(surface.view(2).reload).not.toHaveBeenCalled();
    runTabMenuCommand(manager, idOf(0), 'toggle-mute');
    expect(manager.snapshot()[0]?.muted).toBe(true);
    runTabMenuCommand(manager, idOf(0), 'toggle-pin');
    expect(manager.snapshot()[0]?.pinned).toBe(true);
  });

  it('FEAT-118: "Suspender" suspende a aba clicada', async () => {
    const { manager, idOf } = await threePages();
    runTabMenuCommand(manager, idOf(1), 'suspend');
    await vi.waitFor(() => {
      expect(manager.snapshot().map(({ isSuspended }) => isSuspended)).toEqual([
        false,
        true,
        false,
      ]);
    });
  });
});
