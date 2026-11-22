import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SavedWindow } from '../domain/session/saved-session';
import { SessionSaver } from './session-saver';

const A: SavedWindow = { tabs: [{ url: 'https://a.example/', title: 'A' }], active: 0 };
const B: SavedWindow = { tabs: [{ url: 'https://b.example/', title: 'B' }], active: 0 };

function setup(enabled = true) {
  let windows: SavedWindow[] = [A];
  const repository = { load: vi.fn(() => []), save: vi.fn(), remove: vi.fn() };
  const logger = { warn: vi.fn(), error: vi.fn() };
  const state = { enabled };
  const saver = new SessionSaver({
    windows: () => windows,
    repository,
    enabled: () => state.enabled,
    logger,
    delayMs: 1000,
  });
  return {
    saver,
    repository,
    logger,
    state,
    setWindows: (next: SavedWindow[]) => {
      windows = next;
    },
  };
}

describe('SessionSaver', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('junta as mudanças e só grava quando os endereços mudam (CA-02)', () => {
    const { saver, repository, setWindows } = setup();
    saver.schedule();
    saver.schedule();
    vi.advanceTimersByTime(1000);
    expect(repository.save).toHaveBeenCalledOnce();
    expect(repository.save).toHaveBeenCalledWith([A]);

    saver.schedule();
    vi.advanceTimersByTime(1000);
    expect(repository.save).toHaveBeenCalledOnce();

    setWindows([A, B]);
    saver.schedule();
    vi.advanceTimersByTime(1000);
    expect(repository.save).toHaveBeenLastCalledWith([A, B]);
  });

  it('desligado, não grava nada (CA-01)', () => {
    const { saver, repository } = setup(false);
    saver.schedule();
    vi.advanceTimersByTime(1000);
    saver.flush();
    expect(repository.save).not.toHaveBeenCalled();
    expect(repository.remove).not.toHaveBeenCalled();
  });

  it('a última janela fecha: grava e não deixa o fechamento das abas apagar (CA-03)', () => {
    const { saver, repository, setWindows } = setup();
    saver.freeze();
    expect(repository.save).toHaveBeenCalledWith([A]);
    setWindows([]);
    saver.schedule();
    vi.advanceTimersByTime(1000);
    saver.flush();
    expect(repository.remove).not.toHaveBeenCalled();

    saver.resume();
    setWindows([B]);
    saver.flush();
    expect(repository.save).toHaveBeenLastCalledWith([B]);
  });

  it('sem páginas abertas, apaga o arquivo; desligar a opção também (CA-05)', () => {
    const { saver, repository, setWindows } = setup();
    setWindows([]);
    saver.flush();
    expect(repository.remove).toHaveBeenCalledOnce();
    saver.forget();
    expect(repository.remove).toHaveBeenCalledTimes(2);
  });

  it('falha ao gravar vai para o log e tenta de novo na próxima mudança', () => {
    const { saver, repository, logger } = setup();
    repository.save.mockImplementationOnce(() => {
      throw new Error('disco cheio');
    });
    saver.flush();
    expect(logger.error).toHaveBeenCalledOnce();
    saver.flush();
    expect(repository.save).toHaveBeenCalledTimes(2);
  });
});
