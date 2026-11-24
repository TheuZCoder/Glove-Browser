import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

/**
 * Pedidos da UI que agem só na janela que pediu: abas, sobreposições, pedidos de outro
 * aplicativo e downloads. Nenhum precisa de outro serviço além da própria janela.
 */
export function windowHandlers(
  runtimeOf: (sender: IpcSender) => BrowserRuntime,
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
  | 'tabs:continue-insecure'
  | 'tabs:find'
  | 'tabs:stop-find'
  | 'tabs:open-blocked-popup'
  | 'ui:set-overlay'
  | 'protocols:answer'
  | 'downloads:pause'
  | 'downloads:resume'
  | 'downloads:cancel'
  | 'downloads:show-in-folder'
  | 'downloads:clear'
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
    'tabs:continue-insecure': (_input, sender) => {
      runtimeOf(sender).tabs.continueInsecure();
    },
    'tabs:find': ({ text, forward }, sender) => {
      runtimeOf(sender).tabs.findInPage(text, forward);
    },
    'tabs:stop-find': (_input, sender) => {
      runtimeOf(sender).tabs.stopFindInPage();
    },
    'tabs:open-blocked-popup': (index, sender) => {
      runtimeOf(sender).tabs.openBlockedPopup(index);
    },
    'ui:set-overlay': async (open, sender) => ({
      snapshot: await runtimeOf(sender).tabs.setOverlay(open),
    }),
    'protocols:answer': ({ promptId, open }, sender) => {
      runtimeOf(sender).tabs.answerExternalProtocol(promptId, open);
    },
    'downloads:pause': (id, sender) => {
      runtimeOf(sender).downloads.pause(id);
    },
    'downloads:resume': (id, sender) => {
      runtimeOf(sender).downloads.resume(id);
    },
    'downloads:cancel': (id, sender) => {
      runtimeOf(sender).downloads.cancel(id);
    },
    'downloads:show-in-folder': (id, sender) => {
      runtimeOf(sender).downloads.showInFolder(id);
    },
    'downloads:clear': (_input, sender) => {
      runtimeOf(sender).downloads.clearFinished();
    },
  };
}
