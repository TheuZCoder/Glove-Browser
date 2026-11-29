import { promises as fs } from 'node:fs';
import { dialog, type BrowserWindow } from 'electron';
import { GloveFailure } from '../../domain/glove-failure';
import { seal, unseal } from '../backup/sealed-file';

/** Cinco listas grandes e os favoritos cabem com folga; mais que isto não é um backup. */
const MAX_BACKUP_BYTES = 64 * 1024 * 1024;
const BACKUP_FILTER = { name: 'Backup do Glove', extensions: ['glove'] };

/** Cifra o texto e grava no lugar que o usuário escolher (FEAT-111). `false` se cancelou. */
export async function saveBackupFile(
  window: BrowserWindow,
  { text, password, defaultName }: { text: string; password: string; defaultName: string },
): Promise<boolean> {
  const choice = await dialog.showSaveDialog(window, {
    defaultPath: defaultName,
    filters: [BACKUP_FILTER],
  });
  if (choice.canceled || !choice.filePath) return false;
  const sealed = await seal(Buffer.from(text, 'utf8'), password);
  await fs.writeFile(choice.filePath, sealed);
  return true;
}

/** Lê e decifra o backup escolhido pelo usuário. `null` se cancelou. */
export async function openBackupFile(
  window: BrowserWindow,
  password: string,
): Promise<string | null> {
  const choice = await dialog.showOpenDialog(window, {
    properties: ['openFile'],
    filters: [BACKUP_FILTER],
  });
  const [path] = choice.filePaths;
  if (choice.canceled || path === undefined) return null;
  const { size } = await fs.stat(path);
  if (size > MAX_BACKUP_BYTES) {
    throw new GloveFailure('INVALID_INPUT', 'O arquivo é grande demais para ser um backup.');
  }
  return (await unseal(await fs.readFile(path), password)).toString('utf8');
}
