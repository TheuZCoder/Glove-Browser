import { describe, expect, it, vi } from 'vitest';
import type { BookmarkNode } from '../../contracts/bookmarks';
import { GloveFailure } from '../domain/glove-failure';
import { DEFAULT_PREFERENCES, type Preferences } from '../domain/preferences';
import type { StoredCustomFilters } from './ports';
import {
  SyncFolder,
  type SyncFolderDependencies,
  type SyncKey,
  type SyncState,
} from './sync-folder';

/** Favoritos na memória, com a mesma interface do SQLite. */
function memoryBookmarks() {
  let nodes: BookmarkNode[] = [];
  let next = 1;
  const insert = (
    parentId: number | null,
    kind: BookmarkNode['kind'],
    title: string,
    url: string | null,
  ) => {
    nodes.push({ id: next, parentId, kind, title, url });
    return next++;
  };
  return {
    list: () => [...nodes],
    add: ({ parentId, title, url }: { parentId: number | null; title: string; url: string }) =>
      insert(parentId, 'bookmark', title, url),
    createFolder: (parentId: number | null, title: string) =>
      insert(parentId, 'folder', title, null),
    remove: (id: number) => {
      const gone = new Set([id]);
      for (let grew = true; grew;) {
        grew = false;
        for (const node of nodes) {
          if (node.parentId !== null && gone.has(node.parentId) && !gone.has(node.id)) {
            gone.add(node.id);
            grew = true;
          }
        }
      }
      nodes = nodes.filter((node) => !gone.has(node.id));
    },
    importTree: () => 0,
  };
}

type FakeKey = SyncKey & { password: string };

/** Uma pasta compartilhada pelos dois "computadores" do teste. */
function sharedFolder() {
  const files = new Map<string, { bytes: Buffer; modifiedAt: number }>();
  let clock = 1;
  return {
    files,
    io: {
      modifiedAt: (path: string) => Promise.resolve(files.get(path)?.modifiedAt ?? null),
      read: (path: string) => Promise.resolve(files.get(path)?.bytes ?? Buffer.alloc(0)),
      write: (path: string, bytes: Buffer) => {
        files.set(path, { bytes, modifiedAt: clock++ });
        return Promise.resolve();
      },
      isFolder: (folder: string) => Promise.resolve(folder === '/sync'),
      join: (folder: string) => `${folder}/glove-sync.glove`,
    },
  };
}

// Cifra de mentira: o "arquivo cifrado" leva a senha junto, e só a mesma senha abre.
const cipher = {
  newKey: (password: string) => Promise.resolve({ password } as FakeKey),
  keyOf: (_file: Buffer, password: string) => Promise.resolve({ password } as FakeKey),
  seal: (plain: Buffer, key: SyncKey) =>
    Buffer.from(JSON.stringify({ password: (key as FakeKey).password, plain: plain.toString() })),
  unseal: (file: Buffer, key: SyncKey) => {
    const { password, plain } = JSON.parse(file.toString()) as { password: string; plain: string };
    if (password !== (key as FakeKey).password) throw new GloveFailure('WRONG_PASSWORD', 'senha');
    return Buffer.from(plain);
  },
  lock: (key: SyncKey) => Promise.resolve((key as FakeKey).password),
  unlock: (locked: string) => Promise.resolve({ password: locked } as FakeKey),
};

function computer(folder: ReturnType<typeof sharedFolder>, preferences: Partial<Preferences> = {}) {
  let current: Preferences = { ...DEFAULT_PREFERENCES, ...preferences };
  let filters: StoredCustomFilters = { rules: '', lists: [] };
  let saved: SyncState | null = null;
  const bookmarks = memoryBookmarks();
  const unseal = vi.fn(cipher.unseal);
  const deps: SyncFolderDependencies = {
    bookmarks: () => bookmarks,
    store: {
      preferences: { load: vi.fn(), save: vi.fn(() => Promise.resolve()) },
      current: () => current,
      remember: (next) => (current = next),
      logger: { warn: vi.fn(), error: vi.fn() },
    },
    customFilters: {
      stored: () => filters,
      restore: (raw) => {
        filters = raw as StoredCustomFilters;
        return Promise.resolve(filters);
      },
    },
    now: () => new Date('2026-11-29T12:00:00Z'),
    files: folder.io,
    cipher: { ...cipher, unseal },
    state: {
      load: () => saved,
      save: (state) => {
        saved = state;
        return Promise.resolve();
      },
    },
    hash: (text) => text,
    publish: vi.fn(),
    logger: { warn: vi.fn(), error: vi.fn() },
  };
  const sync = new SyncFolder(deps);
  sync.load();
  return {
    sync,
    bookmarks,
    unseal,
    preferences: () => current,
    setPreferences: (next: Preferences) => (current = next),
    setFilters: (f: StoredCustomFilters) => (filters = f),
    filters: () => filters,
  };
}

const urls = (bookmarks: ReturnType<typeof memoryBookmarks>) =>
  bookmarks
    .list()
    .flatMap((node) => (node.url ? [node.url] : []))
    .sort();

describe('pasta de sincronização', () => {
  it('o segundo computador recebe as configurações do primeiro e os favoritos se juntam', async () => {
    const folder = sharedFolder();
    const a = computer(folder, { adblockEnabled: false });
    a.bookmarks.add({
      parentId: a.bookmarks.createFolder(null, 'Trabalho'),
      title: 'Docs',
      url: 'https://docs.example/',
    });
    a.setFilters({ rules: '||a.example^', lists: [] });
    await a.sync.enable('/sync', 'senha-comum-1');
    expect(folder.files.size).toBe(1);

    const b = computer(folder);
    b.bookmarks.add({ parentId: null, title: 'B', url: 'https://b.example/' });
    const status = await b.sync.enable('/sync', 'senha-comum-1');
    expect(status).toMatchObject({ folder: '/sync', problem: null });
    expect(b.preferences().adblockEnabled).toBe(false);
    expect(b.filters().rules).toBe('||a.example^');
    expect(urls(b.bookmarks)).toEqual(['https://b.example/', 'https://docs.example/']);
    expect(b.bookmarks.list().find((node) => node.url === 'https://docs.example/')?.parentId).toBe(
      b.bookmarks.list().find((node) => node.title === 'Trabalho')?.id,
    );

    await a.sync.sync();
    expect(urls(a.bookmarks)).toEqual(['https://b.example/', 'https://docs.example/']);
  });

  it('apagar num computador apaga no outro; sem mudança, não decifra nada', async () => {
    const folder = sharedFolder();
    const a = computer(folder);
    a.bookmarks.add({ parentId: null, title: 'X', url: 'https://x.example/' });
    await a.sync.enable('/sync', 'senha-comum-1');
    const b = computer(folder);
    await b.sync.enable('/sync', 'senha-comum-1');
    expect(urls(b.bookmarks)).toEqual(['https://x.example/']);

    const x = b.bookmarks.list().find((node) => node.url === 'https://x.example/');
    b.bookmarks.remove(x?.id ?? 0);
    await b.sync.sync();
    await a.sync.sync();
    expect(urls(a.bookmarks)).toEqual([]);

    a.unseal.mockClear();
    await a.sync.sync();
    expect(a.unseal).not.toHaveBeenCalled();
  });

  it('a configuração mudada só de um lado vai para o outro; mudada dos dois, vale a daqui', async () => {
    const folder = sharedFolder();
    const a = computer(folder);
    await a.sync.enable('/sync', 'senha-comum-1');
    const b = computer(folder);
    await b.sync.enable('/sync', 'senha-comum-1');

    // Só A mudou.
    a.setPreferences({ ...a.preferences(), restoreSession: true });
    await a.sync.sync();
    await b.sync.sync();
    expect(b.preferences().restoreSession).toBe(true);

    // Os dois mudaram: cada um fica com a sua até um deles gravar por último.
    a.setPreferences({ ...a.preferences(), spellcheck: true });
    b.setPreferences({ ...b.preferences(), batterySaver: false });
    await a.sync.sync();
    await b.sync.sync();
    expect(b.preferences().spellcheck).toBe(false);
    expect(b.preferences().batterySaver).toBe(false);
  });

  it('senha errada não liga a pasta; arquivo com outra senha vira aviso', async () => {
    const folder = sharedFolder();
    const a = computer(folder);
    await a.sync.enable('/sync', 'senha-comum-1');
    const b = computer(folder);
    await expect(b.sync.enable('/sync', 'outra-senha-2')).rejects.toMatchObject({
      code: 'WRONG_PASSWORD',
    });
    expect(b.sync.status().folder).toBeNull();
    await expect(b.sync.enable('/nao-existe', 'senha-comum-1')).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });

    // Alguém recriou o arquivo com outra senha.
    await folder.io.write(
      '/sync/glove-sync.glove',
      cipher.seal(Buffer.from('{}'), { password: 'nova' } as FakeKey),
    );
    await a.sync.sync();
    expect(a.sync.status().problem).toBe('password-changed');

    expect(await a.sync.disable()).toEqual({ folder: null, lastSyncAt: null, problem: null });
  });
});
