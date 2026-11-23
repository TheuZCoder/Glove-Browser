import { X } from 'lucide-react';
import { useEffect } from 'react';
import type { BlockerState } from '../../../contracts/browser-state';
import type { PermissionKind } from '../../../contracts/permissions';
import {
  RESOURCE_PROFILES,
  SEARCH_ENGINE_IDS,
  SEARCH_ENGINES,
  type ResourceProfile,
  type SearchEngineId,
  type SettingsState,
} from '../../../contracts/settings';
import { t } from '../../i18n';
import { Switch } from '../../shared/Switch';
import { ClearDataSection } from './ClearDataSection';
import { CustomFiltersSection } from './CustomFiltersSection';
import { ProxySection } from './ProxySection';

export type SettingsActions = {
  onClose: () => void;
  onSetSearchEngine: (id: SearchEngineId) => void;
  onSetResourceProfile: (profile: ResourceProfile) => void;
  onSetThirdPartyCookies: (block: boolean) => void;
  onSetAskDownloadLocation: (ask: boolean) => void;
  onSetRestoreSession: (restore: boolean) => void;
  onSetAutoUpdate: (enabled: boolean) => void;
  onToggleBlocker: () => void;
  onSetFilterUpdates: (enabled: boolean) => void;
  onRemoveException: (site: string) => void;
  onRevokePermission: (site: string, kind: PermissionKind) => void;
  onOpenLicenses: () => void;
  onOpenTaskManager: () => void;
};

type SettingsPageProps = SettingsActions & {
  settings: SettingsState;
  blocker: BlockerState;
};

/**
 * Página de configurações (FEAT-008, RF-DAT-05). Desenhada pela UI por cima da área da
 * página, como os painéis (BUG-001). Toda mudança vale na hora, exceto cookies de terceiros.
 */
export function SettingsPage(props: SettingsPageProps) {
  const { settings, blocker, onClose } = props;
  const text = t.settings;

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [onClose]);

  return (
    <main className="settings-page" aria-labelledby="settings-title">
      <div className="settings-content">
        <header className="settings-head">
          <h1 id="settings-title">{text.title}</h1>
          <button type="button" className="icon-button" aria-label={text.close} onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        <section aria-labelledby="settings-search">
          <h2 id="settings-search">{text.search.title}</h2>
          <div role="radiogroup" aria-labelledby="settings-search" className="settings-options">
            {SEARCH_ENGINE_IDS.map((id) => (
              <Choice
                key={id}
                label={SEARCH_ENGINES[id].name}
                checked={settings.searchEngine === id}
                onSelect={() => {
                  props.onSetSearchEngine(id);
                }}
              />
            ))}
          </div>
        </section>

        <section aria-labelledby="settings-resources">
          <h2 id="settings-resources">{text.resources.title}</h2>
          <div role="radiogroup" aria-labelledby="settings-resources" className="settings-options">
            {RESOURCE_PROFILES.map((profile) => (
              <Choice
                key={profile}
                label={text.resources.profiles[profile].name}
                hint={text.resources.profiles[profile].hint}
                checked={settings.resourceProfile === profile}
                onSelect={() => {
                  props.onSetResourceProfile(profile);
                }}
              />
            ))}
          </div>
        </section>

        <section aria-labelledby="settings-privacy">
          <h2 id="settings-privacy">{text.privacy.title}</h2>
          <div className="settings-row">
            <span>
              {text.privacy.thirdPartyCookies}
              <small>{text.privacy.thirdPartyCookiesHint}</small>
              {settings.blockThirdPartyCookies !== settings.thirdPartyCookiesBlockedNow && (
                <small className="settings-warning" data-testid="restart-notice">
                  {text.privacy.restartNotice}
                </small>
              )}
            </span>
            <Switch
              label={text.privacy.thirdPartyCookies}
              checked={settings.blockThirdPartyCookies}
              onChange={props.onSetThirdPartyCookies}
            />
          </div>
        </section>

        <ClearDataSection />

        <ProxySection proxy={settings.proxy} />

        <section aria-labelledby="settings-startup">
          <h2 id="settings-startup">{text.startup.title}</h2>
          <div className="settings-row">
            <span>
              {text.startup.restore}
              <small>{text.startup.restoreHint}</small>
            </span>
            <Switch
              label={text.startup.restore}
              checked={settings.restoreSession}
              onChange={props.onSetRestoreSession}
            />
          </div>
        </section>

        <section aria-labelledby="settings-updates">
          <h2 id="settings-updates">{text.updates.title}</h2>
          <div className="settings-row">
            <span>
              {text.updates.auto}
              <small>{text.updates.autoHint}</small>
              <small data-testid="update-status">
                {text.updates.status[settings.updateStatus]}
              </small>
            </span>
            <Switch
              label={text.updates.auto}
              checked={settings.autoUpdate}
              onChange={props.onSetAutoUpdate}
            />
          </div>
        </section>

        <section aria-labelledby="settings-downloads">
          <h2 id="settings-downloads">{text.downloads.title}</h2>
          <div className="settings-row">
            <span>
              {text.downloads.ask}
              <small>{text.downloads.askHint}</small>
            </span>
            <Switch
              label={text.downloads.ask}
              checked={settings.askDownloadLocation}
              onChange={props.onSetAskDownloadLocation}
            />
          </div>
        </section>

        <section aria-labelledby="settings-blocker">
          <h2 id="settings-blocker">{text.blocker.title}</h2>
          <div className="settings-row">
            <span>{t.protection.toggleLabel}</span>
            <Switch
              label={t.protection.toggleLabel}
              checked={blocker.enabled}
              onChange={props.onToggleBlocker}
            />
          </div>
          <div className="settings-row">
            <span>
              {t.protection.filterUpdatesLabel}
              <small>
                {t.protection.filterLists(blocker.filters.updatedAt, blocker.filters.updateFailed)}
              </small>
            </span>
            <Switch
              label={t.protection.filterUpdatesLabel}
              checked={blocker.filters.updatesEnabled}
              onChange={props.onSetFilterUpdates}
            />
          </div>
          <CustomFiltersSection />
          <h3>{text.blocker.exceptions}</h3>
          {blocker.exceptions.length === 0 ? (
            <p className="settings-empty">{text.blocker.noExceptions}</p>
          ) : (
            <ul className="settings-list" aria-label={text.blocker.exceptions}>
              {blocker.exceptions.map((site) => (
                <li key={site}>
                  <span>{site}</span>
                  <button
                    type="button"
                    aria-label={text.blocker.protectAgain(site)}
                    onClick={() => {
                      props.onRemoveException(site);
                    }}
                  >
                    {text.blocker.protectAgainShort}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="settings-permissions">
          <h2 id="settings-permissions">{text.permissions.title}</h2>
          {settings.sitePermissions.length === 0 ? (
            <p className="settings-empty">{text.permissions.empty}</p>
          ) : (
            <ul className="settings-list" aria-label={text.permissions.title}>
              {settings.sitePermissions.map(({ site, kind, decision }) => (
                <li key={`${site}:${kind}`}>
                  <span>
                    {site}
                    <small>
                      {text.permissions.kinds[kind]}: {text.permissions.decision[decision]}
                    </small>
                  </span>
                  <button
                    type="button"
                    aria-label={text.permissions.forget(site, text.permissions.kinds[kind])}
                    onClick={() => {
                      props.onRevokePermission(site, kind);
                    }}
                  >
                    {text.permissions.forgetShort}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="settings-about">
          <h2 id="settings-about">{text.about.title}</h2>
          <ul className="settings-list">
            <li>
              <span>
                {text.about.taskManager}
                <small>{text.about.taskManagerHint}</small>
              </span>
              <button
                type="button"
                aria-label={text.about.taskManager}
                onClick={props.onOpenTaskManager}
              >
                {text.about.open}
              </button>
            </li>
            <li>
              <span>
                {text.about.licenses}
                <small>{text.about.licensesHint}</small>
              </span>
              <button type="button" aria-label={text.about.licenses} onClick={props.onOpenLicenses}>
                {text.about.open}
              </button>
            </li>
          </ul>
        </section>
      </div>
    </main>
  );
}

function Choice({
  label,
  hint,
  checked,
  onSelect,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      className={`settings-choice ${checked ? 'checked' : ''}`}
      onClick={onSelect}
    >
      <strong>{label}</strong>
      {hint && <small>{hint}</small>}
    </button>
  );
}
