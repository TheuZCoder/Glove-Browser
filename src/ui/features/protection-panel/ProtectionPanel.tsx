import { CircleHelp, ShieldCheck, ShieldOff, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BlockCount } from '../../../contracts/block-count';
import type { BlockerState } from '../../../contracts/browser-state';
import { t } from '../../i18n';
import { blockedBadge, protectionStatus, showsSiteSwitch } from './protection-status';

type ProtectionPanelProps = {
  blocker: BlockerState;
  /** Bloqueios na página da aba ativa. */
  pageBlocked: BlockCount;
  /** Site da aba ativa; `null` na nova guia ou na página de erro. */
  site: string | null;
  onToggle: () => void;
  onToggleSite: () => void;
  onSetFilterUpdates: (enabled: boolean) => void;
  /** Avisado quando o painel abre ou fecha, para a página sair da frente (BUG-001). */
  onOpenChange: (open: boolean) => void;
};

export function ProtectionPanel({
  blocker,
  pageBlocked,
  site,
  onToggle,
  onToggleSite,
  onSetFilterUpdates,
  onOpenChange,
}: ProtectionPanelProps) {
  const [open, setOpenState] = useState(false);
  const status = protectionStatus(blocker, site);
  const Icon = status === 'disabled' || status === 'allowed' ? ShieldOff : ShieldCheck;
  const badge = blockedBadge(status, pageBlocked);
  const pageTotal = pageBlocked.ads + pageBlocked.trackers;
  const sessionTotal = blocker.sessionBlocked.ads + blocker.sessionBlocked.trackers;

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
        aria-label={t.protection.buttonLabel(
          t.protection.status[status],
          badge === null ? 0 : pageTotal,
        )}
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <Icon size={18} />
        <span className="protection-label">{t.protection.status[status]}</span>
        {badge !== null && (
          <span className="blocked-badge" data-testid="blocked-badge">
            {badge}
          </span>
        )}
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
          {status === 'active' && (
            <dl className="blocked-breakdown">
              <dt>{t.protection.thisPage}</dt>
              <dd />
              <dt>{t.protection.ads}</dt>
              <dd data-testid="blocked-ads">{pageBlocked.ads}</dd>
              <dt>{t.protection.trackers}</dt>
              <dd data-testid="blocked-trackers">{pageBlocked.trackers}</dd>
              <dt className="blocked-session">{t.protection.session(sessionTotal)}</dt>
            </dl>
          )}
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
          {showsSiteSwitch(blocker, site) && (
            <div className="protection-row">
              <span>
                {t.protection.siteToggleLabel}
                <small className="protection-site">{site}</small>
              </span>
              <button
                type="button"
                className={`switch ${status === 'allowed' ? '' : 'on'}`}
                role="switch"
                aria-checked={status !== 'allowed'}
                aria-label={t.protection.siteToggleLabel}
                onClick={onToggleSite}
              >
                <span />
              </button>
            </div>
          )}
          <div className="protection-row">
            <span>
              {t.protection.filterUpdatesLabel}
              <small className="protection-site" data-testid="filter-lists">
                {t.protection.filterLists(blocker.filters.updatedAt, blocker.filters.updateFailed)}
              </small>
            </span>
            <button
              type="button"
              className={`switch ${blocker.filters.updatesEnabled ? 'on' : ''}`}
              role="switch"
              aria-checked={blocker.filters.updatesEnabled}
              aria-label={t.protection.filterUpdatesLabel}
              onClick={() => {
                onSetFilterUpdates(!blocker.filters.updatesEnabled);
              }}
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
