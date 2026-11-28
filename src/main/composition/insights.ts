import type { Logger } from '../application/ports';
import type { IpcHandlers } from '../ipc/router';
import { createPermissionDiary } from './permission-diary';
import type { BrowserRuntime } from './runtime';
import { createTrackers } from './trackers';

/**
 * O que o Glove guarda só para o usuário ver: "Quem te segue" (FEAT-056) e o diário de
 * permissões (FEAT-062). Abrem com o histórico, fecham com ele e saem quando ele é limpo.
 */
export function createInsights(sources: {
  runtimes: () => Iterable<BrowserRuntime>;
  logger: Logger;
}) {
  const trackers = createTrackers(sources);
  const permissionDiary = createPermissionDiary(sources);
  return {
    trackers,
    permissionDiary,
    /** Para "Limpar dados de navegação". */
    clearable: [trackers.map, permissionDiary.diary],
    open(userDataPath: string): void {
      trackers.open(userDataPath);
      permissionDiary.open(userDataPath);
    },
    close(): void {
      trackers.close();
      permissionDiary.close();
    },
    handlers: (): Pick<IpcHandlers, 'insights:trackers' | 'insights:permission-diary'> => ({
      ...trackers.handlers(),
      ...permissionDiary.handlers(),
    }),
  };
}
