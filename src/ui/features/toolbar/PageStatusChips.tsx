import { Gauge } from 'lucide-react';
import type { PageStatus } from '../../../contracts/page-status';
import { t } from '../../i18n';

/** O que o usuário pode desfazer a partir de um aviso da página (Fase 8). */
export type PageAction = 'release-cpu';

type PageStatusChipsProps = {
  status: PageStatus;
  onAction: (action: PageAction) => void;
};

/**
 * Avisos do que o Glove está fazendo com a página agora, ao lado da barra de endereço. Cada
 * aviso explica e oferece desfazer.
 */
export function PageStatusChips({ status, onAction }: PageStatusChipsProps) {
  const text = t.pageStatus;
  if (!status.cpuLimited) return null;
  return (
    <button
      type="button"
      className="page-status-chip"
      title={text.cpuLimitedHint}
      aria-label={text.cpuLimitedLabel}
      onClick={() => {
        onAction('release-cpu');
      }}
    >
      <Gauge size={14} aria-hidden="true" />
      {text.cpuLimited}
    </button>
  );
}
