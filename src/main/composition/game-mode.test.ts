import { describe, expect, it, vi } from 'vitest';
import { createGameMode } from './game-mode';
import type { BrowserRuntime } from './runtime';

function fakeRuntime(pausedIds: number[]) {
  const suspendInactive = vi.fn(() => Promise.resolve());
  const downloads = { pauseAll: vi.fn(() => pausedIds), resume: vi.fn() };
  const runtime = {
    tabs: { freezing: { suspendInactive } },
    downloads,
  } as unknown as BrowserRuntime;
  return { runtime, suspendInactive, downloads };
}

function setup(runtimes: BrowserRuntime[]) {
  const publish = vi.fn();
  const reschedule = vi.fn();
  const logger = { error: vi.fn(), warn: vi.fn() };
  const open = new Set(runtimes);
  const gameMode = createGameMode({ runtimes: () => open, publish, reschedule, logger });
  return { gameMode, publish, reschedule, logger, open };
}

describe('createGameMode (FEAT-151)', () => {
  it('CA-02/CA-04: ligar congela agora as abas de fundo e pausa os downloads de todas as janelas', () => {
    const first = fakeRuntime([3]);
    const second = fakeRuntime([]);
    const { gameMode, publish, reschedule } = setup([first.runtime, second.runtime]);
    gameMode.toggle();
    expect(gameMode.isOn()).toBe(true);
    expect(first.suspendInactive).toHaveBeenCalledWith(0);
    expect(second.suspendInactive).toHaveBeenCalledWith(0);
    expect(first.downloads.pauseAll).toHaveBeenCalledOnce();
    expect(reschedule).toHaveBeenCalledOnce();
    expect(publish).toHaveBeenCalledOnce();
  });

  it('CA-05: desligar continua só os downloads que ele pausou, nas janelas ainda abertas', () => {
    const first = fakeRuntime([3, 4]);
    const closed = fakeRuntime([9]);
    const { gameMode, open } = setup([first.runtime, closed.runtime]);
    gameMode.toggle();
    open.delete(closed.runtime);
    gameMode.toggle();
    expect(gameMode.isOn()).toBe(false);
    expect(first.downloads.resume.mock.calls).toEqual([[3], [4]]);
    expect(closed.downloads.resume).not.toHaveBeenCalled();
    expect(first.suspendInactive).toHaveBeenCalledOnce();
  });

  it('uma falha ao congelar vai para o log e não impede o resto', async () => {
    const broken = fakeRuntime([1]);
    broken.suspendInactive.mockRejectedValueOnce(new Error('falhou'));
    const { gameMode, logger } = setup([broken.runtime]);
    gameMode.toggle();
    await vi.waitFor(() => {
      expect(logger.error).toHaveBeenCalledOnce();
    });
    expect(broken.downloads.pauseAll).toHaveBeenCalledOnce();
  });
});
