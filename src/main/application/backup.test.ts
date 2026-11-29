import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFERENCES, type Preferences } from '../domain/preferences';
import { collectBackup, RESTORED_FOLDER, restoreBackup, type BackupDependencies } from './backup';
import type { StoredCustomFilters } from './ports';

function setup(preferences: Preferences = DEFAULT_PREFERENCES) {
  let current = preferences;
  let filters: StoredCustomFilters = { rules: '||regra.example^', lists: [] };
  const deps = {
    bookmarks: {
      list: vi.fn(() => [
        { id: 1, parentId: null, kind: 'folder' as const, title: 'Trabalho', url: null },
        {
          id: 2,
          parentId: 1,
          kind: 'bookmark' as const,
          title: 'Docs',
          url: 'https://docs.example/',
        },
      ]),
      importTree: vi.fn(() => 2),
    },
    store: {
      preferences: { load: vi.fn(), save: vi.fn(() => Promise.resolve()) },
      current: () => current,
      remember: (next: Preferences) => (current = next),
      logger: { warn: vi.fn(), error: vi.fn() },
    },
    customFilters: {
      stored: () => filters,
      restore: vi.fn((raw: unknown) => {
        filters = raw as StoredCustomFilters;
        return Promise.resolve(filters);
      }),
    },
    now: () => new Date('2026-11-29T12:00:00Z'),
  } satisfies BackupDependencies;
  return { deps, current: () => current };
}

describe('backup', () => {
  it('leva favoritos, preferências e regras, e volta tudo ao restaurar', async () => {
    const source = setup({
      ...DEFAULT_PREFERENCES,
      adblockEnabled: false,
      vaultSites: ['banco.example'],
    });
    const text = collectBackup(source.deps);
    expect(text).not.toContain('history');

    const target = setup();
    const result = await restoreBackup(target.deps, text);
    expect(result).toEqual({ bookmarks: 2, rules: 1, lists: 0 });
    expect(target.current().adblockEnabled).toBe(false);
    expect(target.current().vaultSites).toEqual(['banco.example']);
    expect(target.deps.store.preferences.save).toHaveBeenCalledOnce();
    expect(target.deps.bookmarks.importTree).toHaveBeenCalledWith(RESTORED_FOLDER, [
      {
        kind: 'folder',
        title: 'Trabalho',
        children: [{ kind: 'bookmark', title: 'Docs', url: 'https://docs.example/' }],
      },
    ]);
  });

  it('preferências ruins não gravam nada', async () => {
    const target = setup();
    const text = JSON.stringify({
      ...(JSON.parse(collectBackup(target.deps)) as object),
      preferences: { version: 999 },
    });
    await expect(restoreBackup(target.deps, text)).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(target.deps.customFilters.restore).not.toHaveBeenCalled();
    expect(target.deps.store.preferences.save).not.toHaveBeenCalled();
    expect(target.deps.bookmarks.importTree).not.toHaveBeenCalled();
  });

  it('recusa um texto que não é backup', async () => {
    await expect(restoreBackup(setup().deps, '[]')).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
  });
});
