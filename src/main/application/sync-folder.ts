import type { SyncProblem, SyncStatus } from '../../contracts/sync';
import { parseBackupContents } from '../domain/backup/backup-contents';
import { parseBookmarksHtml } from '../domain/bookmarks/netscape-html';
import { GloveFailure } from '../domain/glove-failure';
import { parsePreferences } from '../domain/preferences';
import {
  entriesOfNodes,
  entriesOfTree,
  mergeBookmarks,
  type BookmarkEntry,
} from '../domain/sync/bookmark-merge';
import { canonicalJson } from '../domain/sync/canonical-json';
import { collectBackup, type BackupDependencies } from './backup';
import type { BookmarkRepository, Logger } from './ports';
import { savePreferences } from './save-preferences';

/** O que ficou combinado na última sincronização: a base da junção de três lados. */
export type SyncBase = { bookmarks: string[]; preferences: string; filters: string };

/** Guardado no perfil; a chave vai fechada pelo cofre de senhas do sistema. */
export type SyncState = {
  folder: string;
  lockedKey: string;
  base: SyncBase | null;
  /** Data de modificação do arquivo da pasta quando o Glove o leu ou gravou por último. */
  seenModifiedAt: number | null;
  lastSyncAt: string | null;
};

/** Chave do arquivo, já derivada da senha; só o adaptador sabe o que há dentro. */
export type SyncKey = { readonly brand: 'sync-key' };

export type SyncFolderDependencies = Omit<BackupDependencies, 'bookmarks'> & {
  bookmarks: () => Pick<
    BookmarkRepository,
    'list' | 'importTree' | 'add' | 'createFolder' | 'remove'
  > | null;
  files: {
    /** ms, ou `null` se o arquivo não existe. */
    modifiedAt(path: string): Promise<number | null>;
    read(path: string): Promise<Buffer>;
    /** Grava num temporário e renomeia. */
    write(path: string, bytes: Buffer): Promise<void>;
    isFolder(path: string): Promise<boolean>;
    join(folder: string): string;
  };
  cipher: {
    newKey(password: string): Promise<SyncKey>;
    keyOf(file: Buffer, password: string): Promise<SyncKey>;
    seal(plain: Buffer, key: SyncKey): Buffer;
    unseal(file: Buffer, key: SyncKey): Buffer;
    /** Fecha a chave no cofre do sistema; recusa com erro se o cofre não existe. */
    lock(key: SyncKey): Promise<string>;
    unlock(locked: string): Promise<SyncKey>;
  };
  state: { load(): SyncState | null; save(state: SyncState | null): Promise<void> };
  hash: (text: string) => string;
  publish: () => void;
  logger: Logger;
};

type Snapshot = {
  bookmarks: Map<string, BookmarkEntry>;
  preferences: unknown;
  filters: unknown;
};

/**
 * Pasta de sincronização (FEAT-112, ADR-0020). O usuário escolhe uma pasta que ele já
 * sincroniza; o Glove grava nela o mesmo arquivo cifrado do backup e junta o que vier do outro
 * computador. Nada vai à rede pelo Glove.
 */
export class SyncFolder {
  private state: SyncState | null = null;
  private problem: SyncProblem | null = null;
  private running: Promise<void> | null = null;

  constructor(private readonly deps: SyncFolderDependencies) {}

  /** Lê o estado guardado. Não abre a pasta: isso fica para `sync`. */
  load(): void {
    this.state = this.deps.state.load();
  }

  status(): SyncStatus {
    return {
      folder: this.state?.folder ?? null,
      lastSyncAt: this.state?.lastSyncAt ?? null,
      problem: this.state ? this.problem : null,
    };
  }

  /**
   * Liga a pasta. Se ela já tem o arquivo de outro computador, a senha tem de abri-lo; as
   * configurações e regras dele valem aqui, e os favoritos dos dois lados se juntam.
   */
  async enable(folder: string, password: string): Promise<SyncStatus> {
    const { files, cipher } = this.deps;
    if (!(await files.isFolder(folder))) {
      throw new GloveFailure('INVALID_INPUT', 'Essa pasta não existe.');
    }
    const path = files.join(folder);
    const existing = (await files.modifiedAt(path)) === null ? null : await files.read(path);
    const key = existing ? await cipher.keyOf(existing, password) : await cipher.newKey(password);
    if (existing) cipher.unseal(existing, key);
    this.state = {
      folder,
      lockedKey: await cipher.lock(key),
      base: null,
      seenModifiedAt: null,
      lastSyncAt: null,
    };
    this.problem = null;
    await this.deps.state.save(this.state);
    await this.sync();
    return this.status();
  }

  async disable(): Promise<SyncStatus> {
    this.state = null;
    this.problem = null;
    await this.deps.state.save(null);
    return this.status();
  }

  /** Junta com a pasta. Uma por vez; sem nada novo dos dois lados, não decifra nada. */
  sync(): Promise<void> {
    this.running ??= this.syncOnce().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async syncOnce(): Promise<void> {
    const state = this.state;
    const bookmarks = this.deps.bookmarks();
    if (!state || !bookmarks) return;
    const path = this.deps.files.join(state.folder);
    try {
      const modifiedAt = await this.deps.files.modifiedAt(path);
      const local = this.snapshot(bookmarks);
      if (state.base && modifiedAt === state.seenModifiedAt && this.sameAsBase(local, state.base)) {
        return;
      }
      const key = await this.unlock(state);
      const remote =
        modifiedAt === null ? null : this.remoteSnapshot(await this.deps.files.read(path), key);
      const base = await this.merge(bookmarks, local, remote, state.base);
      const after = this.snapshot(bookmarks);
      const text = collectBackup({ ...this.deps, bookmarks });
      const changed = !remote || !this.sameAsBase(remote, this.baseOf(after));
      if (changed) await this.deps.files.write(path, this.deps.cipher.seal(Buffer.from(text), key));
      this.state = {
        ...state,
        base,
        seenModifiedAt: await this.deps.files.modifiedAt(path),
        lastSyncAt: this.deps.now().toISOString(),
      };
      this.problem = null;
      await this.deps.state.save(this.state);
    } catch (error) {
      this.problem = problemOf(error);
      this.deps.logger.warn('Glove: a pasta de sincronização não sincronizou.', this.problem);
    }
    this.deps.publish();
  }

  private async unlock(state: SyncState): Promise<SyncKey> {
    try {
      return await this.deps.cipher.unlock(state.lockedKey);
    } catch {
      throw new SyncError('locked');
    }
  }

  private snapshot(bookmarks: Pick<BookmarkRepository, 'list'>): Snapshot {
    return {
      bookmarks: entriesOfNodes(bookmarks.list()),
      preferences: this.deps.store.current(),
      filters: this.deps.customFilters.stored(),
    };
  }

  private remoteSnapshot(file: Buffer, key: SyncKey): Snapshot {
    const contents = parseBackupContents(this.deps.cipher.unseal(file, key).toString('utf8'));
    const tree = contents ? parseBookmarksHtml(contents.bookmarksHtml) : null;
    if (!contents || !tree?.ok) throw new SyncError('unreadable');
    return {
      bookmarks: entriesOfTree(tree.items),
      preferences: contents.preferences,
      filters: contents.customFilters,
    };
  }

  private baseOf({ bookmarks, preferences, filters }: Snapshot): SyncBase {
    return {
      bookmarks: [...bookmarks.keys()].sort(),
      preferences: this.deps.hash(canonicalJson(preferences)),
      filters: this.deps.hash(canonicalJson(filters)),
    };
  }

  private sameAsBase(snapshot: Snapshot, base: SyncBase): boolean {
    return canonicalJson(this.baseOf(snapshot)) === canonicalJson(base);
  }

  /** Aplica aqui o que veio de lá e devolve a base nova. */
  private async merge(
    bookmarks: NonNullable<ReturnType<SyncFolderDependencies['bookmarks']>>,
    local: Snapshot,
    remote: Snapshot | null,
    base: SyncBase | null,
  ): Promise<SyncBase> {
    if (remote) {
      const merge = mergeBookmarks(local.bookmarks, remote.bookmarks, new Set(base?.bookmarks));
      applyBookmarks(bookmarks, local, merge);
      await this.takeRemoteIfOnlyThere(local, remote, base);
    }
    return this.baseOf(this.snapshot(bookmarks));
  }

  /**
   * Configurações e regras vão inteiras: valem as de lá quando só lá mudaram, ou na primeira
   * vez. Se os dois lados mudaram desde a última vez, vale o deste computador, que está em uso.
   */
  private async takeRemoteIfOnlyThere(local: Snapshot, remote: Snapshot, base: SyncBase | null) {
    const { hash, store, customFilters } = this.deps;
    const localPreferences = hash(canonicalJson(local.preferences));
    const remotePreferences = hash(canonicalJson(remote.preferences));
    if (
      remotePreferences !== localPreferences &&
      (!base || localPreferences === base.preferences)
    ) {
      const parsed = parsePreferences(remote.preferences);
      if (parsed.status !== 'invalid') await savePreferences(store, parsed.preferences);
    }
    const localFilters = hash(canonicalJson(local.filters));
    const remoteFilters = hash(canonicalJson(remote.filters));
    if (remoteFilters !== localFilters && (!base || localFilters === base.filters)) {
      await customFilters.restore(remote.filters);
    }
  }
}

class SyncError extends Error {
  constructor(readonly problem: SyncProblem) {
    super(problem);
  }
}

function problemOf(error: unknown): SyncProblem {
  if (error instanceof SyncError) return error.problem;
  if (error instanceof GloveFailure && error.code === 'WRONG_PASSWORD') return 'password-changed';
  return 'unreadable';
}

type LocalEntries = Map<string, BookmarkEntry & { ids?: number[] }>;

/** O id de cada pasta daqui, pelo caminho, sem as que vão sair. */
function localFolders(entries: LocalEntries, removed: ReadonlySet<string>): Map<string, number> {
  const folders = new Map<string, number>();
  for (const [key, entry] of entries) {
    const id = entry.ids?.[0];
    if (entry.kind === 'folder' && id !== undefined && !removed.has(key)) {
      folders.set(JSON.stringify(entry.path), id);
    }
  }
  return folders;
}

/** Cria as pastas e os favoritos que vieram de lá e tira os que lá foram apagados. */
function applyBookmarks(
  bookmarks: Pick<BookmarkRepository, 'add' | 'createFolder' | 'remove'>,
  local: Snapshot,
  { add, remove }: ReturnType<typeof mergeBookmarks>,
): void {
  const entries = local.bookmarks as LocalEntries;
  for (const key of remove) for (const id of entries.get(key)?.ids ?? []) bookmarks.remove(id);
  const folders = localFolders(entries, new Set(remove));
  const parentOf = (path: readonly string[]) => folders.get(JSON.stringify(path)) ?? null;
  for (const entry of add) {
    if (entry.kind === 'folder') {
      const id = bookmarks.createFolder(parentOf(entry.path.slice(0, -1)), entry.title);
      if (id !== null) folders.set(JSON.stringify(entry.path), id);
    } else if (entry.url !== null) {
      bookmarks.add({ parentId: parentOf(entry.path), title: entry.title, url: entry.url });
    }
  }
}
