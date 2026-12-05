import type { Session } from 'electron';
import { describe, expect, it, vi } from 'vitest';

/** O `nativeImage` falso lê só bytes que começam com "PNG"; o resto ele não entende (como SVG). */
vi.mock('electron', () => ({
  nativeImage: {
    createFromBuffer: (bytes: Buffer) => {
      const readable = bytes.subarray(0, 3).toString() === 'PNG';
      return {
        isEmpty: () => !readable,
        resize: () => ({ toDataURL: () => 'data:image/png;base64,REDUZIDO' }),
      };
    },
  },
}));

const { faviconDataUrl, loadFavicon } = await import('./page-favicon');

type Answer = { status?: number; type?: string; body?: string; length?: string };

function sessionAnswering(answer: Answer | Error) {
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(() => {
    if (answer instanceof Error) return Promise.reject(answer);
    const headers = new Headers();
    if (answer.type !== undefined) headers.set('content-type', answer.type);
    if (answer.length !== undefined) headers.set('content-length', answer.length);
    return Promise.resolve(
      new Response(answer.body ?? '', { status: answer.status ?? 200, headers }),
    );
  });
  return { session: { fetch } as unknown as Session, fetch };
}

describe('loadFavicon (FEAT-089)', () => {
  it('reduz o ícone e vai sem cookies', async () => {
    const { session, fetch } = sessionAnswering({ type: 'image/png', body: 'PNG...' });
    await expect(loadFavicon(session, 'https://a.test/f.png')).resolves.toBe(
      'data:image/png;base64,REDUZIDO',
    );
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ credentials: 'omit' });
  });

  it('lembra a resposta por sessão: o mesmo ícone não é pedido de novo', async () => {
    const { session, fetch } = sessionAnswering({ type: 'image/png', body: 'PNG' });
    await loadFavicon(session, 'https://a.test/f.png');
    await loadFavicon(session, 'https://a.test/f.png');
    expect(fetch).toHaveBeenCalledTimes(1);
    const other = sessionAnswering({ type: 'image/png', body: 'PNG' });
    await loadFavicon(other.session, 'https://a.test/f.png');
    expect(other.fetch).toHaveBeenCalledTimes(1);
  });

  it('recusa resposta que não é imagem, erro HTTP, arquivo grande ou falha de rede', async () => {
    const cases: (Answer | Error)[] = [
      { type: 'text/html', body: '<html>' },
      { status: 404, type: 'image/png', body: 'PNG' },
      { type: 'image/png', body: 'PNG', length: String(10 * 1024 * 1024) },
      { type: 'image/png', body: `PNG${'x'.repeat(300 * 1024)}` },
      new Error('offline'),
    ];
    for (const answer of cases) {
      const { session } = sessionAnswering(answer);
      await expect(loadFavicon(session, 'https://a.test/f.png')).resolves.toBeNull();
    }
  });

  it('devolve direto o ícone embutido', async () => {
    const { session, fetch } = sessionAnswering({});
    await expect(loadFavicon(session, 'data:image/png;base64,AA')).resolves.toBe(
      'data:image/png;base64,AA',
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('esquece os ícones mais antigos depois de 64', async () => {
    const { session, fetch } = sessionAnswering({ type: 'image/png', body: 'PNG' });
    for (let i = 0; i <= 64; i++) await loadFavicon(session, `https://a.test/${i}.png`);
    await loadFavicon(session, 'https://a.test/0.png');
    expect(fetch).toHaveBeenCalledTimes(66);
  });
});

describe('faviconDataUrl', () => {
  it('manda SVG pequeno como veio e recusa um grande', () => {
    expect(faviconDataUrl(Buffer.from('<svg/>'), 'image/svg+xml')).toBe(
      `data:image/svg+xml;base64,${Buffer.from('<svg/>').toString('base64')}`,
    );
    expect(faviconDataUrl(Buffer.alloc(9 * 1024, 60), 'image/svg+xml')).toBeNull();
  });
});
