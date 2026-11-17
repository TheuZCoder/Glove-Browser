import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFERENCES, parsePreferences } from './preferences';

describe('parsePreferences', () => {
  it('aceita a versão atual', () => {
    expect(
      parsePreferences({ version: 2, adblockEnabled: false, protectionExceptions: ['a.com'] }),
    ).toEqual({
      status: 'valid',
      preferences: { version: 2, adblockEnabled: false, protectionExceptions: ['a.com'] },
    });
  });

  it('descarta sites inválidos da lista de exceções', () => {
    expect(
      parsePreferences({
        version: 2,
        adblockEnabled: true,
        protectionExceptions: ['a.com', 42, 'https://b.com/x', 'a.com'],
      }).preferences.protectionExceptions,
    ).toEqual(['a.com']);
  });

  it.each([{ adblockEnabled: false }, { version: 1, adblockEnabled: false }])(
    'migra versões anteriores sem perder a escolha: %o',
    (raw) => {
      expect(parsePreferences(raw)).toEqual({
        status: 'migrated',
        preferences: { version: 2, adblockEnabled: false, protectionExceptions: [] },
      });
    },
  );

  it.each([
    null,
    [],
    'texto',
    { adblockEnabled: 'sim' },
    { version: 99, adblockEnabled: true },
    { version: 2, adblockEnabled: true },
    { version: 2, adblockEnabled: true, protectionExceptions: 'a.com' },
  ])('volta ao padrão quando o conteúdo é inválido: %o', (raw) => {
    expect(parsePreferences(raw)).toEqual({
      status: 'invalid',
      preferences: DEFAULT_PREFERENCES,
    });
  });
});
