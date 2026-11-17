import { CircleAlert } from 'lucide-react';
import type { TabLoadError } from '../../../contracts/browser-state';
import { t } from '../../i18n';

type PageErrorProps = { error: TabLoadError; onRetry: () => void };

/** Página de erro do Glove, desenhada no lugar da página que não carregou. */
export function PageError({ error, onRetry }: PageErrorProps) {
  return (
    <main className="page-error" role="alert">
      <CircleAlert size={36} className="page-error-icon" />
      <h1>{t.pageError.title}</h1>
      <p className="page-error-url">{error.url}</p>
      <p className="page-error-detail">{error.description}</p>
      <button type="button" onClick={onRetry}>
        {t.pageError.retry}
      </button>
    </main>
  );
}
