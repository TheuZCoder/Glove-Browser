import type { BlockerState } from '../../../contracts/browser-state';
import { t } from '../../i18n';
import { CustomFiltersSection } from './CustomFiltersSection';
import type { SettingsActions } from './SettingsPage';
import { SwitchRow } from './SwitchRow';

type BlockerSectionProps = Pick<
  SettingsActions,
  'onToggleBlocker' | 'onSetFilterUpdates' | 'onRemoveException'
> & { blocker: BlockerState };

/** Bloqueador: ligar, atualizar listas, regras próprias e sites sem proteção (FEAT-002..003). */
export function BlockerSection(props: BlockerSectionProps) {
  const { blocker } = props;
  const text = t.settings.blocker;
  return (
    <section aria-labelledby="settings-blocker">
      <h3 id="settings-blocker">{text.title}</h3>
      <SwitchRow
        label={t.protection.toggleLabel}
        checked={blocker.enabled}
        onChange={props.onToggleBlocker}
      />
      <SwitchRow
        label={t.protection.filterUpdatesLabel}
        hint={
          <small>
            {t.protection.filterLists(blocker.filters.updatedAt, blocker.filters.updateFailed)}
          </small>
        }
        checked={blocker.filters.updatesEnabled}
        onChange={props.onSetFilterUpdates}
      />
      <CustomFiltersSection />
      <h4>{text.exceptions}</h4>
      {blocker.exceptions.length === 0 ? (
        <p className="settings-empty">{text.noExceptions}</p>
      ) : (
        <ul className="settings-list" aria-label={text.exceptions}>
          {blocker.exceptions.map((site) => (
            <li key={site}>
              <span>{site}</span>
              <button
                type="button"
                aria-label={text.protectAgain(site)}
                onClick={() => {
                  props.onRemoveException(site);
                }}
              >
                {text.protectAgainShort}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
