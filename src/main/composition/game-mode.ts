import type { Logger } from '../application/ports';
import type { IpcHandlers } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

export type GameModeSources = {
  runtimes: () => Iterable<BrowserRuntime>;
  publish: () => void;
  /** O perfil efetivo e as checagens de atualização mudaram: cada um refaz a agenda. */
  reschedule: () => void;
  logger: Logger;
};

/**
 * Modo jogo (FEAT-151, RF-RES-25). Vale em todas as janelas e só na memória: fechar o Glove
 * desliga. Ligado: congela agora as abas de fundo (com as exceções de sempre: som, chamada,
 * fixada, notificações), passa às regras do Economia, pausa os downloads e adia as checagens de
 * atualização do Glove e das listas. Desligado: continua os downloads que ele pausou. Nada fica
 * rodando: são ações de uma vez.
 */
export function createGameMode(sources: GameModeSources) {
  let on = false;
  /** Downloads pausados pelo modo jogo, por janela; só eles continuam ao desligar. */
  let paused = new Map<BrowserRuntime, number[]>();

  const freezeBackgroundTabs = () => {
    for (const { tabs } of sources.runtimes()) {
      tabs.freezing.suspendInactive(0).catch((error: unknown) => {
        sources.logger.error('Glove: falha ao congelar as abas no modo jogo.', error);
      });
    }
  };
  const pauseDownloads = () => {
    paused = new Map(
      [...sources.runtimes()].map((runtime) => [runtime, runtime.downloads.pauseAll()]),
    );
  };
  const resumeDownloads = () => {
    const open = new Set(sources.runtimes());
    for (const [runtime, ids] of paused) {
      if (!open.has(runtime)) continue;
      for (const id of ids) runtime.downloads.resume(id);
    }
    paused = new Map();
  };

  const toggle = () => {
    on = !on;
    if (on) {
      freezeBackgroundTabs();
      pauseDownloads();
    } else {
      resumeDownloads();
    }
    sources.reschedule();
    sources.publish();
  };

  return {
    isOn: () => on,
    toggle,
    handlers: (): Pick<IpcHandlers, 'browser:toggle-game-mode'> => ({
      'browser:toggle-game-mode': toggle,
    }),
  };
}
