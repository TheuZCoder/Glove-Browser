import type {
  ConnectionEntry,
  ConnectionOutcome,
  ConnectionPurpose,
} from '../../../contracts/connections';

/** Entradas guardadas: o navegador faz poucos pedidos; 200 cobrem dias de uso. */
export const MAX_CONNECTION_ENTRIES = 200;

/**
 * Os últimos pedidos do navegador, num buffer circular em memória (FEAT-051). Nada vai para o
 * disco: fechar o Glove esquece tudo.
 */
export class ConnectionLog {
  private readonly entries: ConnectionEntry[] = [];
  private nextId = 1;

  constructor(private readonly max = MAX_CONNECTION_ENTRIES) {}

  record(entry: {
    at: number;
    purpose: ConnectionPurpose;
    destination: string;
    outcome: ConnectionOutcome;
  }): void {
    this.entries.push({ id: this.nextId++, ...entry });
    if (this.entries.length > this.max) this.entries.shift();
  }

  /** Do mais novo ao mais antigo. */
  list(): ConnectionEntry[] {
    return [...this.entries].reverse();
  }
}
