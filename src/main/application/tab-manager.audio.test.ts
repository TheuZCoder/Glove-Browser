import { describe, expect, it } from 'vitest';
import { setup } from './tab-manager.fixtures';

/** FEAT-077: a aba mostra que toca som, e o usuário a silencia. */
async function twoPages() {
  let time = 0;
  const context = setup({ now: () => time });
  context.manager.open('https://a.test/');
  await Promise.resolve();
  context.manager.open('https://b.test/');
  await Promise.resolve();
  for (const view of context.surface.views) view.events.onLoadingStopped();
  const advance = (ms: number) => (time += ms);
  return { ...context, advance, background: context.surface.view(0) };
}

describe('TabManager: som da aba (FEAT-077)', () => {
  it('CA-01: a aba que começa e para de tocar som avisa a UI', async () => {
    const { manager, background } = await twoPages();
    expect(manager.snapshot()[0]).toMatchObject({ audible: false, muted: false });
    background.events.onAudioStateChanged(true);
    expect(manager.snapshot()[0]?.audible).toBe(true);
    background.events.onAudioStateChanged(false);
    expect(manager.snapshot()[0]?.audible).toBe(false);
  });

  it('CA-02: silenciar uma aba de fundo pelo id não mexe na ativa, e o segundo clique devolve', async () => {
    const { manager, surface, background } = await twoPages();
    const id = manager.snapshot()[0]?.id ?? -1;
    manager.toggleMute(id);
    expect(background.setAudioMuted).toHaveBeenLastCalledWith(true);
    expect(surface.view(1).setAudioMuted).not.toHaveBeenCalled();
    expect(manager.snapshot()[0]?.muted).toBe(true);
    manager.toggleMute(id);
    expect(background.setAudioMuted).toHaveBeenLastCalledWith(false);
    expect(manager.snapshot()[0]?.muted).toBe(false);
  });

  it('CA-03: sem id, silencia a aba ativa (Ctrl+M)', async () => {
    const { manager, surface } = await twoPages();
    manager.toggleMute();
    expect(surface.view(1).setAudioMuted).toHaveBeenCalledWith(true);
    expect(manager.snapshot()[1]?.muted).toBe(true);
  });

  it('CA-04: a aba silenciada continua silenciada ao acordar da suspensão', async () => {
    const { manager, surface, advance, background } = await twoPages();
    const id = manager.snapshot()[0]?.id ?? -1;
    background.events.onAudioStateChanged(true);
    manager.toggleMute(id);
    background.audible = false;
    advance(1_000);
    await manager.suspendInactive(1_000);
    // Suspensa, a aba não toca nada, mesmo que o último aviso tenha sido "tocando".
    expect(manager.snapshot()[0]).toMatchObject({ isSuspended: true, audible: false, muted: true });
    manager.activate(id);
    await Promise.resolve();
    expect(surface.view(2).setAudioMuted).toHaveBeenCalledWith(true);
  });

  it('um id que não existe não faz nada', async () => {
    const { manager } = await twoPages();
    manager.toggleMute(999);
    expect(manager.snapshot().every((tab) => !tab.muted)).toBe(true);
  });
});
