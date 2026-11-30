import { join } from 'node:path';
import { EventChannel } from '../../contracts/channels';
import type { Logger } from '../application/ports';
import { tabsToSave } from '../domain/saved-tabs/saved-tabs';
import { SqliteSavedTabsRepository } from '../infrastructure/storage/sqlite-saved-tabs-repository';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import { showInUi, type BrowserRuntime } from './runtime';
import { showTabMenu } from './tab-menu';

export type SavedTabsDependencies = {
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
  /** O site está em modo cofre (FEAT-060): a aba fecha sem deixar linha. */
  isVault: (url: string) => boolean;
  logger: Logger;
};

/**
 * "Guardar as abas desta janela" (FEAT-120): as abas saem da barra e da memória e viram linhas
 * num arquivo, lido só quando a página da lista abre. Só as janelas normais guardam.
 */
export function createSavedTabs({ runtimeOf, isVault, logger }: SavedTabsDependencies) {
  let repository: SqliteSavedTabsRepository | null = null;

  /** Guarda e fecha as abas; devolve quantas foram para a lista. Falhou ao gravar, nada fecha. */
  const saveWindow = (runtime: BrowserRuntime): number => {
    if (runtime.scope !== 'normal' || !repository?.isOpen) return 0;
    const { ids, saved } = tabsToSave(runtime.tabs.snapshot(), isVault);
    if (ids.length === 0) return 0;
    const count = repository.save(saved, Date.now());
    if (count < saved.length) return 0;
    for (const id of ids) runtime.tabs.close(id);
    return count;
  };

  const showList = (runtime: BrowserRuntime) => {
    showInUi(runtime, EventChannel.openSavedTabs);
  };

  /** Ctrl+Shift+G e o menu da aba: guarda e mostra a lista, para o usuário ver onde foram. */
  const saveAndShow = (runtime: BrowserRuntime) => {
    saveWindow(runtime);
    showList(runtime);
  };

  return {
    start(userDataPath: string) {
      repository = new SqliteSavedTabsRepository({
        path: join(userDataPath, 'saved-tabs.sqlite'),
        logger,
      });
    },
    close() {
      repository?.close();
      repository = null;
    },
    saveAndShow,
    handlers: (): Pick<
      IpcHandlers,
      | 'saved-tabs:save-window'
      | 'saved-tabs:list'
      | 'saved-tabs:open'
      | 'saved-tabs:remove'
      | 'tabs:show-menu'
    > => ({
      'saved-tabs:save-window': (_input, sender) => ({ saved: saveWindow(runtimeOf(sender)) }),
      'saved-tabs:list': () => repository?.list() ?? [],
      'saved-tabs:open': (ids, sender) => {
        const { tabs } = runtimeOf(sender);
        // Cada uma entra logo depois da ativa: de trás para a frente, ficam na ordem da lista.
        for (const tab of (repository?.take(ids) ?? []).reverse()) {
          try {
            tabs.openInBackground(tab.url, tab.title);
          } catch {
            // No limite de abas, a que não coube volta para a lista.
            repository?.save([tab], Date.now());
          }
        }
      },
      'saved-tabs:remove': (ids) => {
        repository?.remove(ids);
      },
      // O menu da aba (FEAT-090) ganha os itens da janela.
      'tabs:show-menu': (tabId, sender) => {
        const runtime = runtimeOf(sender);
        const normal = runtime.scope === 'normal';
        showTabMenu(runtime, tabId, [
          {
            label: 'Guardar as abas desta janela (Ctrl+Shift+G)',
            enabled: normal,
            run: () => {
              saveAndShow(runtime);
            },
          },
          {
            label: 'Ver abas guardadas',
            enabled: normal,
            run: () => {
              showList(runtime);
            },
          },
        ]);
      },
    }),
  };
}
