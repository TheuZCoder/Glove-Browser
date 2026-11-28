import type { BlockerService } from '../application/blocker-service';
import { FormShield } from '../application/form-shield';
import {
  listenFormShield,
  nodeHasher,
  watchContentsRequests,
} from '../infrastructure/electron/form-shield';
import type { BrowserRuntime } from './runtime';

export type FormShieldSources = {
  runtimes: () => BrowserRuntime[];
  blocker: Pick<BlockerService, 'protects'>;
};

/**
 * Escudo de formulário (FEAT-055): vale onde a proteção vale, e o aviso vai para a aba dona da
 * página. O script das páginas é instalado com a sessão (`BrowsingSessions`).
 */
export function createFormShield({ runtimes, blocker }: FormShieldSources): FormShield {
  const ownerOf = (contentsId: number) =>
    runtimes().find(({ tabs }) => tabs.ownsContents(contentsId));
  const shield: FormShield = new FormShield({
    hash: nodeHasher,
    protects: (contentsId, pageUrl) => {
      const owner = ownerOf(contentsId);
      return owner !== undefined && blocker.protects(pageUrl, owner.scope);
    },
    watch: (contentsId, watching) => {
      watchContentsRequests(shield, contentsId, watching);
    },
    onLeakBlocked: (contentsId, site) => {
      ownerOf(contentsId)?.tabs.recordFinding(contentsId, 'formLeaks', site);
    },
  });
  listenFormShield(shield);
  return shield;
}
