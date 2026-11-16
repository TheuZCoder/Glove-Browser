import { CircleHelp, ShieldCheck, ShieldOff, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BlockerState } from '../../../contracts/browser-state';
import { t } from '../../i18n';
import { protectionStatus } from './protection-status';

type ProtectionPanelProps = {
  blocker: BlockerState;
  onToggle: () => void;
  /** Avisado quando o painel abre ou fecha, para a página sair da frente (BUG-001). */
  onOpenChange: (open: boolean) => void;
};

export function ProtectionPanel({ blocker, onToggle, onOpenChange }: ProtectionPanelProps) {
  const [open, setOpenState] = useState(false);
  const status = protectionStatus(blocker);
  const Icon = blocker.enabled ? ShieldCheck : ShieldOff;

  function setOpen(next: boolean): void {
    if (next === open) return;
    setOpenState(next);
    onOpenChange(next);
  }

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenState(false);
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [open, onOpenChange]);

  return (
    <div className="protection-wrap">
      <button
        type="button"
        className={`protection-button ${status === 'active' ? 'protection-on' : ''}`}
        title={t.protection.buttonTitle}
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <Icon size={18} />
        <span className="protection-label">{t.protection.status[status]}</span>
      </button>
      {open && (
        <div className="protection-popover">
          <div className="popover-head">
            <div className="popover-shield">
              <Icon size={23} />
            </div>
            <div>
              <strong>{t.protection.title}</strong>
              <small>{t.protection.subtitle}</small>
            </div>
            <button
              type="button"
              aria-label={t.protection.closePanel}
              onClick={() => {
                setOpen(false);
              }}
            >
              <X size={16} />
            </button>
          </div>
          <p>{t.protection.description[status]}</p>
          <div className="protection-row">
            <span>{t.protection.toggleLabel}</span>
            <button
              type="button"
              className={`switch ${blocker.enabled ? 'on' : ''}`}
              role="switch"
              aria-checked={blocker.enabled}
              aria-label={t.protection.toggleLabel}
              onClick={onToggle}
            >
              <span />
            </button>
          </div>
          <div className="popover-foot">
            <CircleHelp size={14} /> {t.protection.footnote}
          </div>
        </div>
      )}
    </div>
  );
}
