import type { SettingsState } from '../../../contracts/settings';
import { t } from '../../i18n';
import { useFocusAfterRemoval } from '../../shared/use-focus-after-removal';
import type { SettingsActions } from './SettingsPage';

type SitePermissionsSectionProps = Pick<SettingsActions, 'onRevokePermission'> & {
  settings: SettingsState;
};

/**
 * Decisões de permissão lembradas por site, para esquecer uma a uma (FEAT-006). Depois de
 * esquecer, o foco do teclado fica na lista (FEAT-137).
 */
export function SitePermissionsSection({
  settings,
  onRevokePermission,
}: SitePermissionsSectionProps) {
  const text = t.settings.permissions;
  const permissions = settings.sitePermissions;
  const { containerRef, mark } = useFocusAfterRemoval<HTMLElement>(permissions);
  return (
    <section aria-labelledby="settings-permissions" ref={containerRef}>
      <h3 id="settings-permissions">{text.title}</h3>
      {permissions.length === 0 ? (
        <p className="settings-empty" tabIndex={-1} data-empty-focus>
          {text.empty}
        </p>
      ) : (
        <ul className="settings-list" aria-label={text.title}>
          {permissions.map(({ site, kind, decision }) => (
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
                data-row-focus="forget"
                onClick={(event) => {
                  mark(event.currentTarget);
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
