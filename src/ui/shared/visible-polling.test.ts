import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pollWhileVisible, type VisibilitySource } from './visible-polling';

/** Um documento de mentira cuja visibilidade o teste troca. */
function fakeDocument(initial: DocumentVisibilityState) {
  const listeners = new Set<() => void>();
  const source = {
    visibilityState: initial,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  };
  const set = (state: DocumentVisibilityState) => {
    source.visibilityState = state;
    for (const listener of listeners) listener();
  };
  return { source: source as unknown as VisibilitySource, set, listeners };
}

describe('pollWhileVisible (FEAT-128)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('lê na hora e de novo a cada intervalo com a janela visível', () => {
    const run = vi.fn();
    const { source } = fakeDocument('visible');
    pollWhileVisible(run, 2000, source);
    expect(run).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(6000);
    expect(run).toHaveBeenCalledTimes(4);
  });

  it('com a janela escondida, para de ler; ao voltar, lê na hora e segue', () => {
    const run = vi.fn();
    const page = fakeDocument('visible');
    pollWhileVisible(run, 2000, page.source);
    page.set('hidden');
    vi.advanceTimersByTime(60_000);
    expect(run).toHaveBeenCalledTimes(1);
    page.set('visible');
    expect(run).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(2000);
    expect(run).toHaveBeenCalledTimes(3);
  });

  it('aberta com a janela já escondida, só lê quando ela aparece', () => {
    const run = vi.fn();
    const page = fakeDocument('hidden');
    pollWhileVisible(run, 2000, page.source);
    vi.advanceTimersByTime(10_000);
    expect(run).not.toHaveBeenCalled();
    page.set('visible');
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('aviso repetido de visível não arma dois temporizadores', () => {
    const run = vi.fn();
    const page = fakeDocument('visible');
    pollWhileVisible(run, 2000, page.source);
    page.set('visible');
    vi.advanceTimersByTime(2000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('parar desarma o temporizador e solta o ouvinte', () => {
    const run = vi.fn();
    const page = fakeDocument('visible');
    const stop = pollWhileVisible(run, 2000, page.source);
    stop();
    vi.advanceTimersByTime(10_000);
    expect(run).toHaveBeenCalledTimes(1);
    expect(page.listeners.size).toBe(0);
  });
});
