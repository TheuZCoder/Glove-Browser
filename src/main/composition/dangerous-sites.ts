import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { app, type Session } from 'electron';
import { DangerousSitesService } from '../application/dangerous-sites-service';
import type { Logger } from '../application/ports';
import { DangerIndex } from '../domain/dangerous-sites/danger-index';
import { DANGER_INDEX_FILE } from '../domain/dangerous-sites/danger-sources';
import { downloadDangerIndex } from '../infrastructure/blocker/danger-lists';
import { bundledEngine, cachedEngine } from '../infrastructure/blocker/engine-files';
import { loadEngine } from '../infrastructure/blocker/engine-source';
import { requestGateOf, type RequestInspector } from '../infrastructure/electron/request-gate';
import { testDangerList } from './test-switches';

export type DangerousSitesDependencies = {
  logger: Logger;
  updatesEnabled: () => boolean;
  /** Pasta das listas embutidas no instalador (FEAT-003). */
  bundledDirectory: string;
};

/** No E2E, a lista é um arquivo de texto do teste, e nada é baixado. */
function testSources(path: string) {
  const read = async () => ({
    engine: DangerIndex.fromLists([await fs.readFile(path, 'utf8')]),
    updatedAt: Date.now(),
  });
  return { load: read, download: read };
}

/** Sites de golpe e malware (FEAT-119) em todas as sessões de navegação. */
export function createDangerousSites({
  logger,
  updatesEnabled,
  bundledDirectory,
}: DangerousSitesDependencies) {
  const cachePath = join(app.getPath('userData'), DANGER_INDEX_FILE);
  const download = () => downloadDangerIndex(cachePath);
  const testList = testDangerList();
  const sources = testList
    ? testSources(testList)
    : {
        load: (allowDownload: boolean) =>
          loadEngine({
            stored: [
              cachedEngine(cachePath, (bytes) => DangerIndex.fromBytes(bytes)),
              bundledEngine(bundledDirectory, DANGER_INDEX_FILE, (bytes) =>
                DangerIndex.fromBytes(bytes),
              ),
            ],
            download,
            allowDownload,
          }),
        download,
      };
  const service = new DangerousSitesService({
    ...sources,
    updatesEnabled,
    now: Date.now,
    logger,
  });
  const inspect: RequestInspector = (details) => service.isDangerous(details.url);
  return {
    service,
    sessionPrepared: (target: Session) => {
      requestGateOf(target).setDanger(inspect);
    },
  };
}
