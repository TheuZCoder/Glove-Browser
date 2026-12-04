import { describe, expect, it } from 'vitest';
import { setup } from './tab-manager.fixtures';

/** FEAT-123: duas abas lado a lado na mesma janela. */
async function threePages() {
  let time = 0;
  const context = setup({ now: () => time });
  for (const site of ['a', 'b', 'c']) {
    context.manager.open(`https://${site}.test/`);
    await Promise.resolve();
  }
  for (const view of context.surface.views) view.events.onLoadingStopped();
  const idOf = (index: number) => context.manager.snapshot()[index]?.id ?? -1;
  return { ...context, idOf, advance: (ms: number) => (time += ms) };
}

describe('TabManager: tela dividida (FEAT-123)', () => {
  it('CA-01: a ativa fica à esquerda e a escolhida à direita, as duas na janela', async () => {
    const { manager, surface, idOf } = await threePages();
    const [, b, c] = [idOf(0), idOf(1), idOf(2)];
    manager.splitView.splitWith(b);
    expect(manager.splitView.state).toEqual({ leftId: c, rightId: b, ratio: 0.5 });
    expect(surface.visible).toEqual(new Set([surface.view(2), surface.view(1)]));
    expect(surface.split).toMatchObject({ left: surface.view(2), right: surface.view(1) });
  });

  it('CA-02: a página da outra metade ganha o foco e vira a ativa, sem desfazer', async () => {
    const { manager, surface, idOf } = await threePages();
    const b = idOf(1);
    manager.splitView.splitWith(b);
    surface.view(1).events.onFocused();
    expect(manager.activeId).toBe(b);
    expect(manager.splitView.state).not.toBeNull();
    expect(surface.visible.size).toBe(2);
  });

  it('CA-03: ir para uma terceira aba desfaz; fechar uma metade também', async () => {
    const { manager, surface, idOf } = await threePages();
    const [a, b] = [idOf(0), idOf(1)];
    manager.splitView.splitWith(b);
    manager.activate(a);
    expect(manager.splitView.state).toBeNull();
    expect(surface.visible).toEqual(new Set([surface.view(0)]));
    expect(surface.split).toBeNull();

    manager.splitView.splitWith(b);
    manager.close(b);
    expect(manager.splitView.state).toBeNull();
    expect(surface.visible).toEqual(new Set([surface.view(0)]));
  });

  it('CA-04: a outra metade não é suspensa nem conta como de fundo', async () => {
    const { manager, idOf, advance } = await threePages();
    const b = idOf(1);
    manager.splitView.splitWith(b);
    advance(60_000);
    await manager.suspendInactive(1_000);
    const states = manager.snapshot().map(({ isSuspended }) => isSuspended);
    expect(states).toEqual([true, false, false]);
    expect(manager.taskTabs().filter(({ isActive }) => isActive)).toHaveLength(2);
  });

  it('a divisória fica entre 20% e 80%, e desfazer devolve a área inteira', async () => {
    const { manager, surface, idOf } = await threePages();
    manager.splitView.splitWith(idOf(0));
    manager.splitView.setRatio(0.05);
    expect(manager.splitView.state?.ratio).toBe(0.2);
    manager.splitView.unsplit();
    expect(surface.split).toBeNull();
    expect(surface.visible).toEqual(new Set([surface.view(2)]));
  });

  it('com a outra metade na página de erro, a ativa ocupa a área inteira', async () => {
    const { manager, surface, idOf } = await threePages();
    manager.splitView.splitWith(idOf(1));
    surface.view(1).events.onLoadFailed('https://b.test/', 'ERR_NAME_NOT_RESOLVED');
    expect(surface.split).toBeNull();
    expect(surface.visible).toEqual(new Set([surface.view(2)]));
  });
});
