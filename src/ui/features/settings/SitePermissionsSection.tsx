import type { SettingsState } from '../../../contracts/settings';
import { t } from '../../i18n';
import type { SettingsActions } from './SettingsPage';

type SitePermissionsSectionProps = Pick<SettingsActions, 'onRevokePermission'> & {
  settings: SettingsState;
};

/** Decisões de permissão lembradas por site, para esquecer uma a uma (FEAT-006). */
export function SitePermissionsSection({
  settings,
  onRevokePermission,
}: SitePermissionsSectionProps) {
  const text = t.settings.permissions;
  return (
    <section aria-labelledby="settings-permissions">
      <h3 id="settings-permissions">{text.title}</h3>
      {settings.sitePermissions.length === 0 ? (
        <p className="settings-empty">{text.empty}</p>
      ) : (
        <ul className="settings-list" aria-label={text.title}>
          {settings.sitePermissions.map(({ site, kind, decision }) => (
            <li key={`${site}:${kind}`}>
              <span>
                {site}
                <small>
                  {text.kinds[kind]}: {text.decision[decision]}
                </small>
              </span>
              <button
                type="button"
                aria-label={text.forget(site, text.kinds[kind])}
                onClick={() => {
                  onRevokePermission(site, kind);
                }}
              >
                {text.forgetShort}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
