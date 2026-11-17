import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFERENCES, parsePreferences } from './preferences';

const CURRENT = {
  version: 6,
  adblockEnabled: false,
  protectionExceptions: ['a.com'],
  filterUpdatesEnabled: false,
  blockThirdPartyCookies: false,
  sitePermissions: { 'a.com': { camera: 'allow' } },
  resourceProfile: 'economy',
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
      preferences: {
        ...CURRENT,
        filterUpdatesEnabled: true,
        blockThirdPartyCookies: true,
        sitePermissions: {},
        resourceProfile: 'balanced',
      },
    });
  });

  it('migra a versão 3 mantendo a escolha sobre as listas', () => {
    const version3 = {
      version: 3,
      adblockEnabled: false,
      protectionExceptions: ['a.com'],
      filterUpdatesEnabled: false,
    };
    expect(parsePreferences(version3)).toEqual({
      status: 'migrated',
      preferences: {
        ...CURRENT,
        blockThirdPartyCookies: true,
        sitePermissions: {},
        resourceProfile: 'balanced',
      },
    });
  });

  it('migra a versão 4 sem permissões lembradas e descarta as inválidas da versão 5', () => {
    // Um arquivo da versão 4 não tinha o campo; se tiver, é ignorado.
    expect(parsePreferences({ ...CURRENT, version: 4 })).toEqual({
      status: 'migrated',
      preferences: { ...CURRENT, sitePermissions: {}, resourceProfile: 'balanced' },
    });
    expect(
      parsePreferences({ ...CURRENT, sitePermissions: { 'a.com': { camera: 'talvez' } } })
        .preferences.sitePermissions,
    ).toEqual({});
  });

  it('migra a versão 5 para o perfil de recursos padrão', () => {
    expect(parsePreferences({ ...CURRENT, version: 5 })).toEqual({
      status: 'migrated',
      preferences: { ...CURRENT, resourceProfile: 'balanced' },
    });
  });

  it.each([
    null,
    [],
    'texto',
    { adblockEnabled: 'sim' },
    { version: 99, adblockEnabled: true },
    { version: '5', adblockEnabled: true },
    { version: 2, adblockEnabled: true },
    { ...CURRENT, protectionExceptions: 'a.com' },
    { ...CURRENT, filterUpdatesEnabled: undefined },
    { ...CURRENT, blockThirdPartyCookies: 'sim' },
    { ...CURRENT, resourceProfile: 'turbo' },
  ])('volta ao padrão quando o conteúdo é inválido: %o', (raw) => {
    expect(parsePreferences(raw)).toEqual({
      status: 'invalid',
      preferences: DEFAULT_PREFERENCES,
    });
  });
});
