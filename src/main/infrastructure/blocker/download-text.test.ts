import { describe, expect, it } from 'vitest';
import { downloadText } from './download-text';

function fakeFetch(body: string, init: { status?: number; url?: string } = {}): typeof fetch {
  return () => {
    const response = new Response(body, { status: init.status ?? 200 });
    Object.defineProperty(response, 'url', { value: init.url ?? 'https://l.example/x.txt' });
    return Promise.resolve(response);
  };
}

describe('downloadText', () => {
  it('devolve o texto', async () => {
    await expect(downloadText('https://l.example/x.txt', fakeFetch('||a^'))).resolves.toBe('||a^');
  });

  it('recusa status de erro, redirecionamento para HTTP e lista grande demais', async () => {
    await expect(downloadText('https://l', fakeFetch('x', { status: 404 }))).rejects.toThrow('404');
    await expect(downloadText('https://l', fakeFetch('x', { url: 'http://l/x' }))).rejects.toThrow(
      'HTTPS',
    );
    await expect(downloadText('https://l', fakeFetch('x'.repeat(20)), 10)).rejects.toThrow(
      'grande',
    );
  });
});
