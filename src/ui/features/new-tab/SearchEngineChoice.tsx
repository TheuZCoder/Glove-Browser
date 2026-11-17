import {
  SEARCH_ENGINE_IDS,
  SEARCH_ENGINES,
  type SearchEngineId,
} from '../../../contracts/settings';
import { t } from '../../i18n';

/** Escolha do buscador no primeiro uso (D-07). Some depois da escolha. */
export function SearchEngineChoice({ onChoose }: { onChoose: (id: SearchEngineId) => void }) {
  return (
    <section className="engine-choice" aria-labelledby="engine-choice-title">
      <strong id="engine-choice-title">{t.newTabPage.engineChoice.title}</strong>
      <small>{t.newTabPage.engineChoice.subtitle}</small>
      <div className="engine-choice-options">
        {SEARCH_ENGINE_IDS.map((id) => (
          <button
            type="button"
            key={id}
            onClick={() => {
              onChoose(id);
            }}
          >
            {SEARCH_ENGINES[id].name}
          </button>
        ))}
      </div>
    </section>
  );
}
