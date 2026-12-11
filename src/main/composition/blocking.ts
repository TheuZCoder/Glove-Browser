import { join } from 'node:path';
import { app } from 'electron';
import type { BlockCategory } from '../../contracts/block-count';
import { BlockerService } from '../application/blocker-service';
import { CustomFiltersService } from '../application/custom-filters-service';
import type { Logger } from '../application/ports';
import { recordBlockedRequest } from '../application/record-blocked-request';
import { FILTER_UPDATE_CHECK_MS } from '../domain/blocker/filter-updates';
import type { Sighting } from '../domain/trackers/tracker-map';
import { downloadText } from '../infrastructure/blocker/download-text';
import { GhosteryBlocker } from '../infrastructure/blocker/ghostery-blocker';
import { JsonCustomFiltersRepository } from '../infrastructure/storage/json-custom-filters-repository';
import { createDangerousSites } from './dangerous-sites';

export type BlockingDependencies = {
  logger: Logger;
  publishState: () => void;
  filterUpdatesEnabled: () => boolean;
  /** Modo jogo ligado (FEAT-151): a checagem de hora em hora espera a próxima. */
  postponeChecks: () => boolean;
  /** Conta o bloqueio na aba dona do conteúdo, com o domínio no recibo; `false` se nenhuma é dona. */
  recordBlocked: (contentsId: number, category: BlockCategory, site: string | null) => boolean;
  /** O domínio barrado foi visto no site da página (FEAT-056). */
  sighted: (contentsId: number, sighting: Sighting) => void;
  /** Avisado antes de baixar uma lista do usuário (FEAT-051). */
  beforeCustomListDownload: (url: string) => void;
};

/** O motor de bloqueio, o serviço dele e as listas do usuário (FEAT-001, FEAT-003, FEAT-032). */
export function createBlocking(deps: BlockingDependencies) {
  const { logger, publishState } = deps;
  const bundledDirectory = app.isPackaged
    ? join(process.resourcesPath, 'filters')
    : join(app.getAppPath(), 'resources', 'filters');
  const contentBlocker = new GhosteryBlocker({
    engineCachePath: join(app.getPath('userData'), 'adblock-engine.bin'),
    trackerEngineCachePath: join(app.getPath('userData'), 'tracker-engine.bin'),
    bundledDirectory,
    logger,
  });
  /** Sites de golpe e malware (FEAT-119): mesmo interruptor e mesmo horário das listas. */
  const dangerousSites = createDangerousSites({
    logger,
    updatesEnabled: deps.filterUpdatesEnabled,
    bundledDirectory,
  });
  const blocker = new BlockerService(contentBlocker, logger, publishState);
  /** Regras e listas do usuário (FEAT-032); ficam fora das preferências por serem grandes. */
  const customFilters = new CustomFiltersService({
    engine: contentBlocker,
    store: new JsonCustomFiltersRepository(
      join(app.getPath('userData'), 'custom-filters.json'),
      logger,
    ),
    download: (url) => {
      deps.beforeCustomListDownload(url);
      return downloadText(url);
    },
    logger,
  });
  contentBlocker.onRequestBlocked((event) => {
    recordBlockedRequest(event, {
      blocker,
      tabs: { recordBlocked: deps.recordBlocked },
      sighted: deps.sighted,
      publish: publishState,
    });
  });

  /** Confere as listas logo depois da carga e, daí em diante, de hora em hora (FEAT-003). */
  const scheduleFilterUpdates = (): void => {
    const check = () => {
      if (deps.postponeChecks()) return;
      void blocker.updateFiltersIfDue(Date.now());
      void dangerousSites.service.refreshIfDue();
      // As listas do usuário seguem o mesmo interruptor das embutidas (FEAT-003, ADR-0005).
      if (deps.filterUpdatesEnabled()) void customFilters.refreshIfDue();
    };
    void dangerousSites.service.start();
    void blocker.settled().then(check);
    setInterval(check, FILTER_UPDATE_CHECK_MS).unref();
  };

  return { contentBlocker, blocker, customFilters, dangerousSites, scheduleFilterUpdates };
}
