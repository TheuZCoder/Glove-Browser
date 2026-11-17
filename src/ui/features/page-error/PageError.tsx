import { CircleAlert, ShieldAlert } from 'lucide-react';
import type { TabLoadError } from '../../../contracts/browser-state';
import { t } from '../../i18n';

type PageErrorProps = {
  error: TabLoadError;
  onRetry: () => void;
  /** Abre em HTTP o site sem HTTPS, depois do aviso (FEAT-011). */
  onContinueInsecure: () => void;
};

/** Página de erro do Glove, desenhada no lugar da página que não carregou. */
export function PageError({ error, onRetry, onContinueInsecure }: PageErrorProps) {
  if (error.insecureUrl !== undefined) {
    return (
      <main className="page-error" role="alert">
        <ShieldAlert size={36} className="page-error-icon insecure" />
        <h1>{t.pageError.httpsUnavailableTitle}</h1>
        <p className="page-error-url">{error.insecureUrl}</p>
        <p className="page-error-text">{t.pageError.httpsUnavailableText}</p>
        <p className="page-error-detail">{error.description}</p>
        <div className="page-error-actions">
          <button type="button" onClick={onRetry}>
            {t.pageError.retryHttps}
          </button>
          <button type="button" className="secondary" onClick={onContinueInsecure}>
            {t.pageError.continueInsecure}
          </button>
        </div>
      </main>
    );
  }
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
