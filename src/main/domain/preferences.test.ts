import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFERENCES, parsePreferences } from './preferences';

const CURRENT = {
  version: 3,
  adblockEnabled: false,
  protectionExceptions: ['a.com'],
  filterUpdatesEnabled: false,
};

describe('parsePreferences', () => {
  it('aceita a versão atual', () => {
    expect(parsePreferences(CURRENT)).toEqual({ status: 'valid', preferences: CURRENT });
  });

  it('descarta sites inválidos da lista de exceções', () => {
    expect(
      parsePreferences({
        ...CURRENT,
        protectionExceptions: ['a.com', 42, 'https://b.com/x', 'a.com'],
      }).preferences.protectionExceptions,
    ).toEqual(['a.com']);
  });

  it.each([{ adblockEnabled: false }, { version: 1, adblockEnabled: false }])(
    'migra as versões 0 e 1 sem perder a escolha: %o',
    (raw) => {
      expect(parsePreferences(raw)).toEqual({
        status: 'migrated',
        preferences: { ...DEFAULT_PREFERENCES, adblockEnabled: false },
      });
    },
  );

  it('migra a versão 2 mantendo os sites liberados', () => {
    expect(
      parsePreferences({ version: 2, adblockEnabled: false, protectionExceptions: ['a.com'] }),
    ).toEqual({
      status: 'migrated',
      preferences: { ...CURRENT, filterUpdatesEnabled: true },
    });
  });

  it.each([
    null,
    [],
    'texto',
    { adblockEnabled: 'sim' },
    { version: 99, adblockEnabled: true },
    { version: 2, adblockEnabled: true },
    { version: 3, adblockEnabled: true, protectionExceptions: 'a.com', filterUpdatesEnabled: true },
    { version: 3, adblockEnabled: true, protectionExceptions: [] },
  ])('volta ao padrão quando o conteúdo é inválido: %o', (raw) => {
    expect(parsePreferences(raw)).toEqual({
      status: 'invalid',
      preferences: DEFAULT_PREFERENCES,
    });
  });
});
