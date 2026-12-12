import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';
import { splitHandlers } from './split-drag';

type RuntimeOf = (sender: IpcSender) => BrowserRuntime;

/** As abas da janela que pediu, a busca na página, a sobreposição e outro aplicativo. */
function tabHandlers(
  runtimeOf: RuntimeOf,
): Pick<
  IpcHandlers,
  | 'tabs:open'
  | 'tabs:activate'
  | 'tabs:close'
  | 'tabs:move'
  | 'tabs:navigate'
  | 'tabs:back'
  | 'tabs:forward'
  | 'tabs:reload'
  | 'tabs:stop'
  | 'tabs:reset-zoom'
  | 'tabs:toggle-network-cut'
  | 'tabs:toggle-mute'
  | 'tabs:toggle-mini-player'
  | 'tabs:continue-insecure'
  | 'tabs:find'
  | 'tabs:stop-find'
  | 'ui:set-overlay'
  | 'protocols:answer'
> {
  return {
    'tabs:open': (address, sender) => {
      runtimeOf(sender).tabs.open(address);
    },
    'tabs:activate': (tabId, sender) => {
      runtimeOf(sender).tabs.activate(tabId);
    },
    'tabs:close': (tabId, sender) => {
      runtimeOf(sender).tabs.close(tabId);
    },
    'tabs:move': ({ tabId, toIndex }, sender) => {
      runtimeOf(sender).tabs.move(tabId, toIndex);
    },
    'tabs:navigate': (address, sender) => runtimeOf(sender).tabs.navigate(address),
    'tabs:back': (_input, sender) => {
      runtimeOf(sender).tabs.goBack();
    },
    'tabs:forward': (_input, sender) => {
      runtimeOf(sender).tabs.goForward();
    },
    'tabs:reload': (_input, sender) => {
      runtimeOf(sender).tabs.reload();
    },
    'tabs:stop': (_input, sender) => {
      runtimeOf(sender).tabs.stop();
    },
    'tabs:reset-zoom': (_input, sender) => {
      runtimeOf(sender).tabs.zoomActive(0);
    },
    'tabs:toggle-network-cut': (_input, sender) => {
      runtimeOf(sender).tabs.toggleNetworkCut();
    },
    'tabs:toggle-mute': (tabId, sender) => {
      runtimeOf(sender).tabs.toggleMute(tabId);
    },
    'tabs:toggle-mini-player': (_input, sender) => runtimeOf(sender).tabs.miniPlayers.toggle(),
    'tabs:continue-insecure': (_input, sender) => {
      runtimeOf(sender).tabs.continueInsecure();
    },
    'tabs:find': ({ text, forward }, sender) => {
      runtimeOf(sender).tabs.pageTools.findInPage(text, forward);
    },
    'tabs:stop-find': (_input, sender) => {
      runtimeOf(sender).tabs.pageTools.stopFindInPage();
    },
    'ui:set-overlay': async (overlay, sender) => ({
      snapshot: await runtimeOf(sender).tabs.setOverlay(overlay),
    }),
    'protocols:answer': ({ promptId, open }, sender) => {
      runtimeOf(sender).tabs.pageTools.answerExternalProtocol(promptId, open);
    },
  };
}

/**
 * Abas abertas sem sair da aba ativa: o pop-up bloqueado (FEAT-009) e o Ctrl+clique ou clique do
 * meio num favorito, no histórico ou na nova guia (FEAT-153). Sem espaço, falha com o limite.
 */
function backgroundTabHandlers(
  runtimeOf: RuntimeOf,
): Pick<IpcHandlers, 'tabs:open-blocked-popup' | 'tabs:open-in-background'> {
  return {
    'tabs:open-blocked-popup': (index, sender) => {
      runtimeOf(sender).tabs.openBlockedPopup(index);
    },
    'tabs:open-in-background': (address, sender) => {
      runtimeOf(sender).tabs.openInBackground(address);
    },
  };
}

/** A cópia da aba suspensa (FEAT-052) e o modo leitura (FEAT-086); o menu da aba está em saved-tabs. */
function readingHandlers(
  runtimeOf: RuntimeOf,
): Pick<IpcHandlers, 'tabs:fossil' | 'tabs:open-reader'> {
  return {
    'tabs:fossil': (_input, sender) => runtimeOf(sender).tabs.activeFossil(),
    'tabs:open-reader': (_input, sender) => runtimeOf(sender).tabs.openReader(),
  };
}

/** Os downloads da sessão da janela que pediu (FEAT-016). */
function downloadHandlers(
  runtimeOf: RuntimeOf,
): Pick<
  IpcHandlers,
  | 'downloads:pause'
  | 'downloads:resume'
  | 'downloads:cancel'
  | 'downloads:retry'
  | 'downloads:show-in-folder'
  | 'downloads:clear'
> {
  return {
    'downloads:pause': (id, sender) => {
      runtimeOf(sender).downloads.pause(id);
    },
    'downloads:resume': (id, sender) => {
      runtimeOf(sender).downloads.resume(id);
    },
    'downloads:cancel': (id, sender) => {
      runtimeOf(sender).downloads.cancel(id);
    },
    'downloads:retry': (id, sender) => {
      runtimeOf(sender).downloads.retry(id);
    },
    'downloads:show-in-folder': (id, sender) => {
      runtimeOf(sender).downloads.showInFolder(id);
    },
    'downloads:clear': (_input, sender) => {
      runtimeOf(sender).downloads.clearFinished();
    },
  };
}

/** Abre uma janela privada; com `tor`, saindo pela rede Tor (FEAT-004, FEAT-035). */
type OpenPrivateWindow = (options: { tor: boolean }) => void;

function newWindowHandlers(
  openPrivate: OpenPrivateWindow,
): Pick<IpcHandlers, 'window:open-private' | 'window:open-tor'> {
  return {
    'window:open-private': () => {
      openPrivate({ tor: false });
    },
    'window:open-tor': () => {
      openPrivate({ tor: true });
    },
  };
}

/**
 * Pedidos da UI sobre janelas: abas, sobreposições, pedidos de outro aplicativo e downloads agem
 * só na janela que pediu; os de abrir janela privada ou Tor criam outra.
 */
export function windowHandlers(runtimeOf: RuntimeOf, openPrivate: OpenPrivateWindow) {
  return {
    ...tabHandlers(runtimeOf),
    ...backgroundTabHandlers(runtimeOf),
    ...readingHandlers(runtimeOf),
    ...downloadHandlers(runtimeOf),
    ...newWindowHandlers(openPrivate),
    ...splitHandlers(runtimeOf),
  };
}
