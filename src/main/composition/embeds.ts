import type { Session } from 'electron';
import type { BlockerService } from '../application/blocker-service';
import { EmbedGuard } from '../application/embed-guard';
import { listenEmbeds, notifyBlockedEmbed, pageUrlOf } from '../infrastructure/electron/embeds';
import { requestGateOf } from '../infrastructure/electron/request-gate';
import type { BrowserRuntime } from './runtime';

export type EmbedSources = {
  runtimes: () => BrowserRuntime[];
  blocker: Pick<BlockerService, 'protects'>;
};

/**
 * Vídeos e posts incorporados só ao clicar (FEAT-121), em toda sessão de navegação. Vale onde a
 * proteção vale: desligar o escudo de um site faz os incorporados dele carregarem.
 */
export function createEmbeds({ runtimes, blocker }: EmbedSources) {
  const guard = new EmbedGuard({
    protects: (contentsId, pageUrl) => {
      const owner = runtimes().find(({ tabs }) => tabs.ownsContents(contentsId));
      return owner !== undefined && blocker.protects(pageUrl, owner.scope);
    },
    pageUrlOf,
    notify: notifyBlockedEmbed,
  });
  listenEmbeds(guard);
  return {
    sessionPrepared: (target: Session) => {
      requestGateOf(target).setEmbeds((details) => guard.inspect(details));
    },
  };
}
