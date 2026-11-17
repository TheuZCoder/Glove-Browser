/** Estado publicado pelo processo principal para a UI. A UI apenas projeta este estado. */

import type { BlockCount } from './block-count';
import type { PermissionPrompt } from './permissions';
import type { SettingsState } from './settings';

export type TabLoadError = {
  url: string;
  description: string;
  /**
   * A página foi pedida em HTTP, o Glove tentou HTTPS e não conseguiu (FEAT-011). É o endereço
   * HTTP que o usuário pode abrir mesmo assim, depois de confirmar.
   */
  insecureUrl?: string;
};

export type TabState = {
  id: number;
  /** Vazio enquanto a página não informou título; a UI decide o texto de fallback. */
  title: string;
  url: string;
  isNewTab: boolean;
  isLoading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  error: TabLoadError | null;
  /** Bloqueios na página atual da aba; zera a cada página nova (FEAT-001). */
  blocked: BlockCount;
  /** Domínio registrável da página (ex.: `example.com`); `null` na nova guia ou sem página. */
  site: string | null;
  /** A aba foi suspensa para liberar memória; recarrega ao ser ativada (FEAT-007). */
  isSuspended: boolean;
};

/** Listas de filtros em uso (FEAT-003). */
export type FilterListsState = {
  /** Data das listas em ISO 8601; `null` enquanto nenhuma carregou. */
  updatedAt: string | null;
  updatesEnabled: boolean;
  /** A última tentativa de atualizar falhou; as listas de `updatedAt` continuam valendo. */
  updateFailed: boolean;
};

export type BlockerState = {
  enabled: boolean;
  ready: boolean;
  error: string | null;
  /** Bloqueios desde que o navegador abriu, inclusive os sem aba (ex.: service workers). */
  sessionBlocked: BlockCount;
  /** Sites com a proteção desligada, em ordem alfabética (FEAT-002). */
  exceptions: readonly string[];
  filters: FilterListsState;
};

export type BrowserState = {
  tabs: TabState[];
  activeTabId: number | null;
  /** Janela privada: sessão em memória, apagada ao fechar (FEAT-004). */
  isPrivate: boolean;
  blocker: BlockerState;
  /** Pedido de permissão da aba ativa esperando resposta; `null` se não há (FEAT-006). */
  permissionPrompt: PermissionPrompt | null;
  settings: SettingsState;
};
