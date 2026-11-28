/**
 * O que o próprio Glove pediu à rede, sem contar as páginas (FEAT-051, ADR-0005). Fica só na
 * memória enquanto o navegador está aberto.
 */

/** Para que serviu o pedido, pela tabela do ADR-0005; `unexpected` está fora dela. */
export const CONNECTION_PURPOSES = [
  'filter-lists',
  'custom-list',
  'update',
  'tor',
  'unexpected',
] as const;
export type ConnectionPurpose = (typeof CONNECTION_PURPOSES)[number];

export const CONNECTION_OUTCOMES = ['ok', 'failed', 'started', 'stopped'] as const;
export type ConnectionOutcome = (typeof CONNECTION_OUTCOMES)[number];

export type ConnectionEntry = {
  id: number;
  /** ms desde 1970. */
  at: number;
  purpose: ConnectionPurpose;
  /** Origem e caminho, sem a consulta (`?...`): é o suficiente para conferir o destino. */
  destination: string;
  outcome: ConnectionOutcome;
};

/** Destinos que o Glove usa sem que cada pedido apareça aqui, como o DNS sobre HTTPS. */
export type ConnectionsState = {
  /** Do mais novo ao mais antigo. */
  entries: ConnectionEntry[];
  /** Servidor de DNS sobre HTTPS em uso; `null` no DNS do sistema. */
  secureDnsServer: string | null;
  filterUpdatesEnabled: boolean;
  autoUpdateEnabled: boolean;
};
