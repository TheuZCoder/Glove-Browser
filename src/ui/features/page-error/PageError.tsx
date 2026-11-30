import { CircleAlert, OctagonAlert, ShieldAlert, WifiOff } from 'lucide-react';
import { useEffect } from 'react';
import type { TabLoadError } from '../../../contracts/browser-state';
import { t } from '../../i18n';

type PageErrorProps = {
  error: TabLoadError;
  onRetry: () => void;
  /** Abre em HTTP o site sem HTTPS (FEAT-011), ou o site perigoso (FEAT-119), depois do aviso. */
  onContinueInsecure: () => void;
  /** Sai do site perigoso: volta à página anterior ou fecha a aba (FEAT-119). */
  onBack: () => void;
};

/** Página de erro do Glove, desenhada no lugar da página que não carregou (RF-NAV-09). */
export function PageError({ error, onRetry, onContinueInsecure, onBack }: PageErrorProps) {
  const isOffline = error.kind === 'offline' && error.insecureUrl === undefined;

  // Sem internet: quando a conexão volta, tenta de novo sozinho.
  useEffect(() => {
    if (!isOffline) return;
    window.addEventListener('online', onRetry);
    return () => {
      window.removeEventListener('online', onRetry);
    };
  }, [isOffline, onRetry]);

  if (error.kind === 'dangerous') {
    return <DangerousSite error={error} onBack={onBack} onContinue={onContinueInsecure} />;
  }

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

/** Site da lista de golpe e malware (FEAT-119): voltar é o botão principal. */
function DangerousSite({
  error,
  onBack,
  onContinue,
}: {
  error: TabLoadError;
  onBack: () => void;
  onContinue: () => void;
}) {
  const copy = t.pageError.kinds.dangerous;
  return (
    <main className="page-error dangerous" role="alert" data-error-kind="dangerous">
      <OctagonAlert size={40} className="page-error-icon dangerous" />
      <h1>{copy.title}</h1>
      <p className="page-error-url">{error.url}</p>
      <p className="page-error-text">{copy.text}</p>
      <div className="page-error-actions">
        <button type="button" onClick={onBack} autoFocus>
          {t.pageError.dangerousBack}
        </button>
        <button type="button" className="secondary" onClick={onContinue}>
          {t.pageError.dangerousContinue}
        </button>
      </div>
    </main>
  );
}

function ErrorIcon({ kind }: { kind: TabLoadError['kind'] }) {
  if (kind === 'offline') return <WifiOff size={36} className="page-error-icon" />;
  if (kind === 'tls') return <ShieldAlert size={36} className="page-error-icon" />;
  return <CircleAlert size={36} className="page-error-icon" />;
}
