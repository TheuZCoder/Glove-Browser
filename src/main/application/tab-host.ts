import type { PublishUrgency } from './state-publisher';
import type { TabManagerOptions } from './tab-manager-options';
import type { TabRecord } from './tab-record';

/**
 * O que as partes do TabManager (carregamento e eventos da página) precisam dele, sem acesso à
 * lista de abas inteira.
 */
export type TabHost = {
  readonly options: TabManagerOptions;
  /** A aba com este id, se ela ainda existir. */
  find(id: number): TabRecord | undefined;
  /** A aba está na frente: a ativa e, na tela dividida, a outra metade (FEAT-123). */
  isActive(tab: TabRecord): boolean;
  /** Coloca na janela a view que deve aparecer e avisa a UI. */
  refresh(urgency?: PublishUrgency): void;
  now(): number;
};
