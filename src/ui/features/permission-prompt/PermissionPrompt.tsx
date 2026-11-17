import { ShieldQuestion } from 'lucide-react';
import { useEffect } from 'react';
import type { PermissionAnswer, PermissionPrompt as Prompt } from '../../../contracts/permissions';
import { t } from '../../i18n';

type PermissionPromptProps = {
  prompt: Prompt;
  onAnswer: (answer: PermissionAnswer) => void;
};

/**
 * Diálogo de permissão (FEAT-006). Mostra o site que pede e o que ele pede. Fechar com Esc nega
 * só desta vez: nada é concedido sem uma escolha explícita.
 */
export function PermissionPrompt({ prompt, onAnswer }: PermissionPromptProps) {
  useEffect(() => {
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onAnswer('dismiss');
    };
    window.addEventListener('keydown', dismissOnEscape);
    return () => {
      window.removeEventListener('keydown', dismissOnEscape);
    };
  }, [onAnswer]);

  return (
    <div
      className="permission-prompt"
      role="alertdialog"
      aria-labelledby="permission-prompt-title"
      aria-describedby="permission-prompt-kinds"
    >
      <div className="permission-icon">
        <ShieldQuestion size={22} />
      </div>
      <div className="permission-text">
        <strong id="permission-prompt-title">
          <span data-testid="permission-site">{prompt.site}</span> {t.permissions.wants}
        </strong>
        <ul id="permission-prompt-kinds">
          {prompt.kinds.map((kind) => (
            <li key={kind}>{t.permissions.kinds[kind]}</li>
          ))}
        </ul>
        {!prompt.canRemember && <small>{t.permissions.privateNote}</small>}
      </div>
      <div className="permission-actions">
        <button
          type="button"
          onClick={() => {
            onAnswer('block');
          }}
        >
          {t.permissions.block}
        </button>
        {prompt.canRemember && (
          <button
            type="button"
            onClick={() => {
              onAnswer('allow-always');
            }}
          >
            {t.permissions.allowAlways}
          </button>
        )}
        <button
          type="button"
          className="primary"
          onClick={() => {
            onAnswer('allow-once');
          }}
        >
          {t.permissions.allowOnce}
        </button>
      </div>
    </div>
  );
}
