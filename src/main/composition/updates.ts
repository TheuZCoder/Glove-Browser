import { app } from 'electron';
import type { Logger } from '../application/ports';
import { UpdateService } from '../application/update-service';
import { electronUpdater } from '../infrastructure/electron/electron-updater';

/** Atualizações: um minuto depois de abrir e, daí, uma vez por dia (D-10). */
const UPDATE_FIRST_CHECK_DELAY_MS = 60_000;
const UPDATE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

/**
 * Atualização automática (FEAT-027, D-10). Só no app instalado: em desenvolvimento e nos testes
 * não há para onde atualizar.
 */
export function createUpdates(sources: {
  enabled: () => boolean;
  /** Modo jogo (FEAT-151): a checagem espera o fim da partida. */
  postponed: () => boolean;
  publish: () => void;
  logger: Logger;
}): UpdateService {
  return new UpdateService({
    updater: app.isPackaged ? electronUpdater() : null,
    enabled: sources.enabled,
    postponed: sources.postponed,
    onChange: sources.publish,
    logger: sources.logger,
    firstDelayMs: UPDATE_FIRST_CHECK_DELAY_MS,
    intervalMs: UPDATE_CHECK_INTERVAL_MS,
  });
}
