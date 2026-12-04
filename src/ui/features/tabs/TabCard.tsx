import { Moon } from 'lucide-react';
import type { TabState } from '../../../contracts/browser-state';
import type { TabMemory } from '../../../contracts/tasks';
import { t } from '../../i18n';
import { hostOf } from '../../shared/host-of';
import { formatMemory } from '../task-manager/task-format';
import { tabTitle } from './tab-title';

export const TAB_CARD_ID = 'tab-card';

type TabCardProps = {
  tab: TabState;
  isActive: boolean;
  left: number;
  memory: TabMemory | null | undefined;
  onSuspend: (memory: TabMemory) => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
};

function memoryText(tab: TabState, memory: TabMemory | null | undefined): string | null {
  if (tab.isSuspended) return t.tabs.card.suspended;
  if (tab.isNewTab) return null;
  if (memory === undefined) return t.tabs.card.measuring;
  if (memory?.memoryKb == null) return null;
  return t.tabs.card.memory(formatMemory(memory.memoryKb), memory.tabs);
}

/**
 * A dica da aba (FEAT-118): título inteiro, domínio e quanto o site gasta de memória agora, com
 * "Suspender" para a aba de fundo. Cabe na altura da barra de ferramentas, sem cobrir a página
 * (que fica por cima da UI): abrir a dica não tira foto da página nem a congela.
 */
export function TabCard({
  tab,
  isActive,
  left,
  memory,
  onSuspend,
  onMouseEnter,
  onMouseLeave,
}: TabCardProps) {
  const text = memoryText(tab, memory);
  const canSuspend = !isActive && !tab.isSuspended && !tab.isNewTab && memory?.memoryKb != null;
  return (
    <div
      id={TAB_CARD_ID}
      role="tooltip"
      className="tab-card"
      style={{ left: Math.max(8, left) }}
      data-testid="tab-card"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <strong className="tab-card-title">{tabTitle(tab)}</strong>
      <div className="tab-card-line">
        {tab.url && <span className="tab-card-host">{hostOf(tab.url)}</span>}
        {text && (
          <span className="tab-card-memory" data-testid="tab-card-memory">
            {tab.isSuspended && <Moon size={12} aria-hidden="true" />}
            {text}
          </span>
        )}
        {canSuspend && (
          // Só para o mouse, como o fechar da aba: o teclado suspende pelo menu da aba.
          <button
            type="button"
            className="tab-card-suspend"
            tabIndex={-1}
            title={t.tabs.card.suspendTitle}
            onClick={() => {
              onSuspend(memory);
            }}
          >
            {t.tabs.card.suspend}
          </button>
        )}
      </div>
    </div>
  );
}
