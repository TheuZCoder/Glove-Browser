import { join } from 'node:path';
import type { Logger } from '../application/ports';
import { TrackerMap } from '../application/tracker-map';
import type { Sighting } from '../domain/trackers/tracker-map';
import { SqliteTrackerSightingsRepository } from '../infrastructure/storage/sqlite-tracker-sightings-repository';
import type { IpcHandlers } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

export type TrackersSources = {
  runtimes: () => Iterable<BrowserRuntime>;
  logger: Logger;
};

/**
 * "Quem te segue" (FEAT-056): o arquivo abre na partida e fecha na saída, junto do histórico.
 * Só as janelas normais gravam; privadas e Tor nunca.
 */
export function createTrackers({ runtimes, logger }: TrackersSources) {
  let repository: SqliteTrackerSightingsRepository | null = null;
  const map = new TrackerMap({ repository: () => repository, now: Date.now });
  return {
    map,
    open(userDataPath: string): void {
      repository = new SqliteTrackerSightingsRepository({
        path: join(userDataPath, 'trackers.sqlite'),
        logger,
        now: Date.now,
      });
    },
    close(): void {
      map.flush();
      repository?.close();
      repository = null;
    },
    sighted: (contentsId: number, sighting: Sighting): void => {
      for (const { tabs, scope, tor } of runtimes()) {
        if (!tabs.ownsContents(contentsId)) continue;
        if (scope === 'normal' && !tor) map.sighted(sighting);
        return;
      }
    },
    handlers: (): Pick<IpcHandlers, 'insights:trackers'> => ({
      'insights:trackers': () => map.report(),
    }),
  };
}
