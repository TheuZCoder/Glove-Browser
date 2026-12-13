import { session } from 'electron';
import { savePreferences } from '../application/save-preferences';
import { siteOf } from '../domain/blocker/site';
import { normalizeExceptions, toggleException } from '../domain/blocker/site-exceptions';
import { normalizeVirtualGamepad } from '../domain/virtual-gamepad/virtual-gamepad';
import { listenVirtualGamepad } from '../infrastructure/electron/virtual-gamepad';
import type { IpcHandlers } from '../ipc/router';
import { BROWSING_PARTITION } from './browsing-sessions';
import type { BrowserRuntime } from './runtime';
import type { VaultSources } from './vault';

/**
 * Controle virtual de mouse e teclado por site (FEAT-152). Só a janela normal liga e usa: a
 * lista vai para o disco, e a janela Tor não deve mostrar controle nenhum à página.
 */
export function createVirtualGamepad(sources: VaultSources) {
  const current = () => sources.store.current();
  const sites = () => current().virtualGamepadSites;

  listenVirtualGamepad({
    session: () => session.fromPartition(BROWSING_PARTITION),
    settingsFor: (url) => {
      if (sites().length === 0) return null;
      const site = siteOf(url);
      return site !== null && sites().includes(site) ? current().virtualGamepad : null;
    },
  });

  const saveSites = async (virtualGamepadSites: readonly string[], reload?: BrowserRuntime) => {
    await savePreferences(sources.store, {
      virtualGamepadSites: normalizeExceptions(virtualGamepadSites),
    });
    // O controle entra antes dos scripts da página: só vale a partir da próxima carga.
    reload?.tabs.reload();
    sources.publish();
  };

  return {
    handlers: (): Pick<
      IpcHandlers,
      | 'blocker:toggle-virtual-gamepad'
      | 'settings:remove-virtual-gamepad-site'
      | 'settings:set-virtual-gamepad'
    > => ({
      'blocker:toggle-virtual-gamepad': async (_input, sender) => {
        const runtime = sources.runtimeOf(sender);
        const site = runtime.tabs.activeSite();
        if (site === null || runtime.scope !== 'normal') return;
        await saveSites(toggleException(sites(), site), runtime);
      },
      'settings:remove-virtual-gamepad-site': async (site) => {
        await saveSites(sites().filter((entry) => entry !== site));
      },
      'settings:set-virtual-gamepad': async (virtualGamepad) => {
        // A UI já não repete tecla; um pedido forjado perde as repetidas, como o arquivo salvo.
        await savePreferences(sources.store, {
          virtualGamepad: normalizeVirtualGamepad(virtualGamepad),
        });
        sources.publish();
      },
    }),
  };
}
