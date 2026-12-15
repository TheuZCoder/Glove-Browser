import { webContents, type OnBeforeRequestListenerDetails, type Session } from 'electron';
import { savePreferences, type PreferencesStore } from '../application/save-preferences';
import { siteOf } from '../domain/blocker/site';
import { normalizeExceptions } from '../domain/blocker/site-exceptions';
import { toggledVault, vaultBlocks } from '../domain/vault/vault';
import { requestGateOf } from '../infrastructure/electron/request-gate';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';
import { createScriptsOff } from './scripts-off';
import { createUdpSites } from './udp-sites';
import { createVirtualGamepad } from './virtual-gamepad';

export type VaultSources = {
  sessions: () => Iterable<Session>;
  runtimes: () => Iterable<BrowserRuntime>;
  store: PreferencesStore;
  publish: () => void;
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
};

/**
 * Modo cofre por site (FEAT-060): a página do site não fala com nenhum outro, a janela fica
 * protegida contra captura de tela enquanto ela é a aba ativa, e nada dela vai para o
 * histórico nem para a cópia da aba suspensa.
 */
export function createVault(sources: VaultSources) {
  const sites = () => sources.store.current().vaultSites;
  const isVaultSite = (site: string | null) => site !== null && sites().includes(site);
  const isVault = (url: string) => sites().length > 0 && isVaultSite(siteOf(url));
  /** Janelas protegidas contra captura agora. */
  const protectedWindows = new WeakSet<BrowserRuntime['window']>();

  const inspect = (details: OnBeforeRequestListenerDetails) => {
    if (details.webContentsId === undefined) return false;
    const pageSite = siteOf(webContents.fromId(details.webContentsId)?.getURL() ?? '');
    return isVaultSite(pageSite) && vaultBlocks(pageSite ?? '', details.url, details.resourceType);
  };
  const applyTo = (target: Session) => {
    requestGateOf(target).setVault(sites().length > 0 ? inspect : null);
  };

  /** A janela fica fora das capturas de tela enquanto a aba ativa é de um site em cofre. */
  const syncWindow = ({ window, tabs }: BrowserRuntime) => {
    if (window.isDestroyed()) return;
    const wanted = isVaultSite(tabs.activeSite());
    if (wanted === protectedWindows.has(window)) return;
    window.setContentProtection(wanted);
    if (wanted) protectedWindows.add(window);
    else protectedWindows.delete(window);
  };

  const save = async (vaultSites: readonly string[], reload?: BrowserRuntime) => {
    await savePreferences(sources.store, { vaultSites: normalizeExceptions(vaultSites) });
    for (const target of sources.sessions()) applyTo(target);
    for (const runtime of sources.runtimes()) syncWindow(runtime);
    // O que já carregou de terceiros continua na página: recarregar aplica o cofre de vez.
    reload?.tabs.reload();
    sources.publish();
  };

  // O JavaScript por site (FEAT-093) é outro modo por site, ligado pelos mesmos pontos.
  const scriptsOff = createScriptsOff(sources);
  // O controle virtual (FEAT-152) é mais uma lista por site, ligada pelo mesmo painel.
  const virtualGamepad = createVirtualGamepad(sources);
  // Chamadas e jogos na nuvem por UDP (FEAT-163): outra lista por site do mesmo painel.
  const udpSites = createUdpSites(sources);

  return {
    isVault,
    syncWindow,
    /** O que as abas perguntam sobre o site: cofre e JavaScript desligado. */
    tabSources: { isVault, isScriptsOff: scriptsOff.isScriptsOff },
    sessionPrepared: (target: Session) => {
      applyTo(target);
      scriptsOff.sessionPrepared(target);
    },
    handlers: (): Pick<
      IpcHandlers,
      | 'blocker:toggle-vault'
      | 'settings:remove-vault-site'
      | 'blocker:toggle-scripts'
      | 'settings:remove-scripts-off-site'
      | 'blocker:toggle-virtual-gamepad'
      | 'settings:remove-virtual-gamepad-site'
      | 'settings:set-virtual-gamepad'
      | 'blocker:toggle-udp'
      | 'settings:remove-udp-site'
    > => ({
      ...scriptsOff.handlers(),
      ...virtualGamepad.handlers(),
      ...udpSites.handlers(),
      'blocker:toggle-vault': async (_input, sender) => {
        const runtime = sources.runtimeOf(sender);
        const site = runtime.tabs.activeSite();
        if (site === null) return;
        await save(toggledVault(sites(), site), runtime);
      },
      'settings:remove-vault-site': async (site) => {
        await save(sites().filter((entry) => entry !== site));
      },
    }),
  };
}
