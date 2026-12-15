import { app, session, webContents, type WebContents } from 'electron';
import { savePreferences } from '../application/save-preferences';
import { siteOf } from '../domain/blocker/site';
import { normalizeExceptions, toggleException } from '../domain/blocker/site-exceptions';
import { proxyRulesFor } from '../domain/proxy';
import { webRtcPolicyFor } from '../domain/webrtc/udp-sites';
import type { IpcHandlers } from '../ipc/router';
import { BROWSING_PARTITION } from './browsing-sessions';
import type { VaultSources } from './vault';

/**
 * Chamadas e jogos na nuvem por UDP, por site (FEAT-163). Cada aba começa com o WebRTC só por
 * proxy (RF-PRV-04, `tab-surface`); a cada página nova, a política segue a lista. Mudar a lista
 * vale na hora para as abas abertas: só as próximas conexões da página usam a nova política.
 */
export function createUdpSites(sources: VaultSources) {
  const current = () => sources.store.current();
  const sites = () => current().udpSites;

  const apply = (contents: WebContents, url: string) => {
    if (contents.isDestroyed()) return;
    contents.setWebRTCIPHandlingPolicy(
      webRtcPolicyFor({
        site: siteOf(url),
        udpSites: sites(),
        normalWindow: contents.session === session.fromPartition(BROWSING_PARTITION),
        proxied: proxyRulesFor(current().proxy, 'normal') !== null,
      }),
    );
  };
  const applyToOpenTabs = () => {
    for (const contents of webContents.getAllWebContents()) apply(contents, contents.getURL());
  };

  app.on('web-contents-created', (_event, contents) => {
    contents.on('did-start-navigation', (details) => {
      if (details.isMainFrame && !details.isSameDocument) apply(contents, details.url);
    });
    // A lista pode mudar entre o início e a chegada da página; aí `getURL()` ainda é a antiga.
    contents.on('did-navigate', (_event, url) => {
      apply(contents, url);
    });
  });

  const saveSites = async (udpSites: readonly string[]) => {
    await savePreferences(sources.store, { udpSites: normalizeExceptions(udpSites) });
    applyToOpenTabs();
    sources.publish();
  };

  return {
    handlers: (): Pick<IpcHandlers, 'blocker:toggle-udp' | 'settings:remove-udp-site'> => ({
      'blocker:toggle-udp': async (_input, sender) => {
        const runtime = sources.runtimeOf(sender);
        const site = runtime.tabs.activeSite();
        // A lista vai para o disco e só vale na janela normal.
        if (site === null || runtime.scope !== 'normal' || runtime.tor) return;
        await saveSites(toggleException(sites(), site));
      },
      'settings:remove-udp-site': async (site) => {
        await saveSites(sites().filter((entry) => entry !== site));
      },
    }),
  };
}
