import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFERENCES, parsePreferences } from './preferences';

describe('parsePreferences', () => {
  it('aceita a versão atual', () => {
    expect(parsePreferences({ version: 1, adblockEnabled: false })).toEqual({
      status: 'valid',
      preferences: { version: 1, adblockEnabled: false },
    });
  });

  it('migra o arquivo do MVP 0.1, que não tinha versão', () => {
    expect(parsePreferences({ adblockEnabled: false })).toEqual({
      status: 'migrated',
      preferences: { version: 1, adblockEnabled: false },
    });
  });

  it.each([null, [], 'texto', { adblockEnabled: 'sim' }, { version: 99, adblockEnabled: true }])(
    'volta ao padrão quando o conteúdo é inválido: %o',
    (raw) => {
      expect(parsePreferences(raw)).toEqual({
        status: 'invalid',
        preferences: DEFAULT_PREFERENCES,
      });
    },
  );
});
