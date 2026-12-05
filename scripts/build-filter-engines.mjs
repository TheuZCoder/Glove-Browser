// Gera as listas de filtros embutidas no instalador (FEAT-003, D-05).
// Uso: `npm run filters:build`. Saída: resources/filters/ (fora do Git; ~14 MB).
// Precisa de rede. Os motores têm de ser gerados com a mesma versão do Ghostery que o app usa:
// um motor de outra versão é recusado na carga e o app cai para o download.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { adsAndTrackingLists, FiltersEngine, fullLists } from '@ghostery/adblocker-electron';
// Lidos direto do código do app (o Node só apaga os tipos): o índice de sites perigosos do
// instalador sai igual ao que o app monta (FEAT-119, ADR-0021).
import { DangerIndex } from '../src/main/domain/dangerous-sites/danger-index.ts';
import {
  DANGER_INDEX_FILE,
  DANGER_LISTS,
} from '../src/main/domain/dangerous-sites/danger-sources.ts';

const OUTPUT = join(fileURLToPath(new URL('..', import.meta.url)), 'resources', 'filters');

// Mesmas listas e configuração de `src/main/infrastructure/blocker/ghostery-blocker.ts`.
const TRACKER_LISTS = adsAndTrackingLists.filter((url) =>
  /\/(easyprivacy|privacy)\.txt$/.test(url),
);
const TRACKER_ENGINE_CONFIG = { loadCosmeticFilters: false, loadCSPFilters: false };
// Mesmas listas de `src/main/infrastructure/blocker/filter-lists.ts`: anúncios, rastreadores e
// avisos de cookies (FEAT-079).
const MAIN_LISTS = [
  ...adsAndTrackingLists,
  ...fullLists.filter((url) => url.endsWith('/annoyances-cookies.txt')),
];

async function fetchList(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

const [engine, trackerEngine, dangerLists] = await Promise.all([
  FiltersEngine.fromLists(fetchList, MAIN_LISTS),
  FiltersEngine.fromLists(fetchList, TRACKER_LISTS, TRACKER_ENGINE_CONFIG),
  Promise.all(DANGER_LISTS.map(async (url) => (await fetchList(url)).text())),
]);

await mkdir(OUTPUT, { recursive: true });
await writeFile(join(OUTPUT, 'adblock-engine.bin'), engine.serialize());
await writeFile(join(OUTPUT, 'tracker-engine.bin'), trackerEngine.serialize());
await writeFile(join(OUTPUT, DANGER_INDEX_FILE), DangerIndex.fromLists(dangerLists).toBytes());
await writeFile(
  join(OUTPUT, 'filters.json'),
  `${JSON.stringify({ builtAt: new Date().toISOString(), lists: MAIN_LISTS }, null, 2)}\n`,
);
console.warn(`Listas de filtros geradas em ${OUTPUT}`);
