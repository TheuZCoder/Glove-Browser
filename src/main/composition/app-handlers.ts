import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { app } from 'electron';
import type { PermissionService } from '../application/permission-service';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

export type AppHandlerDependencies = {
  /** O `__dirname` do `index.ts`, onde fica o arquivo de avisos do build. */
  noticesDir: string;
  torService: { retry: () => Promise<void>; renew: () => Promise<void> };
  /** Abre uma janela privada; com `tor`, uma janela Tor (FEAT-116). */
  openPrivate: (options: { tor: boolean }) => void;
  permissions: Pick<PermissionService, 'promptFor' | 'answer'>;
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
};

type AppHandlerChannels = 'tor:retry' | 'tor:new-identity' | 'permissions:answer' | 'app:about';

/** Sobre o Glove, o Tor (tentar de novo, nova identidade) e responder a um pedido de permissão. */
export function appHandlers({
  noticesDir,
  torService,
  openPrivate,
  permissions,
  runtimeOf,
}: AppHandlerDependencies): Pick<IpcHandlers, AppHandlerChannels> {
  return {
    'tor:retry': () => torService.retry(),
    // FEAT-116: a janela nova tem sessão nova (nada desta passa para ela) e o tor sobe de novo,
    // com pasta de dados vazia. Só uma janela Tor pede.
    'tor:new-identity': async (_input, sender) => {
      const runtime = runtimeOf(sender);
      if (!runtime.tor) return;
      const renewing = torService.renew();
      openPrivate({ tor: true });
      runtime.window.close();
      await renewing;
    },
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
