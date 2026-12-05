import {
  CodeXml,
  Feather,
  Gauge,
  LockKeyhole,
  ShieldAlert,
  Unplug,
  type LucideIcon,
} from 'lucide-react';
import type { PageStatus } from '../../../contracts/page-status';
import { t } from '../../i18n';

/** O que o usuário pode desfazer a partir de um aviso da página (Fase 8). */
export type PageAction =
  | 'release-cpu'
  | 'restore-network'
  | 'open-normally'
  | 'release-diet'
  | 'leave-vault'
  | 'enable-scripts';

type PageStatusChipsProps = {
  status: PageStatus;
  onAction: (action: PageAction) => void;
};

/**
 * Avisos do que o Glove está fazendo com a página agora, ao lado da barra de endereço. Cada
 * aviso explica e oferece desfazer.
 */
export function PageStatusChips({ status, onAction }: PageStatusChipsProps) {
  const chips: ChipSpec[] = [];
  if (status.vault) {
    const text = t.vault;
    chips.push({
      action: 'leave-vault',
      icon: LockKeyhole,
      text: text.chip,
      label: text.chipLabel,
      hint: text.chipHint,
    });
  }
  if (status.scriptsOff) {
    const text = t.scriptsOff;
    chips.push({
      action: 'enable-scripts',
      icon: CodeXml,
      text: text.chip,
      label: text.chipLabel,
      hint: text.chipHint,
    });
  }
  if (status.quarantined) {
    const text = t.quarantine;
    chips.push({
      action: 'open-normally',
      icon: ShieldAlert,
      text: text.chip,
      label: text.chipLabel,
      hint: text.chipHint,
    });
  }
  if (status.networkCut) {
    const text = t.networkCut;
    chips.push({
      action: 'restore-network',
      icon: Unplug,
      text: text.chip,
      label: text.chipLabel,
      hint: text.chipHint,
    });
  }
  if (status.dietTrimmed !== null) {
    const text = t.pageDiet;
    chips.push({
      action: 'release-diet',
      icon: Feather,
      text: text.chip(status.dietTrimmed),
      label: text.chipLabel,
      hint: text.chipHint,
    });
  }
  if (status.cpuLimited) {
    const text = t.pageStatus;
    chips.push({
      action: 'release-cpu',
      icon: Gauge,
      text: text.cpuLimited,
      label: text.cpuLimitedLabel,
      hint: text.cpuLimitedHint,
    });
  }
  return chips.map(({ action, icon: Icon, text, label, hint }) => (
    <button
      key={action}
      type="button"
      className="page-status-chip"
      title={hint}
      aria-label={label}
      onClick={() => {
        onAction(action);
      }}
    >
      <Icon size={14} aria-hidden="true" />
      {text}
    </button>
  ));
}

type ChipSpec = { action: PageAction; icon: LucideIcon; text: string; label: string; hint: string };
