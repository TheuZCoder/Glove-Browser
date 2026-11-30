import { DangerIndex } from '../../domain/dangerous-sites/danger-index';
import { DANGER_LISTS } from '../../domain/dangerous-sites/danger-sources';
import { downloadText } from './download-text';
import type { LoadedEngine } from './engine-source';
import { writeAtomically } from './engine-files';

/** Hoje ~13 MB juntas; o teto deixa crescer sem aceitar um arquivo qualquer. */
const MAX_DANGER_LIST_BYTES = 64 * 1024 * 1024;
/** Menos que isso é uma página de erro ou uma lista quebrada: fica a anterior. */
const MIN_DANGER_ENTRIES = 1000;

/** Baixa as duas listas, monta o índice e guarda no perfil. */
export async function downloadDangerIndex(
  cachePath: string,
  download: (url: string) => Promise<string> = (url) =>
    downloadText(url, fetch, MAX_DANGER_LIST_BYTES),
): Promise<LoadedEngine<DangerIndex>> {
  const lists = await Promise.all(DANGER_LISTS.map(download));
  const index = DangerIndex.fromLists(lists);
  if (index.size < MIN_DANGER_ENTRIES) throw new Error('Listas de sites perigosos vazias.');
  await writeAtomically(cachePath, index.toBytes());
  return { engine: index, updatedAt: Date.now() };
}
