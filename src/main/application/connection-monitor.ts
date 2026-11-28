import type { ConnectionsState } from '../../contracts/connections';
import type { TorStatus } from '../../contracts/tor';
import { ConnectionLog } from '../domain/connections/connection-log';
import {
  connectionDestination,
  connectionPurpose,
  type ConnectionSource,
} from '../domain/connections/connection-purpose';

/** Quantas listas do usuário lembrar: o mesmo limite de listas que o Glove aceita é bem menor. */
const MAX_KNOWN_LISTS = 100;

export type ConnectionMonitorDependencies = {
  now: () => number;
  /** Servidor de DoH em uso, `null` no DNS do sistema (FEAT-040). */
  secureDnsServer: () => string | null;
  filterUpdatesEnabled: () => boolean;
  autoUpdateEnabled: () => boolean;
};

/**
 * Os pedidos que o próprio Glove fez nesta execução, com o motivo de cada um (FEAT-051,
 * ADR-0005). As páginas não entram: elas são do usuário, e o bloqueador cuida delas.
 */
export class ConnectionMonitor {
  private readonly log = new ConnectionLog();
  /** Endereços que o usuário adicionou como lista (FEAT-032), avisados antes do download. */
  private readonly customLists = new Set<string>();
  private torStatus: TorStatus = 'off';

  constructor(private readonly deps: ConnectionMonitorDependencies) {}

  /** A próxima busca por este endereço é de uma lista do usuário. */
  expectCustomList(url: string): void {
    if (this.customLists.size >= MAX_KNOWN_LISTS) this.customLists.clear();
    this.customLists.add(url);
  }

  record(source: ConnectionSource, url: string, ok: boolean): void {
    this.log.record({
      at: this.deps.now(),
      purpose: connectionPurpose(url, source, [...this.customLists]),
      destination: connectionDestination(url),
      outcome: ok ? 'ok' : 'failed',
    });
  }

  /** O tor fala com a rede Tor por conta própria: entra quando começa e quando para. */
  torChanged(status: TorStatus): void {
    const wasRunning = this.torStatus !== 'off';
    this.torStatus = status;
    const running = status !== 'off';
    if (running === wasRunning) return;
    this.log.record({
      at: this.deps.now(),
      purpose: 'tor',
      destination: '',
      outcome: running ? 'started' : 'stopped',
    });
  }

  state(): ConnectionsState {
    return {
      entries: this.log.list(),
      secureDnsServer: this.deps.secureDnsServer(),
      filterUpdatesEnabled: this.deps.filterUpdatesEnabled(),
      autoUpdateEnabled: this.deps.autoUpdateEnabled(),
    };
  }
}
