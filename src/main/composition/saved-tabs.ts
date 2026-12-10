import { join } from 'node:path';
import { app } from 'electron';
import { EventChannel } from '../../contracts/channels';
import { archiveIdleTabs } from '../application/idle-tab-archive';
import type { Logger } from '../application/ports';
import type { Preferences } from '../domain/preferences';
import type { SavedWindow } from '../domain/session/saved-session';
import { tabsToSave, type TabToSave } from '../domain/saved-tabs/saved-tabs';
import { SqliteSavedTabsRepository } from '../infrastructure/storage/sqlite-saved-tabs-repository';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import { showInUi, type BrowserRuntime } from './runtime';
import { createNormalWindows } from './normal-windows';
import { showTabMenu } from './tab-menu';

export type SavedTabsDependencies = {
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
  /** O site está em modo cofre (FEAT-060): a aba fecha sem deixar linha. */
  isVault: (url: string) => boolean;
  logger: Logger;
  /** Abre uma janela normal, nova ou uma que fechou (FEAT-148). */
  openWindow: (scope: 'normal', saved?: SavedWindow) => void;
};

/** O arquivo só abre no primeiro uso: quem nunca guarda abas não paga nada por ele. */
function lazyRepository(logger: Logger) {
  let repository: SqliteSavedTabsRepository | null = null;
  let closed = false;
  return {
    get: (): SqliteSavedTabsRepository | null => {
      if (closed) return null;
      repository ??= new SqliteSavedTabsRepository({
        path: join(app.getPath('userData'), 'saved-tabs.sqlite'),
        logger,
      });
      return repository;
    },
    close: () => {
      closed = true;
      repository?.close();
      repository = null;
    },
  };
}

/**
 * Ao abrir, com "Reabrir as abas" ligado: as janelas da sessão sem as abas paradas, que vão para
 * a lista num grupo (FEAT-135). Desligado, nada é lido; sem aba parada, o arquivo nem abre.
 */
function idleTabsArchive(store: () => SqliteSavedTabsRepository | null) {
  const archive = (tabs: readonly TabToSave[]): boolean => {
    const target = store();
    return target?.isOpen === true && target.save(tabs, Date.now()) >= tabs.length;
  };
  return (
    preferences: Pick<Preferences, 'restoreSession' | 'archiveIdleTabsAfter'>,
    session: { load: () => SavedWindow[] },
  ): SavedWindow[] =>
    preferences.restoreSession
      ? archiveIdleTabs(session.load(), {
          afterDays: preferences.archiveIdleTabsAfter,
          now: Date.now(),
          save: archive,
        })
      : [];
}

/**
 * "Guardar as abas desta janela" (FEAT-120): as abas saem da barra e da memória e viram linhas
 * num arquivo, lido só quando a página da lista abre. Só as janelas normais guardam.
 */
export function createSavedTabs(dependencies: SavedTabsDependencies) {
  const { runtimeOf, isVault, logger } = dependencies;
  const normalWindows = createNormalWindows(dependencies.openWindow);
  const { get: store, close } = lazyRepository(logger);

  /** Guarda e fecha as abas; devolve quantas foram para a lista. Falhou ao gravar, nada fecha. */
  const saveWindow = (runtime: BrowserRuntime): number => {
    const target = store();
    if (runtime.scope !== 'normal' || !target?.isOpen) return 0;
    const { ids, saved } = tabsToSave(runtime.tabs.snapshot(), isVault);
    if (ids.length === 0) return 0;
    const count = target.save(saved, Date.now());
    if (count < saved.length) return 0;
    for (const id of ids) runtime.tabs.close(id);
    return count;
  };

  const sessionToRestore = idleTabsArchive(store);

  const showList = (runtime: BrowserRuntime) => {
    showInUi(runtime, EventChannel.openSavedTabs);
  };

  /** Ctrl+Shift+G e o menu da aba: guarda e mostra a lista, para o usuário ver onde foram. */
  const saveAndShow = (runtime: BrowserRuntime) => {
    saveWindow(runtime);
    showList(runtime);
  };

  return {
    close,
    normalWindows,
    sessionToRestore,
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
      'saved-tabs:list': () => store()?.list() ?? [],
      'saved-tabs:open': (ids, sender) => {
        const { tabs } = runtimeOf(sender);
        // Cada uma entra logo depois da ativa: de trás para a frente, ficam na ordem da lista.
        for (const tab of (store()?.take(ids) ?? []).reverse()) {
          try {
            tabs.openInBackground(tab.url, tab.title);
          } catch {
            // No limite de abas, a que não coube volta para a lista.
            store()?.save([tab], Date.now());
          }
        }
      },
      'saved-tabs:remove': (ids) => {
        store()?.remove(ids);
      },
      // O menu da aba (FEAT-090) ganha os itens da janela.
      'tabs:show-menu': (tabId, sender) => {
        const runtime = runtimeOf(sender);
        const normal = runtime.scope === 'normal';
        const extras = [
          { label: 'Nova janela (Ctrl+N)', enabled: true, run: normalWindows.openNew },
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
        ];
        showTabMenu(runtime, tabId, extras, normalWindows.menu(runtime));
      },
    }),
  };
}
