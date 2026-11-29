import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { app } from 'electron';
import type { PermissionService } from '../application/permission-service';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

export type AppHandlerDependencies = {
  /** O `__dirname` do `index.ts`, onde fica o arquivo de avisos do build. */
  noticesDir: string;
  torService: { retry: () => Promise<void> };
  permissions: Pick<PermissionService, 'promptFor' | 'answer'>;
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
};

/** Sobre o Glove, tentar o Tor de novo e responder a um pedido de permissão. */
export function appHandlers({
  noticesDir,
  torService,
  permissions,
  runtimeOf,
}: AppHandlerDependencies): Pick<IpcHandlers, 'tor:retry' | 'permissions:answer' | 'app:about'> {
  return {
    'tor:retry': () => torService.retry(),
    'permissions:answer': ({ promptId, answer }, sender) => {
      // Uma janela só responde ao pedido que ela mesma está mostrando.
      const shown = permissions.promptFor(runtimeOf(sender).tabs.activeContentsId());
      return shown?.id === promptId ? permissions.answer(promptId, answer) : undefined;
    },
    'app:about': async () => ({
      version: app.getVersion(),
      notices: await readFile(join(noticesDir, 'third-party-notices.txt'), 'utf8'),
    }),
  };
}
