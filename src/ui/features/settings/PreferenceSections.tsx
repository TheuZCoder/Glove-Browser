import type { ReactNode } from 'react';
import {
  APPEARANCES,
  RESOURCE_PROFILES,
  SEARCH_ENGINE_IDS,
  SEARCH_ENGINES,
  type SettingsState,
} from '../../../contracts/settings';
import { t } from '../../i18n';
import { SiteList } from '../../shared/SiteList';
import { ArchiveIdleTabs } from './ArchiveIdleTabs';
import { Choice } from './Choice';
import { RadioGroup } from './RadioGroup';
import type { SettingsActions } from './SettingsPage';
import { SwitchRow } from './SwitchRow';

type SectionProps = SettingsActions & { settings: SettingsState };

/** Buscador padrão (FEAT-008), com os atalhos de busca dentro (FEAT-117). */
export function SearchSection({
  settings,
  onSetSearchEngine,
  children,
}: SectionProps & { children?: ReactNode }) {
  return (
    <section aria-labelledby="settings-search">
      <h3 id="settings-search">{t.settings.search.title}</h3>
      <RadioGroup labelledBy="settings-search">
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
      </RadioGroup>
      {children}
    </section>
  );
}

/**
 * Aparência (FEAT-065): Sistema, Claro ou Escuro vale na hora; escurecer sites sem tema escuro
 * só vale depois de reiniciar, como os cookies de terceiros.
 */
export function AppearanceSection({
  settings,
  onSetAppearance,
  onSetForceDarkPages,
  onSetLessMotion,
  onSetBookmarksBar,
}: SectionProps) {
  const text = t.settings.appearance;
  return (
    <section aria-labelledby="settings-appearance">
      <h3 id="settings-appearance">{text.title}</h3>
      <RadioGroup labelledBy="settings-appearance" layout="cards">
        {APPEARANCES.map((appearance) => (
          <Choice
            key={appearance}
            label={text.options[appearance].name}
            hint={text.options[appearance].hint}
            checked={settings.appearance === appearance}
            onSelect={() => {
              onSetAppearance(appearance);
            }}
          />
        ))}
      </RadioGroup>
      <p className="settings-hint">{text.note}</p>
      <SwitchRow
        label={text.bookmarksBar}
        hint={<small>{text.bookmarksBarHint}</small>}
        checked={settings.bookmarksBar}
        onChange={onSetBookmarksBar}
      />
      <SwitchRow
        label={text.forceDark}
        hint={
          <>
            <small>{text.forceDarkHint}</small>
            {settings.forceDarkPages !== settings.forceDarkPagesNow && (
              <small className="settings-warning" data-testid="force-dark-restart-notice">
                {t.settings.privacy.restartNotice}
              </small>
            )}
          </>
        }
        checked={settings.forceDarkPages}
        onChange={onSetForceDarkPages}
      />
      <SwitchRow
        label={text.lessMotion}
        hint={
          <>
            <small>{text.lessMotionHint}</small>
            {settings.lessMotion !== settings.lessMotionNow && (
              <small className="settings-warning" data-testid="less-motion-restart-notice">
                {t.settings.privacy.restartNotice}
              </small>
            )}
          </>
        }
        checked={settings.lessMotion}
        onChange={onSetLessMotion}
      />
    </section>
  );
}

/**
 * Perfil de recursos (RF-RES-03), a economia na bateria (FEAT-080) e os sites liberados do limite
 * de CPU (FEAT-053).
 */
export function ResourcesSection({
  settings,
  onSetResourceProfile,
  onSetBatterySaver,
  onRemoveCpuException,
}: SectionProps) {
  const text = t.settings.resources;
  return (
    <section aria-labelledby="settings-resources">
      <h3 id="settings-resources">{text.title}</h3>
      <RadioGroup labelledBy="settings-resources" layout="stacked">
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
      </RadioGroup>
      <SwitchRow
        label={text.batterySaver}
        hint={
          <>
            <small>{text.batterySaverHint}</small>
            {settings.batterySavingNow && (
              <small className="settings-warning" data-testid="battery-saving-now">
                {text.batterySavingNow}
              </small>
            )}
          </>
        }
        checked={settings.batterySaver}
        onChange={onSetBatterySaver}
      />
      <h4>{t.cpuBudget.title}</h4>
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
  onSetSpellcheck,
  onRemoveVaultSite,
  onRemoveScriptsOffSite,
}: SectionProps) {
  const text = t.settings.privacy;
  return (
    <section aria-labelledby="settings-privacy">
      <h3 id="settings-privacy">{text.title}</h3>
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
      {settings.spellcheckAvailable && (
        <SwitchRow
          label={text.spellcheck}
          hint={<small>{text.spellcheckHint}</small>}
          checked={settings.spellcheck}
          onChange={onSetSpellcheck}
        />
      )}
      <h4>{t.vault.listTitle}</h4>
      <p className="settings-hint">{t.vault.listHint}</p>
      <SiteList
        label={t.vault.listTitle}
        sites={settings.vaultSites}
        empty={t.vault.empty}
        actionLabel={t.vault.remove}
        actionText={t.vault.removeShort}
        onAction={onRemoveVaultSite}
      />
      <h4>{t.scriptsOff.listTitle}</h4>
      <p className="settings-hint">{t.scriptsOff.listHint}</p>
      <SiteList
        label={t.scriptsOff.listTitle}
        sites={settings.scriptsOffSites}
        empty={t.scriptsOff.empty}
        actionLabel={t.scriptsOff.remove}
        actionText={t.scriptsOff.removeShort}
        onAction={onRemoveScriptsOffSite}
      />
      <h4>{t.fingerprinting.title}</h4>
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
      <h3 id="settings-startup">{text.title}</h3>
      <SwitchRow
        label={text.restore}
        hint={<small>{text.restoreHint}</small>}
        checked={settings.restoreSession}
        onChange={onSetRestoreSession}
      />
      <ArchiveIdleTabs
        archiveIdleTabsAfter={settings.archiveIdleTabsAfter}
        enabled={settings.restoreSession}
      />
    </section>
  );
}

/** Modo mini automático: o vídeo flutua ao sair da aba ou minimizar (FEAT-125). */
export function VideoSection({ settings, onSetAutoMiniPlayer }: SectionProps) {
  const text = t.settings.video;
  return (
    <section aria-labelledby="settings-video">
      <h3 id="settings-video">{text.title}</h3>
      <SwitchRow
        label={text.autoMiniPlayer}
        hint={<small>{text.autoMiniPlayerHint}</small>}
        checked={settings.autoMiniPlayer}
        onChange={onSetAutoMiniPlayer}
      />
    </section>
  );
}

/** Atualização automática (FEAT-027). */
export function UpdatesSection({ settings, onSetAutoUpdate }: SectionProps) {
  const text = t.settings.updates;
  return (
    <section aria-labelledby="settings-updates">
      <h3 id="settings-updates">{text.title}</h3>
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
      <h3 id="settings-downloads">{text.title}</h3>
      <SwitchRow
        label={text.ask}
        hint={<small>{text.askHint}</small>}
        checked={settings.askDownloadLocation}
        onChange={onSetAskDownloadLocation}
      />
    </section>
  );
}
