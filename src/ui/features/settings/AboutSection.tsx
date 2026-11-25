import { t } from '../../i18n';
import type { SettingsActions } from './SettingsPage';

/** Gerenciador de tarefas (FEAT-031) e licenças de terceiros (FEAT-028). */
export function AboutSection({
  onOpenTaskManager,
  onOpenLicenses,
}: Pick<SettingsActions, 'onOpenTaskManager' | 'onOpenLicenses'>) {
  const text = t.settings.about;
  return (
    <section aria-labelledby="settings-about">
      <h2 id="settings-about">{text.title}</h2>
      <ul className="settings-list">
        <li>
          <span>
            {text.taskManager}
            <small>{text.taskManagerHint}</small>
          </span>
          <button type="button" aria-label={text.taskManager} onClick={onOpenTaskManager}>
            {text.open}
          </button>
        </li>
        <li>
          <span>
            {text.licenses}
            <small>{text.licensesHint}</small>
          </span>
          <button type="button" aria-label={text.licenses} onClick={onOpenLicenses}>
            {text.open}
          </button>
        </li>
      </ul>
    </section>
  );
}
