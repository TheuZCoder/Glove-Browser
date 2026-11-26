import {
  RESOURCE_PROFILES,
  SEARCH_ENGINE_IDS,
  SEARCH_ENGINES,
  type SettingsState,
} from '../../../contracts/settings';
import { t } from '../../i18n';
import { SiteList } from '../../shared/SiteList';
import { Choice } from './Choice';
import type { SettingsActions } from './SettingsPage';
import { SwitchRow } from './SwitchRow';

type SectionProps = SettingsActions & { settings: SettingsState };

/** Buscador padrão (FEAT-008). */
export function SearchSection({ settings, onSetSearchEngine }: SectionProps) {
  return (
    <section aria-labelledby="settings-search">
      <h2 id="settings-search">{t.settings.search.title}</h2>
      <div role="radiogroup" aria-labelledby="settings-search" className="settings-options">
        {SEARCH_ENGINE_IDS.map((id) => (
          <Choice
            key={id}
            label={SEARCH_ENGINES[id].name}
            checked={settings.searchEngine === id}
            onSelect={() => {
              onSetSearchEngine(id);
            }}
          />
        ))}
      </div>
    </section>
  );
}

/** Perfil de recursos (RF-RES-03) e os sites liberados do limite de CPU (FEAT-053). */
export function ResourcesSection({
  settings,
  onSetResourceProfile,
  onRemoveCpuException,
}: SectionProps) {
  const text = t.settings.resources;
  return (
    <section aria-labelledby="settings-resources">
      <h2 id="settings-resources">{text.title}</h2>
      <div role="radiogroup" aria-labelledby="settings-resources" className="settings-options">
        {RESOURCE_PROFILES.map((profile) => (
          <Choice
            key={profile}
            label={text.profiles[profile].name}
            hint={text.profiles[profile].hint}
            checked={settings.resourceProfile === profile}
            onSelect={() => {
              onSetResourceProfile(profile);
            }}
          />
        ))}
      </div>
      <h3>{t.cpuBudget.title}</h3>
      <SiteList
        label={t.cpuBudget.title}
        sites={settings.cpuUnlimitedSites}
        empty={t.cpuBudget.empty}
        actionLabel={t.cpuBudget.limitAgain}
        actionText={t.cpuBudget.limitAgainShort}
        onAction={onRemoveCpuException}
      />
    </section>
  );
}

/** Cookies de terceiros: a mudança só vale depois de reiniciar (ADR-0011). */
export function PrivacySection({
  settings,
  onSetThirdPartyCookies,
  onForgetFingerprinter,
  onSetQuarantineExternalLinks,
  onRemoveVaultSite,
}: SectionProps) {
  const text = t.settings.privacy;
  return (
    <section aria-labelledby="settings-privacy">
      <h2 id="settings-privacy">{text.title}</h2>
      <SwitchRow
        label={text.thirdPartyCookies}
        hint={
          <>
            <small>{text.thirdPartyCookiesHint}</small>
            {settings.blockThirdPartyCookies !== settings.thirdPartyCookiesBlockedNow && (
              <small className="settings-warning" data-testid="restart-notice">
                {text.restartNotice}
              </small>
            )}
          </>
        }
        checked={settings.blockThirdPartyCookies}
        onChange={onSetThirdPartyCookies}
      />
      <SwitchRow
        label={t.quarantine.setting}
        hint={<small>{t.quarantine.settingHint}</small>}
        checked={settings.quarantineExternalLinks}
        onChange={onSetQuarantineExternalLinks}
      />
      <h3>{t.vault.listTitle}</h3>
      <p className="settings-hint">{t.vault.listHint}</p>
      <SiteList
        label={t.vault.listTitle}
        sites={settings.vaultSites}
        empty={t.vault.empty}
        actionLabel={t.vault.remove}
        actionText={t.vault.removeShort}
        onAction={onRemoveVaultSite}
      />
      <h3>{t.fingerprinting.title}</h3>
      <p className="settings-hint">{t.fingerprinting.hint}</p>
      <SiteList
        label={t.fingerprinting.title}
        sites={settings.learnedFingerprinters}
        empty={t.fingerprinting.empty}
        actionLabel={t.fingerprinting.forget}
        actionText={t.fingerprinting.forgetShort}
        onAction={onForgetFingerprinter}
      />
    </section>
  );
}

/** Ao abrir, reabrir as abas da última vez (FEAT-024). */
export function StartupSection({ settings, onSetRestoreSession }: SectionProps) {
  const text = t.settings.startup;
  return (
    <section aria-labelledby="settings-startup">
      <h2 id="settings-startup">{text.title}</h2>
      <SwitchRow
        label={text.restore}
        hint={<small>{text.restoreHint}</small>}
        checked={settings.restoreSession}
        onChange={onSetRestoreSession}
      />
    </section>
  );
}

/** Atualização automática (FEAT-027). */
export function UpdatesSection({ settings, onSetAutoUpdate }: SectionProps) {
  const text = t.settings.updates;
  return (
    <section aria-labelledby="settings-updates">
      <h2 id="settings-updates">{text.title}</h2>
      <SwitchRow
        label={text.auto}
        hint={
          <>
            <small>{text.autoHint}</small>
            <small data-testid="update-status">{text.status[settings.updateStatus]}</small>
          </>
        }
        checked={settings.autoUpdate}
        onChange={onSetAutoUpdate}
      />
    </section>
  );
}

/** Perguntar onde salvar cada download (FEAT-016). */
export function DownloadsSection({ settings, onSetAskDownloadLocation }: SectionProps) {
  const text = t.settings.downloads;
  return (
    <section aria-labelledby="settings-downloads">
      <h2 id="settings-downloads">{text.title}</h2>
      <SwitchRow
        label={text.ask}
        hint={<small>{text.askHint}</small>}
        checked={settings.askDownloadLocation}
        onChange={onSetAskDownloadLocation}
      />
    </section>
  );
}
