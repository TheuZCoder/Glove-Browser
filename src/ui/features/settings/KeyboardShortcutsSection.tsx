import { Fragment } from 'react';
import { t } from '../../i18n';
import {
  keysOf,
  SHORTCUT_GROUP_IDS,
  SHORTCUT_GROUPS,
  type ShortcutRow,
} from './keyboard-shortcuts';

/** "Ctrl+Tab ou Ctrl+PgDn"; numa sequência, "Ctrl+1 a Ctrl+8". */
function ShortcutKeys({ row }: { row: ShortcutRow }) {
  const text = t.settings.keyboardShortcuts;
  const separator = ` ${row.range ? text.through : text.or} `;
  return keysOf(row).map((key, index) => (
    <Fragment key={key}>
      {index > 0 && separator}
      <kbd>{key}</kbd>
    </Fragment>
  ));
}

/**
 * Lista dos atalhos de teclado (FEAT-146), só para ler. Vem da mesma tabela que o principal usa
 * para executar cada atalho, então nunca mostra uma tecla que não funciona.
 */
export function KeyboardShortcutsSection() {
  const text = t.settings.keyboardShortcuts;
  return (
    <section aria-labelledby="settings-keyboardShortcuts">
      <h3 id="settings-keyboardShortcuts">{text.title}</h3>
      <p className="settings-hint">{text.hint}</p>
      {SHORTCUT_GROUP_IDS.map((group) => (
        <div key={group} className="shortcut-group">
          <h4 id={`shortcut-group-${group}`}>{text.groups[group]}</h4>
          <dl className="shortcut-list" aria-labelledby={`shortcut-group-${group}`}>
            {SHORTCUT_GROUPS[group].map((row) => (
              <div key={row.label} className="shortcut-row">
                <dt>{text.labels[row.label]}</dt>
                <dd>
                  <ShortcutKeys row={row} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      <p className="settings-hint">{text.newTabClick}</p>
      <p className="settings-hint">{text.addressCompletion}</p>
      <p className="settings-hint">{text.historyList}</p>
    </section>
  );
}
