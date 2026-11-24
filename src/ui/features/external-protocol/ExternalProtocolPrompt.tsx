import { ExternalLink } from 'lucide-react';
import { useEffect } from 'react';
import type { ExternalProtocolPrompt as Prompt } from '../../../contracts/external-protocols';
import { t } from '../../i18n';

type ExternalProtocolPromptProps = {
  prompt: Prompt;
  onAnswer: (open: boolean) => void;
};

/**
 * Confirmação antes de entregar um endereço a outro aplicativo (FEAT-012, RNF-SEG-05). Mostra
 * quem pede e o endereço inteiro; Esc cancela.
 */
export function ExternalProtocolPrompt({ prompt, onAnswer }: ExternalProtocolPromptProps) {
  useEffect(() => {
    const cancelOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onAnswer(false);
    };
    window.addEventListener('keydown', cancelOnEscape);
    return () => {
      window.removeEventListener('keydown', cancelOnEscape);
    };
  }, [onAnswer]);

  return (
    <div
      className="permission-prompt"
      role="alertdialog"
      aria-labelledby="external-protocol-title"
      aria-describedby="external-protocol-url"
    >
      <div className="permission-icon">
        <ExternalLink size={22} />
      </div>
      <div className="permission-text">
        <strong id="external-protocol-title">
          {t.externalProtocol.title(prompt.site, t.externalProtocol.app(prompt.scheme))}
        </strong>
        <p className="external-protocol-url" id="external-protocol-url">
          {prompt.url}
        </p>
        <small>{t.externalProtocol.note}</small>
      </div>
      <div className="permission-actions">
        <button
          type="button"
          onClick={() => {
            onAnswer(false);
          }}
        >
          {t.externalProtocol.cancel}
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => {
            onAnswer(true);
          }}
        >
          {t.externalProtocol.open}
        </button>
      </div>
    </div>
  );
}
