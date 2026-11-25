import { useEffect, useState } from 'react';
import type { AboutInfo } from '../../../contracts/about';
import type { GloveError } from '../../../contracts/result';
import { t } from '../../i18n';
import { PageHead } from '../../shared/PageHead';
import { useEscape } from '../../shared/use-escape';
import { COMMUNICATION_ERROR } from '../../shared/use-command';

type LicensesPageProps = {
  onClose: () => void;
  onError: (error: GloveError) => void;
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

  useEscape(onClose);

  return (
    <main className="settings-page licenses-page" aria-labelledby="licenses-title">
      <div className="settings-content">
        <PageHead
          id="licenses-title"
          title={text.title}
          closeLabel={text.close}
          onClose={onClose}
        />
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
