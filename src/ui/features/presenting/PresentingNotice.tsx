import { t } from '../../i18n';
import { PageHead } from '../../shared/PageHead';

type PresentingNoticeProps = {
  onClose: () => void;
  onStop: () => void;
};

/**
 * No lugar das páginas internas enquanto a tela é compartilhada (FEAT-061): histórico,
 * favoritos e configurações mostram sites que o usuário visitou.
 */
export function PresentingNotice({ onClose, onStop }: PresentingNoticeProps) {
  const text = t.presenting;
  return (
    <main className="settings-page" aria-labelledby="presenting-title">
      <div className="settings-content">
        <PageHead
          id="presenting-title"
          title={text.pageTitle}
          closeLabel={text.close}
          onClose={onClose}
        />
        <p className="history-note">{text.pageNote}</p>
        <div className="clear-data-actions">
          <button type="button" onClick={onStop}>
            {text.stop}
          </button>
        </div>
      </div>
    </main>
  );
}
