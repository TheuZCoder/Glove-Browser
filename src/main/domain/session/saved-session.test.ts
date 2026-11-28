import { describe, expect, it } from 'vitest';
import {
  MAX_SAVED_TABS,
  MAX_SAVED_WINDOWS,
  parseSavedSession,
  savedWindowOf,
} from './saved-session';

const tab = (
  url: string,
  extra: Partial<{ isNewTab: boolean; active: boolean; pinned: boolean }> = {},
) => ({
  url,
  title: url,
  isNewTab: false,
  active: false,
  pinned: false,
  ...extra,
});

describe('savedWindowOf', () => {
  it('a aba fixada volta fixada, e as outras não ganham o campo (FEAT-090)', () => {
    expect(
      savedWindowOf([tab('https://a.example/', { pinned: true }), tab('https://b.example/')]),
    ).toEqual({
      tabs: [
        { url: 'https://a.example/', title: 'https://a.example/', pinned: true },
        { url: 'https://b.example/', title: 'https://b.example/' },
      ],
      active: 0,
    });
  });

  it('guarda só páginas web e mantém a aba da frente', () => {
    expect(
      savedWindowOf([
        tab('https://a.example/'),
        tab('', { isNewTab: true }),
        tab('https://b.example/', { active: true }),
        tab('file:///etc/passwd'),
      ]),
    ).toEqual({
      tabs: [
        { url: 'https://a.example/', title: 'https://a.example/' },
        { url: 'https://b.example/', title: 'https://b.example/' },
      ],
      active: 1,
    });
  });

  it('com a nova guia na frente, fica a página antes dela', () => {
    expect(
      savedWindowOf([
        tab('https://a.example/'),
        tab('https://b.example/'),
        tab('', { isNewTab: true, active: true }),
      ])?.active,
    ).toBe(1);
  });

  it('sem página web, não há o que guardar', () => {
    expect(savedWindowOf([tab('', { isNewTab: true, active: true })])).toBeNull();
  });
});

describe('parseSavedSession: abas fixadas (FEAT-090)', () => {
  it('só `pinned: true` fixa a aba', () => {
    const windows = parseSavedSession({
      version: 1,
      windows: [
        {
          active: 0,
          tabs: [
            { url: 'https://a.example/', title: 'A', pinned: true },
            { url: 'https://b.example/', title: 'B', pinned: 'sim' },
          ],
        },
      ],
    });
    expect(windows[0]?.tabs).toEqual([
      { url: 'https://a.example/', title: 'A', pinned: true },
      { url: 'https://b.example/', title: 'B' },
    ]);
  });
});

describe('parseSavedSession', () => {
  it('lê o que foi salvo', () => {
    const windows = [{ tabs: [{ url: 'https://a.example/', title: 'A' }], active: 0 }];
    expect(parseSavedSession({ version: 1, windows })).toEqual(windows);
  });

  it.each([null, 'texto', { version: 2, windows: [] }, { version: 1, windows: 'x' }])(
    'arquivo estragado vira nenhuma janela: %o',
    (raw) => {
      expect(parseSavedSession(raw)).toEqual([]);
    },
  );

  it('descarta abas inválidas, corrige a aba da frente e respeita os limites', () => {
    const many = Array.from({ length: MAX_SAVED_TABS + 5 }, (_, index) => ({
      url: `https://a.example/${String(index)}`,
      title: 'x',
    }));
    const windows = parseSavedSession({
      version: 1,
      windows: [
        {
          tabs: [{ url: 'javascript:alert(1)' }, { url: 'https://a.example/', title: 7 }],
          active: 9,
        },
        { tabs: [], active: 0 },
        ...Array.from({ length: MAX_SAVED_WINDOWS + 3 }, () => ({ tabs: many, active: 0 })),
      ],
    });
    expect(windows[0]).toEqual({ tabs: [{ url: 'https://a.example/', title: '' }], active: 0 });
    expect(windows).toHaveLength(MAX_SAVED_WINDOWS - 1);
    expect(windows[1]?.tabs).toHaveLength(MAX_SAVED_TABS);
  });
});
