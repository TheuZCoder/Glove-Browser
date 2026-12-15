import { MonitorUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  ScreenSharePrompt as Prompt,
  ScreenShareSource,
} from '../../../contracts/screen-share';
import { t } from '../../i18n';

type ScreenSharePromptProps = {
  prompt: Prompt;
  onAnswer: (sourceId: string | null, audio: boolean) => void;
};

/**
 * `null` enquanto o sistema lê as telas e janelas. Cada pedido monta o diálogo de novo (`key`),
 * então a lista começa vazia.
 */
function useSources(promptId: number): ScreenShareSource[] | null {
  const [sources, setSources] = useState<ScreenShareSource[] | null>(null);
  useEffect(() => {
    let current = true;
    void window.glove.screenShare.sources(promptId).then((result) => {
      if (current) setSources(result.ok ? result.value : []);
    });
    return () => {
      current = false;
    };
  }, [promptId]);
  return sources;
}

/**
 * Escolher a tela ou janela que o site vai ver (FEAT-160). Sempre pergunta: nada é lembrado.
 * As miniaturas só existem enquanto o diálogo está aberto; Esc cancela.
 */
export function ScreenSharePrompt({ prompt, onAnswer }: ScreenSharePromptProps) {
  const text = t.screenShare;
  const sources = useSources(prompt.id);
  const [chosen, setChosen] = useState<string | null>(null);
  const [audio, setAudio] = useState(false);

  useEffect(() => {
    const cancelOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onAnswer(null, false);
    };
    window.addEventListener('keydown', cancelOnEscape);
    return () => {
      window.removeEventListener('keydown', cancelOnEscape);
    };
  }, [onAnswer]);

  return (
    <div
      className="permission-prompt screen-share-prompt"
      role="alertdialog"
      aria-labelledby="screen-share-title"
      aria-describedby="screen-share-note"
    >
      <div className="permission-icon">
        <MonitorUp size={22} />
      </div>
      <div className="permission-text">
        <strong id="screen-share-title">{text.title(prompt.site)}</strong>
        <small id="screen-share-note">{text.note}</small>
      </div>
      <SourceList sources={sources} chosen={chosen} onChoose={setChosen} />
      {prompt.canShareAudio && (
        <label className="screen-share-audio">
          <input
            type="checkbox"
            checked={audio}
            onChange={(event) => {
              setAudio(event.target.checked);
            }}
          />
          {text.audio}
        </label>
      )}
      <div className="permission-actions">
        <button
          type="button"
          onClick={() => {
            onAnswer(null, false);
          }}
        >
          {text.cancel}
        </button>
        <button
          type="button"
          className="primary"
          disabled={chosen === null}
          onClick={() => {
            onAnswer(chosen, audio);
          }}
        >
          {text.share}
        </button>
      </div>
    </div>
  );
}

type SourceListProps = {
  sources: ScreenShareSource[] | null;
  chosen: string | null;
  onChoose: (sourceId: string) => void;
};

function SourceList({ sources, chosen, onChoose }: SourceListProps) {
  const text = t.screenShare;
  if (sources === null) return <p className="screen-share-status">{text.loading}</p>;
  if (sources.length === 0) return <p className="screen-share-status">{text.empty}</p>;
  const groups = [
    { label: text.screens, items: sources.filter(({ kind }) => kind === 'screen') },
    { label: text.windows, items: sources.filter(({ kind }) => kind === 'window') },
  ].filter(({ items }) => items.length > 0);
  return (
    <div className="screen-share-sources">
      {groups.map(({ label, items }) => (
        <fieldset key={label}>
          <legend>{label}</legend>
          <div className="screen-share-grid">
            {items.map((source) => (
              <label key={source.id} className="screen-share-source">
                <input
                  type="radio"
                  name="screen-share-source"
                  value={source.id}
                  checked={chosen === source.id}
                  onChange={() => {
                    onChoose(source.id);
                  }}
                />
                {source.thumbnail ? (
                  <img src={source.thumbnail} alt="" />
                ) : (
                  <span className="screen-share-blank" aria-hidden="true" />
                )}
                <span className="screen-share-name">{source.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
