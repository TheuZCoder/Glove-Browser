import { webContents, type Session } from 'electron';
import { PageDiet, type DietResponse } from '../application/page-diet';
import { DIET_BUDGET_BYTES } from '../domain/resources/page-diet';
import type { ResourceProfile } from '../domain/resources/tab-suspension';
import { watchPageWeight } from '../infrastructure/electron/page-weight';
import { requestGateOf } from '../infrastructure/electron/request-gate';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

export type PageDietSources = {
  /** As sessões de página abertas agora. */
  sessions: () => Iterable<Session>;
  profile: () => ResourceProfile;
  publish: () => void;
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
};

/**
 * Dieta de página (FEAT-059): soma o peso pelas respostas e para vídeo, áudio e fontes pelo
 * portão de pedidos da sessão de cada página. Só ouve a rede no perfil Economia.
 */
export function createPageDiet(sources: PageDietSources) {
  /** A sessão de cada conteúdo visto: depois de fechado, ele não diz mais qual era. */
  const sessionOf = new Map<number, Session>();
  let listening = false;

  const received = (response: DietResponse) => {
    const { contentsId } = response;
    if (!sessionOf.has(contentsId)) {
      const contents = webContents.fromId(contentsId);
      if (!contents || contents.isDestroyed()) return;
      sessionOf.set(contentsId, contents.session);
      contents.once('destroyed', () => {
        diet.forget(contentsId);
        sessionOf.delete(contentsId);
      });
    }
    diet.received(response);
  };

  const diet = new PageDiet({
    budgetBytes: () => DIET_BUDGET_BYTES[sources.profile()],
    trim: (contentsId, onTrimmed) => {
      const target = sessionOf.get(contentsId);
      if (target) requestGateOf(target).setTrimmed(contentsId, onTrimmed);
    },
    listen: (on) => {
      listening = on;
      for (const target of sources.sessions()) watchPageWeight(target, on ? received : null);
    },
    onChange: sources.publish,
  });

  return {
    diet,
    /** Uma sessão de página nova entra na conta se a dieta está ligada. */
    sessionPrepared: (target: Session) => {
      if (listening) watchPageWeight(target, received);
    },
    handlers: (): Pick<IpcHandlers, 'tabs:release-diet'> => ({
      'tabs:release-diet': (_input, sender) => {
        const { tabs } = sources.runtimeOf(sender);
        const site = tabs.activeSite();
        if (site === null) return;
        diet.release(site);
        // O que já foi parado só volta recarregando.
        tabs.reload();
      },
    }),
  };
}
