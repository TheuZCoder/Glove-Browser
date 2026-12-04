import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pollWhileVisible, type VisibilitySource } from './poll-while-visible';

/** Documento de mentira: troca `hidden` e avisa quem escuta, como o navegador. */
function fakeDocument(startHidden = false) {
  const listeners = new Set<() => void>();
  let hidden = startHidden;
  return {
    get hidden() {
      return hidden;
    },
    addEventListener: (_type: 'visibilitychange', listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: 'visibilitychange', listener: () => void) =>
      listeners.delete(listener),
    setHidden(value: boolean) {
      hidden = value;
      for (const listener of listeners) listener();
    },
    get listeners() {
      return listeners.size;
    },
  } satisfies VisibilitySource & { setHidden(value: boolean): void; listeners: number };
}

describe('pollWhileVisible (FEAT-129)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('CA-01: com a interface visível, lê na hora e a cada intervalo', () => {
    const run = vi.fn();
    pollWhileVisible(run, 2000, fakeDocument());
    expect(run).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(6000);
    expect(run).toHaveBeenCalledTimes(4);
  });

  it('CA-02: com a janela escondida, para de ler', () => {
    const source = fakeDocument();
    const run = vi.fn();
    pollWhileVisible(run, 2000, source);
    source.setHidden(true);
    vi.advanceTimersByTime(60_000);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('CA-03: ao voltar, lê na hora e volta ao ritmo de antes', () => {
    const source = fakeDocument();
    const run = vi.fn();
    pollWhileVisible(run, 2000, source);
    source.setHidden(true);
    vi.advanceTimersByTime(10_000);
    source.setHidden(false);
    expect(run).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(2000);
    expect(run).toHaveBeenCalledTimes(3);
  });

  it('aberta já escondida, só lê quando a interface aparece', () => {
    const source = fakeDocument(true);
    const run = vi.fn();
    pollWhileVisible(run, 2000, source);
    vi.advanceTimersByTime(10_000);
    expect(run).not.toHaveBeenCalled();
    source.setHidden(false);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('avisos repetidos de visível não armam um segundo temporizador', () => {
    const source = fakeDocument();
    const run = vi.fn();
    pollWhileVisible(run, 2000, source);
    source.setHidden(false);
    vi.advanceTimersByTime(2000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('CA-04: parar desarma o temporizador e solta o ouvinte', () => {
    const source = fakeDocument();
    const run = vi.fn();
    const stop = pollWhileVisible(run, 2000, source);
    stop();
    vi.advanceTimersByTime(10_000);
    source.setHidden(false);
    expect(run).toHaveBeenCalledTimes(1);
    expect(source.listeners).toBe(0);
  });
});
