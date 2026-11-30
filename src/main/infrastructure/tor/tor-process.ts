import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { createInterface } from 'node:readline';
import type { TorLauncher } from '../../application/tor-service';
import { bootstrapProgress, torArguments, torExecutableName } from '../../domain/tor';

/** Como iniciar o tor: o binário do pacote ou, nos testes, um script no lugar dele. */
export type TorCommand = {
  file: string;
  /** Vem antes dos argumentos do tor (o caminho do script, nos testes). */
  args: readonly string[];
  /** Pasta com as bibliotecas do tor, para o Linux achar; `null` se não precisa. */
  libraryDirectory: string | null;
  geoipDirectory: string | null;
  env?: Record<string, string>;
};

/** O tor do pacote: `bundleDirectory` tem `tor/` e `data/` (ver `scripts/fetch-tor.mjs`). */
export function bundledTorCommand(bundleDirectory: string): TorCommand {
  const torDirectory = join(bundleDirectory, 'tor');
  return {
    file: join(torDirectory, torExecutableName(process.platform)),
    args: [],
    libraryDirectory: torDirectory,
    geoipDirectory: join(bundleDirectory, 'data'),
  };
}

/** Uma porta livre em 127.0.0.1, escolhida pelo sistema. */
export function freeLocalPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => {
        if (address && typeof address === 'object') resolve(address.port);
        else reject(new Error('Sem porta livre'));
      });
    });
  });
}

/**
 * Inicia o processo tor (FEAT-035). A pasta de dados é temporária e apagada quando ele
 * termina. A saída do tor não vai para o log do Glove: ela pode ter endereços de sites.
 */
export function torProcessLauncher(command: TorCommand): TorLauncher {
  return {
    launch: (socksPort, events) => {
      const dataDirectory = mkdtempSync(join(tmpdir(), 'glove-tor-'));
      const env: Record<string, string | undefined> = { ...process.env, ...command.env };
      if (command.libraryDirectory !== null && process.platform === 'linux') {
        env.LD_LIBRARY_PATH = [command.libraryDirectory, env.LD_LIBRARY_PATH]
          .filter(Boolean)
          .join(delimiter);
      }
      const child = spawn(
        command.file,
        [
          ...command.args,
          ...torArguments({
            dataDirectory,
            socksPort,
            geoipDirectory: command.geoipDirectory,
            ownerPid: process.pid,
          }),
        ],
        { env, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true },
      );
      let exited = false;
      const waiting: (() => void)[] = [];
      const finish = () => {
        if (exited) return;
        exited = true;
        rmSync(dataDirectory, { recursive: true, force: true });
        events.onExit();
        for (const done of waiting.splice(0)) done();
      };
      createInterface({ input: child.stdout }).on('line', (line) => {
        const progress = bootstrapProgress(line);
        if (progress !== null) events.onProgress(progress);
      });
      child.once('error', finish);
      child.once('exit', finish);
      return {
        stop: () =>
          new Promise<void>((resolve) => {
            if (exited) {
              resolve();
              return;
            }
            waiting.push(resolve);
            child.kill();
          }),
      };
    },
  };
}
