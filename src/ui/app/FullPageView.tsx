import type { BrowserState } from '../../contracts/browser-state';
import type { GloveError } from '../../contracts/result';
import { LicensesPage } from '../features/about/LicensesPage';
import { ConnectionsPage } from '../features/connections/ConnectionsPage';
import { TrackersPage } from '../features/trackers/TrackersPage';
import { BookmarksPage } from '../features/bookmarks/BookmarksPage';
import { HistoryPage } from '../features/history/HistoryPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { SavedTabsPage } from '../features/saved-tabs/SavedTabsPage';
import { TaskManagerPage } from '../features/task-manager/TaskManagerPage';
import type { useCommand } from '../shared/use-command';
import { PresentingNotice } from '../features/presenting/PresentingNotice';
import type { FullPage, SettingsJump } from './use-full-page';

type FullPageViewProps = {
  page: FullPage;
  /** As configurações abrem já nesta seção (Ctrl+Shift+Delete, FEAT-161). */
  settingsAt: SettingsJump | null;
  state: Pick<BrowserState, 'settings' | 'blocker' | 'isPrivate' | 'presenting'>;
  run: ReturnType<typeof useCommand>;
  onError: (error: GloveError) => void;
  onNavigate: (address: string) => void;
  onShow: (page: FullPage | null) => void;
  /** Estável entre renderizações: as páginas ligam o Esc a ele. */
  onClose: () => void;
};

/** A página que cobre a área da página: configurações, histórico, favoritos, licenças, tarefas. */
export function FullPageView(props: FullPageViewProps) {
  const { page, settingsAt, state, run, onError, onNavigate, onShow, onClose: close } = props;
  const openUrl = (url: string) => {
    onShow(null);
    onNavigate(url);
  };

  // Com a tela compartilhada, nenhuma página interna aparece (FEAT-061).
  if (state.presenting) {
    return (
      <PresentingNotice
        onClose={close}
        onStop={() => {
          run(window.glove.browser.togglePresenting());
        }}
      />
    );
  }

  switch (page) {
    case 'settings':
      return (
        <SettingsView
          state={state}
          settingsAt={settingsAt}
          run={run}
          onShow={onShow}
          onClose={close}
        />
      );
    case 'tasks':
      return <TaskManagerPage onClose={close} onError={onError} />;
    case 'connections':
      return <ConnectionsPage onClose={close} onError={onError} />;
    case 'trackers':
      return <TrackersPage isPrivate={state.isPrivate} onClose={close} onError={onError} />;
    case 'licenses':
      return (
        <LicensesPage
          onClose={() => {
            onShow('settings');
          }}
          onError={onError}
        />
      );
    case 'history':
      return (
        <HistoryPage
          isPrivate={state.isPrivate}
          onClose={close}
          onOpen={openUrl}
          onError={onError}
        />
      );
    case 'saved-tabs':
      return <SavedTabsPage isPrivate={state.isPrivate} onClose={close} onError={onError} />;
    case 'bookmarks':
      return <BookmarksPage onClose={close} onOpen={openUrl} onError={onError} />;
  }
}

/** As listas de sites das configurações (tirar um site de cada uma) e o corretor (FEAT-099). */
function siteListActions(run: FullPageViewProps['run']) {
  const { settings } = window.glove;
  return {
    onRemoveCpuException: (site: string) => {
      run(settings.removeCpuException(site));
    },
    onForgetFingerprinter: (site: string) => {
      run(settings.forgetFingerprinter(site));
    },
    onRemoveVaultSite: (site: string) => {
      run(settings.removeVaultSite(site));
    },
    onRemoveScriptsOffSite: (site: string) => {
      run(settings.removeScriptsOffSite(site));
    },
    onSetSpellcheck: (enabled: boolean) => {
      run(settings.setSpellcheck(enabled));
    },
  };
}

/** Os links das configurações para outras páginas internas: licenças, tarefas, conexões. */
function internalPageLinks(onShow: FullPageViewProps['onShow']) {
  return {
    onOpenLicenses: () => {
      onShow('licenses');
    },
    onOpenTaskManager: () => {
      onShow('tasks');
    },
    onOpenConnections: () => {
      onShow('connections');
    },
    onOpenTrackers: () => {
      onShow('trackers');
    },
  };
}

/** As configurações ligadas a `window.glove` (FEAT-008, RF-DAT-05). */
function SettingsView({
  state,
  settingsAt,
  run,
  onShow,
  onClose,
}: Pick<FullPageViewProps, 'state' | 'settingsAt' | 'run' | 'onShow' | 'onClose'>) {
  const { settings, blocker, permissions } = window.glove;
  return (
    <SettingsPage
      settings={state.settings}
      blocker={state.blocker}
      openAt={settingsAt}
      onClose={onClose}
      onSetSearchEngine={(id) => {
        run(settings.setSearchEngine(id));
      }}
      onSetAppearance={(appearance) => {
        run(settings.setAppearance(appearance));
      }}
      onSetForceDarkPages={(force) => {
        run(settings.setForceDarkPages(force));
      }}
      onSetLessMotion={(less) => {
        run(settings.setLessMotion(less));
      }}
      onSetAutoMiniPlayer={(auto) => {
        run(settings.setAutoMiniPlayer(auto));
      }}
      onSetBookmarksBar={(shown) => {
        run(settings.setBookmarksBar(shown));
      }}
      onSetResourceProfile={(profile) => {
        run(settings.setResourceProfile(profile));
      }}
      onSetBatterySaver={(saver) => {
        run(settings.setBatterySaver(saver));
      }}
      onSetThirdPartyCookies={(block) => {
        run(settings.setThirdPartyCookies(block));
      }}
      onSetAskDownloadLocation={(ask) => {
        run(settings.setAskDownloadLocation(ask));
      }}
      onSetQuarantineExternalLinks={(quarantine) => {
        run(settings.setQuarantineExternalLinks(quarantine));
      }}
      onSetRestoreSession={(restore) => {
        run(settings.setRestoreSession(restore));
      }}
      onSetAutoUpdate={(enabled) => {
        run(settings.setAutoUpdate(enabled));
      }}
      onToggleBlocker={() => {
        run(blocker.toggle());
      }}
      onSetFilterUpdates={(enabled) => {
        run(blocker.setFilterUpdates(enabled));
      }}
      onRemoveException={(site) => {
        run(settings.removeSiteException(site));
      }}
      onRevokePermission={(site, kind) => {
        run(permissions.revoke(site, kind));
      }}
      {...internalPageLinks(onShow)}
      {...siteListActions(run)}
    />
  );
}
