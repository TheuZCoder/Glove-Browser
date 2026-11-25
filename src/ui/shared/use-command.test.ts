import { describe, expect, it, vi } from 'vitest';
import { callGlove, COMMUNICATION_ERROR } from './use-command';

describe('callGlove', () => {
  it('devolve o valor quando o principal responde ok', async () => {
    const onError = vi.fn();
    await expect(callGlove(Promise.resolve({ ok: true, value: 3 }), onError)).resolves.toBe(3);
    expect(onError).not.toHaveBeenCalled();
  });

  it('avisa o erro do principal e devolve null', async () => {
    const onError = vi.fn();
    const error = { code: 'INVALID_INPUT', message: 'não' } as const;
    await expect(callGlove(Promise.resolve({ ok: false, error }), onError)).resolves.toBeNull();
    expect(onError).toHaveBeenCalledWith(error);
  });

  it('avisa a falha de comunicação quando a ponte rejeita', async () => {
    const onError = vi.fn();
    await expect(callGlove(Promise.reject(new Error('x')), onError)).resolves.toBeNull();
    expect(onError).toHaveBeenCalledWith(COMMUNICATION_ERROR);
  });
});
