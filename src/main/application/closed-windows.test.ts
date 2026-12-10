import { describe, expect, it } from 'vitest';
import type { SavedWindow } from '../domain/session/saved-session';
import { ClosedWindows, MAX_CLOSED_WINDOWS } from './closed-windows';

const page = (url: string, title = '') => ({ url, title });
const windowOf = (urls: string[], active = 0): SavedWindow => ({
  tabs: urls.map((url) => page(url)),
  active,
});

describe('ClosedWindows (FEAT-148)', () => {
  it('começa vazia e ignora janela sem página web', () => {
    const closed = new ClosedWindows();
    closed.remember(null);
    expect(closed.isEmpty).toBe(true);
    expect(closed.take()).toBeUndefined();
  });

  it('reabre da mais nova para a mais antiga', () => {
    const closed = new ClosedWindows();
    const first = windowOf(['https://a.example/']);
    const second = windowOf(['https://b.example/', 'https://c.example/'], 1);
    closed.remember(first);
    closed.remember(second);
    expect(closed.recent().map(({ window }) => window)).toEqual([second, first]);
    expect(closed.take()).toEqual(second);
    expect(closed.take()).toEqual(first);
    expect(closed.isEmpty).toBe(true);
  });

  it('reabre uma específica pelo número, e as outras ficam', () => {
    const closed = new ClosedWindows();
    closed.remember(windowOf(['https://a.example/']));
    closed.remember(windowOf(['https://b.example/']));
    const older = closed.recent()[1];
    expect(older).toBeDefined();
    expect(closed.take(older?.closedId)?.tabs[0]?.url).toBe('https://a.example/');
    expect(closed.take(older?.closedId)).toBeUndefined();
    expect(closed.recent()).toHaveLength(1);
  });

  it(`guarda só as ${String(MAX_CLOSED_WINDOWS)} últimas`, () => {
    const closed = new ClosedWindows();
    for (let n = 0; n < MAX_CLOSED_WINDOWS + 2; n++) {
      closed.remember(windowOf([`https://s${String(n)}.example/`]));
    }
    const urls = closed.recent().map(({ window }) => window.tabs[0]?.url);
    expect(urls).toHaveLength(MAX_CLOSED_WINDOWS);
    expect(urls.at(-1)).toBe('https://s2.example/');
  });

  it('apagar todo o histórico esquece todas', () => {
    const closed = new ClosedWindows();
    closed.remember(windowOf(['https://a.example/']));
    expect(closed.forget(null)).toBe(true);
    expect(closed.isEmpty).toBe(true);
    expect(closed.forget(null)).toBe(false);
  });

  it('apagar um site tira as abas dele e mantém a da frente', () => {
    const closed = new ClosedWindows();
    closed.remember(
      windowOf(['https://a.example/1', 'https://news.b.example/', 'https://c.example/'], 2),
    );
    closed.remember(windowOf(['https://www.b.example/']));
    expect(closed.forget('b.example')).toBe(true);
    const left = closed.recent();
    expect(left).toHaveLength(1);
    expect(left[0]?.window).toEqual(windowOf(['https://a.example/1', 'https://c.example/'], 1));
    expect(closed.forget('b.example')).toBe(false);
  });

  it('se a aba da frente era do site apagado, a da frente passa à vizinha', () => {
    const closed = new ClosedWindows();
    closed.remember(windowOf(['https://a.example/', 'https://b.example/'], 1));
    closed.forget('b.example');
    expect(closed.take()).toEqual(windowOf(['https://a.example/'], 0));
  });
});
