import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({}));

const { observeNodeFetch } = await import('./connection-monitor');

describe('observeNodeFetch (FEAT-051)', () => {
  it('registra a resposta e a devolve intacta', async () => {
    const response = new Response('ok', { status: 404 });
    const target = { fetch: vi.fn(() => Promise.resolve(response)) as unknown as typeof fetch };
    const observe = vi.fn();
    observeNodeFetch(target, observe);
    await expect(target.fetch(new URL('https://a.example/x'))).resolves.toBe(response);
    expect(observe).toHaveBeenCalledWith('https://a.example/x', false);
  });

  it('registra a falha e repassa o erro', async () => {
    const target = {
      fetch: vi.fn(() => Promise.reject(new Error('rede'))) as unknown as typeof fetch,
    };
    const observe = vi.fn();
    observeNodeFetch(target, observe);
    await expect(target.fetch('https://b.example/')).rejects.toThrow('rede');
    expect(observe).toHaveBeenCalledWith('https://b.example/', false);
  });
});
