import { join } from 'node:path';
import type { Logger } from '../application/ports';
import { SessionSaver } from '../application/session-saver';
import { JsonSessionRepository } from '../infrastructure/storage/json-session-repository';
import type { BrowserRuntime } from './runtime';

/** Junta as mudanças de abas antes de gravar a sessão: poucas gravações, quase nada perdido. */
const SESSION_SAVE_DELAY_MS = 2_000;

/** Abas das janelas normais para a próxima partida, se o usuário ligou a opção (FEAT-024). */
export function createSessionSaving(sources: {
  userData: string;
  runtimes: () => Iterable<BrowserRuntime>;
  enabled: () => boolean;
  logger: Logger;
}): { repository: JsonSessionRepository; saver: SessionSaver } {
  const repository = new JsonSessionRepository(
    join(sources.userData, 'session.json'),
    sources.logger,
  );
  const saver = new SessionSaver({
    windows: () =>
      [...sources.runtimes()].flatMap(({ scope, tabs }) => {
        const saved = scope === 'normal' ? tabs.sessionWindow() : null;
        return saved ? [saved] : [];
      }),
    repository,
    enabled: sources.enabled,
    logger: sources.logger,
    delayMs: SESSION_SAVE_DELAY_MS,
  });
  return { repository, saver };
}
