import { ARCHIVE_IDLE_TABS_CHOICES, type ArchiveIdleTabsAfter } from '../../../contracts/idle-tabs';
import { t } from '../../i18n';
import { Choice } from './Choice';
import { RadioGroup } from './RadioGroup';

const CHOICES: readonly ArchiveIdleTabsAfter[] = [null, ...ARCHIVE_IDLE_TABS_CHOICES];

/**
 * Guardar sozinho as abas paradas ao abrir o Glove (FEAT-135). Só faz sentido com "Reabrir as
 * abas" ligado: sem ele, as opções aparecem, mas desabilitadas.
 */
export function ArchiveIdleTabs({
  archiveIdleTabsAfter,
  enabled,
}: {
  archiveIdleTabsAfter: ArchiveIdleTabsAfter;
  enabled: boolean;
}) {
  const text = t.settings.startup;
  return (
    <fieldset className="settings-fieldset" disabled={!enabled}>
      <h4 id="settings-archive-idle">{text.archiveIdle}</h4>
      <p className="settings-hint">{text.archiveIdleHint}</p>
      <RadioGroup labelledBy="settings-archive-idle">
        {CHOICES.map((days) => (
          <Choice
            key={String(days)}
            label={text.archiveIdleChoice(days)}
            checked={archiveIdleTabsAfter === days}
            onSelect={() => {
              void window.glove.settings.setArchiveIdleTabsAfter(days);
            }}
          />
        ))}
      </RadioGroup>
    </fieldset>
  );
}
