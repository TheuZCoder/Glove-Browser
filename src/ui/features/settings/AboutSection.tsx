import { t } from '../../i18n';
import type { SettingsActions } from './SettingsPage';

/** O que o Glove enviou (FEAT-051), gerenciador de tarefas (FEAT-031) e licenças (FEAT-028). */
export function AboutSection({
  onOpenTaskManager,
  onOpenLicenses,
  onOpenConnections,
  onOpenTrackers,
}: Pick<
  SettingsActions,
  'onOpenTaskManager' | 'onOpenLicenses' | 'onOpenConnections' | 'onOpenTrackers'
>) {
  const text = t.settings.about;
  return (
    <section aria-labelledby="settings-about">
      <h3 id="settings-about">{text.title}</h3>
      <ul className="settings-list">
        <li>
          <span>
            {text.connections}
            <small>{text.connectionsHint}</small>
          </span>
          <button type="button" aria-label={text.connections} onClick={onOpenConnections}>
            {text.open}
          </button>
        </li>
        <li>
          <span>
            {text.trackers}
            <small>{text.trackersHint}</small>
          </span>
          <button type="button" aria-label={text.trackers} onClick={onOpenTrackers}>
            {text.open}
          </button>
        </li>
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
