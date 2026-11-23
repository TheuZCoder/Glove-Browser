import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AboutInfo } from '../../../contracts/about';
import type { GloveError } from '../../../contracts/result';
import { t } from '../../i18n';

type LicensesPageProps = {
  onClose: () => void;
  onError: (error: GloveError) => void;
};

const COMMUNICATION_ERROR: GloveError = {
  code: 'INTERNAL',
  message: 'Falha de comunicação com o processo principal.',
};

/**
 * Avisos de licença de terceiros (FEAT-028). O texto vem do principal só quando a página abre e
 * sai da memória da UI quando ela fecha.
 */
export function LicensesPage({ onClose, onError }: LicensesPageProps) {
  const text = t.licenses;
  const [about, setAbout] = useState<AboutInfo | null>(null);

  useEffect(() => {
    let current = true;
    window.glove.app.about().then(
      (result) => {
        if (!current) return;
        if (result.ok) setAbout(result.value);
        else onError(result.error);
      },
      () => {
        if (current) onError(COMMUNICATION_ERROR);
      },
    );
    return () => {
      current = false;
    };
  }, [onError]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [onClose]);

  return (
    <main className="settings-page licenses-page" aria-labelledby="licenses-title">
      <div className="settings-content">
        <header className="settings-head">
          <h1 id="licenses-title">{text.title}</h1>
          <button type="button" className="icon-button" aria-label={text.close} onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        {about === null ? (
          <p className="history-note">{text.loading}</p>
        ) : (
          <>
            <p className="history-note">{text.version(about.version)}</p>
            <pre className="licenses-text" tabIndex={0} aria-label={text.title}>
              {about.notices}
            </pre>
          </>
        )}
      </div>
    </main>
  );
}
