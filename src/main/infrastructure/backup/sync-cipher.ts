import { safeStorage } from 'electron';
import type { SyncFolderDependencies, SyncKey } from '../../application/sync-folder';
import { GloveFailure } from '../../domain/glove-failure';
import { newSealKey, sealKeyOf, sealWith, unsealWith, type SealKey } from './sealed-file';

type Locked = { key: string; salt: string; cost: SealKey['cost'] };

const asSealKey = (key: SyncKey) => key as unknown as SealKey;
const asSyncKey = (key: SealKey) => key as unknown as SyncKey;

/** O cofre de senhas do sistema é fraco no Linux sem chaveiro: lá a chave nem é guardada. */
async function canLock(): Promise<boolean> {
  if (!(await safeStorage.isAsyncEncryptionAvailable())) return false;
  return process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text';
}

/**
 * A cifra da pasta de sincronização (FEAT-112): a mesma do backup, com a chave derivada uma vez
 * e guardada fechada pelo cofre de senhas do sistema (DPAPI, Keychain, chaveiro do Linux).
 * `plainKeyForTests` só vale no E2E, que roda sem chaveiro.
 */
export function syncCipher(plainKeyForTests: boolean): SyncFolderDependencies['cipher'] {
  return {
    newKey: async (password) => asSyncKey(await newSealKey(password)),
    keyOf: async (file, password) => asSyncKey(await sealKeyOf(file, password)),
    seal: (plain, key) => sealWith(plain, asSealKey(key)),
    unseal: (file, key) => unsealWith(file, asSealKey(key)),
    lock: async (syncKey) => {
      const { key, salt, cost } = asSealKey(syncKey);
      const text = JSON.stringify({
        key: key.toString('base64'),
        salt: salt.toString('base64'),
        cost,
      } satisfies Locked);
      if (plainKeyForTests) return `plain:${text}`;
      if (!(await canLock())) {
        throw new GloveFailure(
          'INVALID_INPUT',
          'Este sistema não tem um cofre de senhas para guardar a chave da sincronização.',
        );
      }
      return (await safeStorage.encryptStringAsync(text)).toString('base64');
    },
    unlock: async (locked) => {
      const text =
        plainKeyForTests && locked.startsWith('plain:')
          ? locked.slice('plain:'.length)
          : (await safeStorage.decryptStringAsync(Buffer.from(locked, 'base64'))).result;
      const { key, salt, cost } = JSON.parse(text) as Locked;
      return asSyncKey({
        key: Buffer.from(key, 'base64'),
        salt: Buffer.from(salt, 'base64'),
        cost,
      });
    },
  };
}
