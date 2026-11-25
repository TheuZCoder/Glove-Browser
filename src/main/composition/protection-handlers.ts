import type { BlockerService } from '../application/blocker-service';
import type { CustomFiltersService } from '../application/custom-filters-service';
import type { PreferencesStore } from '../application/save-preferences';
import { setFilterUpdates } from '../application/set-filter-updates';
import { toggleProtection } from '../application/toggle-protection';
import { toggleSiteProtection } from '../application/toggle-site-protection';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

export type ProtectionHandlerDependencies = {
  store: PreferencesStore;
  blocker: BlockerService;
  customFilters: CustomFiltersService;
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
};

/** O bloqueador: ligar e desligar, por site (FEAT-002), listas (FEAT-003) e filtros (FEAT-032). */
export function protectionHandlers({
  store,
  blocker,
  customFilters,
  runtimeOf,
}: ProtectionHandlerDependencies): Pick<
  IpcHandlers,
  | 'filters:get-custom'
  | 'filters:set-rules'
  | 'filters:add-list'
  | 'filters:remove-list'
  | 'blocker:toggle'
  | 'blocker:set-filter-updates'
  | 'blocker:toggle-site'
> {
  return {
    'filters:get-custom': () => customFilters.get(),
    'filters:set-rules': (text) => customFilters.setRules(text),
    'filters:add-list': (url) => customFilters.addList(url),
    'filters:remove-list': (url) => customFilters.removeList(url),
    'blocker:toggle': (_input, sender) => {
      const { tabs } = runtimeOf(sender);
      return toggleProtection({
        ...store,
        blocker,
        reloadActiveTab: () => {
          tabs.reload();
        },
      });
    },
    'blocker:set-filter-updates': (enabled) =>
      setFilterUpdates({ ...store, blocker, now: Date.now }, enabled),
    'blocker:toggle-site': (_input, sender) => {
      const { tabs, scope } = runtimeOf(sender);
      return toggleSiteProtection({
        ...store,
        blocker,
        scope,
        activeSite: () => tabs.activeSite(),
        reloadActiveTab: () => {
          tabs.reload();
        },
      });
    },
  };
}
