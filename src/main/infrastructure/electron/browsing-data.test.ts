import type { Cookie, Session } from 'electron';
import { describe, expect, it, vi } from 'vitest';
import { electronBrowsingData } from './browsing-data';

function fakeSession(cookies: Partial<Cookie>[]) {
  const session = {
    clearData: vi.fn(() => Promise.resolve()),
    cookies: {
      get: vi.fn(() => Promise.resolve(cookies)),
      remove: vi.fn(() => Promise.resolve()),
      flushStore: vi.fn(() => Promise.resolve()),
    },
  };
  const data = electronBrowsingData({
    session: () => session as unknown as Session,
    knownOrigins: (site) => (site === 'a.com' ? ['https://mail.a.com'] : []),
  });
  return { session, data };
}

describe('electronBrowsingData.clearAllExcept (FEAT-046)', () => {
  it('sem sites mantidos: apaga cookies, dados e cache num pedido só', async () => {
    const { session, data } = fakeSession([]);
    await data.clearAllExcept([]);
    expect(session.clearData).toHaveBeenCalledOnce();
    const [request] = session.clearData.mock.calls[0] as unknown as [{ dataTypes: string[] }];
    expect(request).toEqual({ dataTypes: request.dataTypes });
    expect(request.dataTypes).toEqual(
      expect.arrayContaining(['cookies', 'localStorage', 'indexedDB', 'cache']),
    );
    expect(session.cookies.get).not.toHaveBeenCalled();
    expect(session.cookies.flushStore).toHaveBeenCalled();
  });

  it('com sites mantidos: poupa cookies e origens deles e apaga o resto', async () => {
    const { session, data } = fakeSession([
      { name: 'fica', domain: '.a.com', path: '/', secure: true },
      { name: 'fica2', domain: 'login.a.com', path: '/', secure: false },
      { name: 'sai', domain: '.b.org', path: '/x', secure: true },
    ]);
    await data.clearAllExcept(['a.com']);

    expect(session.cookies.remove).toHaveBeenCalledOnce();
    expect(session.cookies.remove).toHaveBeenCalledWith('https://b.org/x', 'sai');
    const [request] = session.clearData.mock.calls[0] as unknown as [
      { dataTypes: string[]; excludeOrigins: string[]; origins?: string[] },
    ];
    expect(request.dataTypes).not.toContain('cookies');
    expect(request.dataTypes).toContain('cache');
    expect(request.origins).toBeUndefined();
    expect(request.excludeOrigins).toEqual(
      expect.arrayContaining([
        'https://a.com',
        'http://www.a.com',
        'https://login.a.com',
        'https://mail.a.com',
      ]),
    );
    expect(request.excludeOrigins.some((origin) => origin.includes('b.org'))).toBe(false);
    expect(session.cookies.flushStore).toHaveBeenCalled();
  });
});

describe('electronBrowsingData.cookieSites (FEAT-108)', () => {
  it('junta os cookies por site, sem repetir', async () => {
    const { data } = fakeSession([
      { name: 'a', domain: '.a.com' },
      { name: 'b', domain: 'login.a.com' },
      { name: 'c', domain: 'b.org' },
    ]);
    expect((await data.cookieSites()).sort()).toEqual(['a.com', 'b.org']);
  });
});
