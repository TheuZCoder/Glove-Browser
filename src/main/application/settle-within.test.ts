import { afterEach, describe, expect, it, vi } from 'vitest';
import { settleWithin } from './settle-within';

afterEach(() => {
  vi.useRealTimers();
});

describe('settleWithin', () => {
  it('devolve o resultado que chega a tempo, sem aviso', async () => {
    const onMiss = vi.fn();
    await expect(settleWithin(Promise.resolve('foto'), 1000, onMiss)).resolves.toBe('foto');
    expect(onMiss).not.toHaveBeenCalled();
  });

  it('devolve null e avisa quando o trabalho falha', async () => {
    const onMiss = vi.fn();
    const failure = new Error('quebrou');
    await expect(settleWithin(Promise.reject(failure), 1000, onMiss)).resolves.toBeNull();
    expect(onMiss).toHaveBeenCalledWith(failure);
  });

  it('devolve null e avisa quando o trabalho não responde a tempo', async () => {
    vi.useFakeTimers();
    const onMiss = vi.fn();
    const pending = settleWithin(new Promise<string>(() => undefined), 1000, onMiss);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(pending).resolves.toBeNull();
    expect(onMiss).toHaveBeenCalledTimes(1);
  });
});
