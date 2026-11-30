import { describe, expect, it, vi } from 'vitest';
import { FREEZE_AFTER_MS, SUSPEND_AFTER_MS } from '../domain/resources/tab-suspension';
import { setup, type SetupOptions } from './tab-manager.fixtures';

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
  return {
    ...context,
    advance,
    background: context.surface.view(0),
    active: context.surface.view(1),
  };
}

describe('congelar abas de fundo (FEAT-095)', () => {
  it('CA-01: congela a aba de fundo no prazo, nunca a ativa, e não a fecha', async () => {
    const { manager, advance, background, active } = await twoTabs();
    expect(manager.freezing.nextSuspensionAt(LIMIT)).toBe(LIMIT);
    advance(LIMIT - 1);
    await manager.freezing.suspendInactive(LIMIT);
    expect(background.setFrozen).not.toHaveBeenCalled();

    advance(1);
    await manager.freezing.suspendInactive(LIMIT);
    expect(background.setFrozen).toHaveBeenCalledWith(true);
    expect(active.setFrozen).not.toHaveBeenCalled();
    expect(background.isDestroyed()).toBe(false);
    expect(manager.snapshot()[0]?.isSuspended).toBe(false);
  });

  it('CA-02: a aba já congelada sai da conta; sem outra, o temporizador fica parado', async () => {
    const { manager, advance, background } = await twoTabs();
    advance(LIMIT);
    await manager.freezing.suspendInactive(LIMIT);
    expect(manager.freezing.nextSuspensionAt(LIMIT)).toBeNull();
    await manager.freezing.suspendInactive(LIMIT);
    expect(background.setFrozen).toHaveBeenCalledOnce();
  });

  it('CA-03: as exceções da suspensão valem: fixada, tocando som, carregando', async () => {
    const { manager, advance, background } = await twoTabs();
    const id = manager.snapshot()[0]?.id ?? 0;
    advance(LIMIT);

    background.audible = true;
    await manager.freezing.suspendInactive(LIMIT);
    background.audible = false;
    manager.togglePin(id);
    await manager.freezing.suspendInactive(LIMIT);
    expect(background.setFrozen).not.toHaveBeenCalled();

    manager.togglePin(id);
    await manager.freezing.suspendInactive(LIMIT);
    expect(background.setFrozen).toHaveBeenCalledWith(true);
  });

  it('CA-04: a página que pode mandar notificações segue rodando (chat, e-mail)', async () => {
    const notifies = vi.fn(() => true);
    const { manager, advance, background } = await twoTabs({ sendsNotifications: notifies });
    advance(LIMIT);
    await manager.freezing.suspendInactive(LIMIT);
    expect(notifies).toHaveBeenCalledWith(background.contentsId, 'https://a.test/');
    expect(background.setFrozen).not.toHaveBeenCalled();
    expect(manager.freezing.nextSuspensionAt(LIMIT)).toBeNull();
  });

  it('CA-05: congela antes de suspender, e nunca no perfil Desempenho', () => {
    for (const profile of ['economy', 'balanced'] as const) {
      expect(FREEZE_AFTER_MS[profile]).toBeLessThan(SUSPEND_AFTER_MS[profile] ?? Infinity);
    }
    expect(FREEZE_AFTER_MS.performance).toBeNull();
  });
});

describe('congelar a janela escondida (FEAT-103)', () => {
  it('CA-01: minimizar congela todas as abas, inclusive a ativa; mostrar descongela', async () => {
    const { manager, background, active } = await twoTabs();
    await manager.freezing.setWindowHidden(true);
    expect(active.setFrozen).toHaveBeenCalledWith(true);
    expect(background.setFrozen).toHaveBeenCalledWith(true);

    await manager.freezing.setWindowHidden(false);
    expect(active.frozen).toBe(false);
    expect(background.frozen).toBe(false);
  });

  it('CA-02: as exceções valem: tocando som, fixada, carregando e com notificações', async () => {
    const notifies = vi.fn((_contentsId: number, url: string) => url === 'https://a.test/');
    const { manager, background, active } = await twoTabs({ sendsNotifications: notifies });
    active.audible = true;
    await manager.freezing.setWindowHidden(true);
    expect(active.setFrozen).not.toHaveBeenCalled();
    expect(background.setFrozen).not.toHaveBeenCalled();

    active.audible = false;
    manager.togglePin(manager.activeId ?? -1);
    await manager.freezing.setWindowHidden(true);
    expect(active.setFrozen).not.toHaveBeenCalled();
  });

  it('CA-03: a aba que já estava congelada pelo prazo não é descongelada ao mostrar', async () => {
    const { manager, advance, background, active } = await twoTabs();
    advance(LIMIT);
    await manager.freezing.suspendInactive(LIMIT);
    await manager.freezing.setWindowHidden(true);
    await manager.freezing.setWindowHidden(false);
    expect(background.frozen).toBe(true);
    expect(active.frozen).toBe(false);
  });

  it('CA-03: a aba fechada enquanto escondida não é tocada ao mostrar', async () => {
    const { manager, active } = await twoTabs();
    await manager.freezing.setWindowHidden(true);
    manager.close(manager.activeId ?? -1);
    await manager.freezing.setWindowHidden(false);
    expect(active.setFrozen).toHaveBeenCalledTimes(1);
  });
});

describe('orçamento de CPU parado com tudo congelado (FEAT-126)', () => {
  it('CA-01: com a janela escondida e tudo congelado, nenhuma página está acordada', async () => {
    const { manager } = await twoTabs();
    expect(manager.freezing.hasAwakePage()).toBe(true);
    await manager.freezing.setWindowHidden(true);
    expect(manager.freezing.hasAwakePage()).toBe(false);
    await manager.freezing.setWindowHidden(false);
    expect(manager.freezing.hasAwakePage()).toBe(true);
  });

  it('CA-02: a aba que ficou acordada (tocando som) mantém a medição', async () => {
    const { manager, active } = await twoTabs();
    active.audible = true;
    await manager.freezing.setWindowHidden(true);
    expect(manager.freezing.hasAwakePage()).toBe(true);
  });

  it('CA-03: a nova guia não conta como página acordada', async () => {
    const { manager } = setup();
    manager.open();
    expect(manager.freezing.hasAwakePage()).toBe(false);
  });
});
