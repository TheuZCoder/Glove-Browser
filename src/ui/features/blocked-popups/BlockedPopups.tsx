import { AppWindow, ExternalLink, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { t } from '../../i18n';

type BlockedPopupsProps = {
  /** Pop-ups bloqueados na página da aba ativa, do mais antigo ao mais novo. */
  popups: readonly string[];
  onOpenPopup: (index: number) => void;
  /** Avisado quando a lista abre ou fecha, para a página sair da frente (BUG-001). */
  onOpenChange: (open: boolean) => void;
};

/** Aviso de pop-up bloqueado na barra, com a lista para abrir algum numa aba (FEAT-009). */
export function BlockedPopups({ popups, onOpenPopup, onOpenChange }: BlockedPopupsProps) {
  const [open, setOpenState] = useState(false);
  const hasPopups = popups.length > 0;
  // Sem pop-ups a lista fecha, para não reabrir sozinha no próximo bloqueio.
  const [hadPopups, setHadPopups] = useState(hasPopups);
  if (hadPopups !== hasPopups) {
    setHadPopups(hasPopups);
    if (!hasPopups) setOpenState(false);
  }
  const isOpen = open && hasPopups;

  // Enquanto a lista está aberta, a página sai da frente e Esc fecha.
  useEffect(() => {
    if (!isOpen) return;
    onOpenChange(true);
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenState(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      onOpenChange(false);
    };
  }, [isOpen, onOpenChange]);

  if (!hasPopups) return null;

  return (
    <div className="protection-wrap">
      <button
        type="button"
        className="popup-button"
        title={t.popups.buttonTitle}
        aria-label={t.popups.buttonLabel(popups.length)}
        aria-expanded={isOpen}
        onClick={() => {
          setOpenState(!isOpen);
        }}
      >
        <AppWindow size={17} />
        <span className="blocked-badge">{popups.length}</span>
      </button>
      {isOpen && (
        <div className="protection-popover" role="dialog" aria-label={t.popups.title}>
          <div className="popover-head">
            <div className="popover-shield popup-shield">
              <AppWindow size={21} />
            </div>
            <div>
              <strong>{t.popups.title}</strong>
              <small>{t.popups.subtitle}</small>
            </div>
            <button
              type="button"
              aria-label={t.popups.close}
              onClick={() => {
                setOpenState(false);
              }}
            >
              <X size={16} />
            </button>
          </div>
          <ul className="popup-list">
            {popups.map((url, index) => (
              <li key={url}>
                <span className="popup-url" title={url}>
                  {url}
                </span>
                <button
                  type="button"
                  className="popup-open"
                  aria-label={t.popups.openLabel(url)}
                  onClick={() => {
                    onOpenPopup(index);
                  }}
                >
                  <ExternalLink size={14} /> {t.popups.open}
                </button>
              </li>
            ))}
          </ul>
          <div className="popover-foot">{t.popups.footnote}</div>
        </div>
      )}
    </div>
  );
}
