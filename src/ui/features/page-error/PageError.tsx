import { CircleAlert, ShieldAlert, WifiOff } from 'lucide-react';
import { useEffect } from 'react';
import type { TabLoadError } from '../../../contracts/browser-state';
import { t } from '../../i18n';

type PageErrorProps = {
  error: TabLoadError;
  onRetry: () => void;
  /** Abre em HTTP o site sem HTTPS, depois do aviso (FEAT-011). */
  onContinueInsecure: () => void;
};

/** Página de erro do Glove, desenhada no lugar da página que não carregou (RF-NAV-09). */
export function PageError({ error, onRetry, onContinueInsecure }: PageErrorProps) {
  const isOffline = error.kind === 'offline' && error.insecureUrl === undefined;

  // Sem internet: quando a conexão volta, tenta de novo sozinho.
  useEffect(() => {
    if (!isOffline) return;
    window.addEventListener('online', onRetry);
    return () => {
      window.removeEventListener('online', onRetry);
    };
  }, [isOffline, onRetry]);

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

  const copy = t.pageError.kinds[error.kind];
  return (
    <main className="page-error" role="alert" data-error-kind={error.kind}>
      <ErrorIcon kind={error.kind} />
      <h1>{copy.title}</h1>
      <p className="page-error-url">{error.url}</p>
      <p className="page-error-text">{copy.text}</p>
      <p className="page-error-detail">{error.description}</p>
      <button type="button" onClick={onRetry}>
        {t.pageError.retry}
      </button>
    </main>
  );
}

function ErrorIcon({ kind }: { kind: TabLoadError['kind'] }) {
  if (kind === 'offline') return <WifiOff size={36} className="page-error-icon" />;
  if (kind === 'tls') return <ShieldAlert size={36} className="page-error-icon" />;
  return <CircleAlert size={36} className="page-error-icon" />;
}
