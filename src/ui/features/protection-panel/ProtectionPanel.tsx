import { CircleHelp, ShieldCheck, ShieldOff } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { BlockCount } from '../../../contracts/block-count';
import type { BlockerState } from '../../../contracts/browser-state';
import { t } from '../../i18n';
import { PopoverHead, usePopover } from '../../shared/popover';
import { Switch } from '../../shared/Switch';
import type { ReceiptEntry } from '../../../contracts/trackers';
import { PageReceipt } from './PageReceipt';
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
  /** Sites a que o escudo não deixou a página mandar o que foi digitado (FEAT-055). */
  formLeaks: readonly string[];
  /** Domínios pegos medindo o aparelho nesta página (FEAT-057). */
  fingerprinters: readonly string[];
  /** Com quem a página tentou falar e foi barrada (FEAT-056). */
  receipt: readonly ReceiptEntry[];
  onOpenTrackers: () => void;
  /** A rede da aba ativa está cortada (FEAT-054). */
  networkCut: boolean;
  onToggleNetworkCut: () => void;
  /** O site da aba ativa está em modo cofre (FEAT-060). */
  vault: boolean;
  onToggleVault: () => void;
  /** O JavaScript do site está desligado (FEAT-093); `null` fora da página. */
  scriptsOff: boolean | null;
  /** `null` na janela privada: a lista só muda na normal, para não deixar rastro no disco. */
  onToggleScripts: (() => void) | null;
  /** O controle virtual está ligado no site (FEAT-152); `null` fora da página. */
  virtualGamepad: boolean | null;
  /** `null` fora da janela normal: o controle só vale nela. */
  onToggleVirtualGamepad: (() => void) | null;
  /** O site tem chamadas e jogos na nuvem por UDP (FEAT-163); `null` fora da página. */
  udp: boolean | null;
  /** `null` fora da janela normal: a lista só vale nela. */
  onToggleUdp: (() => void) | null;
  /** Avisado quando o painel abre ou fecha, para a página sair da frente (BUG-001). */
  onOpenChange: (open: boolean) => void;
};

/** Uma linha do painel: o nome, um detalhe opcional embaixo e o interruptor. */
function ProtectionRow({
  label,
  detail,
  checked,
  onChange,
}: {
  label: string;
  detail?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="protection-row">
      <span>
        {label}
        {detail}
      </span>
      <Switch label={label} checked={checked} onChange={onChange} />
    </div>
  );
}

/** Quanto foi bloqueado na página e na sessão. */
function BlockedBreakdown({ page, sessionTotal }: { page: BlockCount; sessionTotal: number }) {
  return (
    <dl className="blocked-breakdown">
      <dt>{t.protection.thisPage}</dt>
      <dd />
      <dt>{t.protection.ads}</dt>
      <dd data-testid="blocked-ads">{page.ads}</dd>
      <dt>{t.protection.trackers}</dt>
      <dd data-testid="blocked-trackers">{page.trackers}</dd>
      <dt className="blocked-session">{t.protection.session(sessionTotal)}</dt>
    </dl>
  );
}

type PanelBodyProps = Pick<
  ProtectionPanelProps,
  | 'blocker'
  | 'site'
  | 'onToggle'
  | 'onToggleSite'
  | 'onSetFilterUpdates'
  | 'networkCut'
  | 'onToggleNetworkCut'
  | 'vault'
  | 'onToggleVault'
  | 'scriptsOff'
  | 'onToggleScripts'
  | 'virtualGamepad'
  | 'onToggleVirtualGamepad'
  | 'udp'
  | 'onToggleUdp'
> & { siteProtected: boolean };

/** Os interruptores que valem só para o site da aba ativa. */
function SiteSwitches({
  networkCut,
  vault,
  scriptsOff,
  virtualGamepad,
  udp,
  ...actions
}: PanelBodyProps) {
  return (
    <>
      <ProtectionRow
        label={t.networkCut.toggleLabel}
        detail={<small className="protection-site">{t.networkCut.toggleDetail}</small>}
        checked={networkCut}
        onChange={actions.onToggleNetworkCut}
      />
      <ProtectionRow
        label={t.vault.toggleLabel}
        detail={<small className="protection-site">{t.vault.toggleDetail}</small>}
        checked={vault}
        onChange={actions.onToggleVault}
      />
      {scriptsOff !== null && actions.onToggleScripts && (
        <ProtectionRow
          label={t.scriptsOff.toggleLabel}
          detail={<small className="protection-site">{t.scriptsOff.toggleDetail}</small>}
          checked={!scriptsOff}
          onChange={actions.onToggleScripts}
        />
      )}
      {virtualGamepad !== null && actions.onToggleVirtualGamepad && (
        <ProtectionRow
          label={t.settings.virtualGamepad.toggleLabel}
          detail={
            <small className="protection-site">{t.settings.virtualGamepad.toggleDetail}</small>
          }
          checked={virtualGamepad}
          onChange={actions.onToggleVirtualGamepad}
        />
      )}
      {udp !== null && actions.onToggleUdp && (
        <ProtectionRow
          label={t.settings.udpSites.toggleLabel}
          detail={<small className="protection-site">{t.settings.udpSites.toggleDetail}</small>}
          checked={udp}
          onChange={actions.onToggleUdp}
        />
      )}
    </>
  );
}

/** Os interruptores: proteção geral, só neste site e atualização das listas. */
function ProtectionSwitches(props: PanelBodyProps) {
  const { blocker, site, siteProtected, ...actions } = props;
  const { filters } = blocker;
  return (
    <>
      <ProtectionRow
        label={t.protection.toggleLabel}
        checked={blocker.enabled}
        onChange={actions.onToggle}
      />
      {showsSiteSwitch(blocker, site) && (
        <ProtectionRow
          label={t.protection.siteToggleLabel}
          detail={<small className="protection-site">{site}</small>}
          checked={siteProtected}
          onChange={actions.onToggleSite}
        />
      )}
      <ProtectionRow
        label={t.protection.filterUpdatesLabel}
        detail={
          <small className="protection-site" data-testid="filter-lists">
            {t.protection.filterLists(filters.updatedAt, filters.updateFailed)}
          </small>
        }
        checked={filters.updatesEnabled}
        onChange={actions.onSetFilterUpdates}
      />
      {site !== null && <SiteSwitches {...props} />}
    </>
  );
}

/** O que o Glove pegou a página fazendo (FEAT-055, FEAT-057). */
function PageFindings({
  formLeaks,
  fingerprinters,
}: Pick<ProtectionPanelProps, 'formLeaks' | 'fingerprinters'>) {
  return (
    <>
      {formLeaks.length > 0 && (
        <p className="form-shield-notice" role="status">
          {t.formShield.blocked(formLeaks)}
        </p>
      )}
      {fingerprinters.length > 0 && (
        <p className="form-shield-notice" role="status">
          {t.fingerprinting.detected(fingerprinters)}
        </p>
      )}
    </>
  );
}

export function ProtectionPanel(props: ProtectionPanelProps) {
  const { blocker, pageBlocked, site, formLeaks, receipt, onOpenTrackers, onOpenChange } = props;
  const [open, setOpen] = useState(false);
  const status = protectionStatus(blocker, site);
  const Icon = status === 'disabled' || status === 'allowed' ? ShieldOff : ShieldCheck;
  const badge = blockedBadge(status, pageBlocked);
  const pageTotal = pageBlocked.ads + pageBlocked.trackers;
  const sessionTotal = blocker.sessionBlocked.ads + blocker.sessionBlocked.trackers;

  usePopover(open, setOpen, onOpenChange);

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
          <PopoverHead
            icon={<Icon size={23} />}
            title={t.protection.title}
            subtitle={t.protection.subtitle}
            closeLabel={t.protection.closePanel}
            onClose={() => {
              setOpen(false);
            }}
          />
          <p>{t.protection.description[status]}</p>
          {status === 'active' && (
            <BlockedBreakdown page={pageBlocked} sessionTotal={sessionTotal} />
          )}
          <PageFindings formLeaks={formLeaks} fingerprinters={props.fingerprinters} />
          <PageReceipt
            receipt={status === 'active' ? receipt : []}
            onOpenTrackers={() => {
              setOpen(false);
              onOpenTrackers();
            }}
          />
          <ProtectionSwitches {...props} siteProtected={status !== 'allowed'} />
          <div className="popover-foot">
            <CircleHelp size={14} /> {t.protection.footnote}
          </div>
        </div>
      )}
    </div>
  );
}
