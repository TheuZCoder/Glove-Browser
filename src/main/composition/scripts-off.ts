import { webContents, type Session } from 'electron';
import { savePreferences } from '../application/save-preferences';
import { siteOf } from '../domain/blocker/site';
import { normalizeExceptions } from '../domain/blocker/site-exceptions';
import { pageSiteOf, toggledScriptsOff } from '../domain/scripts-off/scripts-off';
import { requestGateOf, type ScriptsOffCheck } from '../infrastructure/electron/request-gate';
import type { IpcHandlers } from '../ipc/router';
import type { BrowserRuntime } from './runtime';
import type { VaultSources } from './vault';

/**
 * JavaScript desligado por site (FEAT-093). A página do site não pede script nenhum, e o HTML
 * dela chega com `Content-Security-Policy: script-src 'none'`, que pega também o script
 * embutido. Só a janela normal muda a lista: a privada não deixa rastro no disco.
 */
export function createScriptsOff(sources: VaultSources) {
  const sites = () => sources.store.current().scriptsOffSites;
  const isOffSite = (site: string | null) => site !== null && sites().includes(site);
  const isScriptsOff = (url: string) => sites().length > 0 && isOffSite(siteOf(url));

  const check: ScriptsOffCheck = (request) => {
    if (request.webContentsId === undefined) return false;
    const id = request.webContentsId;
    return isOffSite(pageSiteOf(request, () => webContents.fromId(id)?.getURL() ?? ''));
  };
  const applyTo = (target: Session) => {
    requestGateOf(target).setScriptsOff(sites().length > 0 ? check : null);
  };

  const save = async (scriptsOffSites: readonly string[], reload?: BrowserRuntime) => {
    await savePreferences(sources.store, {
      scriptsOffSites: normalizeExceptions(scriptsOffSites),
    });
    for (const target of sources.sessions()) applyTo(target);
    // Script que já rodou continua na página: recarregar aplica de vez.
    reload?.tabs.reload();
    sources.publish();
  };

  return {
    isScriptsOff,
    sessionPrepared: applyTo,
    handlers: (): Pick<
      IpcHandlers,
      'blocker:toggle-scripts' | 'settings:remove-scripts-off-site'
    > => ({
      'blocker:toggle-scripts': async (_input, sender) => {
        const runtime = sources.runtimeOf(sender);
        const site = runtime.tabs.activeSite();
        if (site === null || runtime.scope !== 'normal') return;
        await save(toggledScriptsOff(sites(), site), runtime);
      },
      'settings:remove-scripts-off-site': async (site) => {
        await save(sites().filter((entry) => entry !== site));
      },
    }),
  };
}
