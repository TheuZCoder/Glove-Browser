import { describe, expect, it } from 'vitest';
import {
  MAX_SAVED_TABS,
  MAX_SAVED_WINDOWS,
  parseSavedSession,
  savedWindowOf,
} from './saved-session';

const tab = (
  url: string,
  extra: Partial<{ isNewTab: boolean; active: boolean; pinned: boolean; usedAt: number }> = {},
) => ({
  url,
  title: url,
  isNewTab: false,
  active: false,
  pinned: false,
  usedAt: 0,
  ...extra,
});

describe('savedWindowOf', () => {
  it('a aba fixada volta fixada, e as outras não ganham o campo (FEAT-090)', () => {
    expect(
      savedWindowOf([tab('https://a.example/', { pinned: true }), tab('https://b.example/')]),
    ).toEqual({
      tabs: [
        { url: 'https://a.example/', title: 'https://a.example/', pinned: true, usedOn: 0 },
        { url: 'https://b.example/', title: 'https://b.example/', usedOn: 0 },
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
        { url: 'https://a.example/', title: 'https://a.example/', usedOn: 0 },
        { url: 'https://b.example/', title: 'https://b.example/', usedOn: 0 },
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

describe('dia em que a aba esteve na frente (FEAT-135)', () => {
  const DAY = 86_400_000;

  it('CA-05: grava o dia, não a hora: trocar de aba no mesmo dia não muda a sessão', () => {
    const at = (usedAt: number) =>
      savedWindowOf([tab('https://a.example/', { usedAt })])?.tabs[0]?.usedOn;
    expect(at(20_000 * DAY + 1)).toBe(20_000);
    expect(at(20_000 * DAY + DAY - 1)).toBe(20_000);
    expect(at(20_001 * DAY)).toBe(20_001);
  });

  it('lê o dia salvo e ignora o que não é um dia válido', () => {
    const read = (usedOn: unknown) =>
      parseSavedSession({
        version: 1,
        windows: [{ active: 0, tabs: [{ url: 'https://a.example/', title: 'A', usedOn }] }],
      })[0]?.tabs[0]?.usedOn;
    expect(read(20_000)).toBe(20_000);
    expect(read(undefined)).toBeUndefined();
    for (const bad of [-1, 1.5, '20000', 2_000_000]) expect(read(bad)).toBeUndefined();
  });
});
