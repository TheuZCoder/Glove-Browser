import type { Logger } from '../application/ports';
import { TorService } from '../application/tor-service';
import type { ConnectionMonitor } from '../application/connection-monitor';
import { freeLocalPort, torProcessLauncher } from '../infrastructure/tor/tor-process';
import { torCommand } from './test-switches';

/** O processo tor das janelas Tor: só existe enquanto uma delas está aberta (FEAT-035). */
export function createTorService(sources: {
  connections: Pick<ConnectionMonitor, 'torChanged'>;
  publish: () => void;
  logger: Logger;
}): TorService {
  const torService = new TorService({
    launcher: torProcessLauncher(torCommand()),
    freePort: freeLocalPort,
    onChange: () => {
      sources.connections.torChanged(torService.state.status);
      sources.publish();
    },
    logger: sources.logger,
  });
  return torService;
}
