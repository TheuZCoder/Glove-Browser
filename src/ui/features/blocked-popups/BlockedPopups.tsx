import { AppWindow, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { t } from '../../i18n';
import { PopoverHead, usePopover } from '../../shared/popover';

type BlockedPopupsProps = {
  /** Pop-ups bloqueados na página da aba ativa, do mais antigo ao mais novo. */
  popups: readonly string[];
  onOpenPopup: (index: number) => void;
  /** Avisado quando a lista abre ou fecha, para a página sair da frente (BUG-001). */
  onOpenChange: (open: boolean) => void;
};

/** Aviso de pop-up bloqueado na barra, com a lista para abrir algum numa aba (FEAT-009). */
export function BlockedPopups({ popups, onOpenPopup, onOpenChange }: BlockedPopupsProps) {
  const [open, setOpen] = useState(false);
  const hasPopups = popups.length > 0;
  // Sem pop-ups a lista fecha, para não reabrir sozinha no próximo bloqueio.
  const [hadPopups, setHadPopups] = useState(hasPopups);
  if (hadPopups !== hasPopups) {
    setHadPopups(hasPopups);
    if (!hasPopups) setOpen(false);
  }
  const isOpen = open && hasPopups;

  usePopover(isOpen, setOpen, onOpenChange);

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
          setOpen(!isOpen);
        }}
      >
        <AppWindow size={17} />
        <span className="blocked-badge">{popups.length}</span>
      </button>
      {isOpen && (
        <div className="protection-popover" role="dialog" aria-label={t.popups.title}>
          <PopoverHead
            icon={<AppWindow size={21} />}
            iconClass="popup-shield"
            title={t.popups.title}
            subtitle={t.popups.subtitle}
            closeLabel={t.popups.close}
            onClose={() => {
              setOpen(false);
            }}
          />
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
