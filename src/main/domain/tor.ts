/** Regras do processo `tor` da janela Tor (FEAT-035, ADR-0006). */

export function torExecutableName(platform: NodeJS.Platform): string {
  return platform === 'win32' ? 'tor.exe' : 'tor';
}

export type TorArgumentsInput = {
  /** Pasta temporária do processo; apagada quando ele termina. */
  dataDirectory: string;
  socksPort: number;
  /** Pasta com `geoip` e `geoip6` do pacote; `null` quando não há (ex.: testes). */
  geoipDirectory: string | null;
  /** O tor sai sozinho se este processo (o Glove) morrer. */
  ownerPid: number;
};

/**
 * Linha de comando do tor, sem `torrc` do sistema. Escuta só em 127.0.0.1. `IsolateDestAddr`
 * põe cada site num circuito próprio: um nó de saída não liga os sites entre si.
 * `AvoidDiskWrites` reduz o que vai para a pasta de dados.
 */
export function torArguments(input: TorArgumentsInput): string[] {
  const args = [
    '--ignore-missing-torrc',
    '-f',
    '-',
    '--defaults-torrc',
    `${input.dataDirectory}${input.dataDirectory.includes('\\') ? '\\' : '/'}sem-torrc-defaults`,
    '--DataDirectory',
    input.dataDirectory,
    '--SocksPort',
    `127.0.0.1:${String(input.socksPort)} IsolateDestAddr`,
    '--ControlPort',
    '0',
    '--ClientOnly',
    '1',
    '--AvoidDiskWrites',
    '1',
    '--Log',
    'notice stdout',
    '__OwningControllerProcess',
    String(input.ownerPid),
  ];
  if (input.geoipDirectory !== null) {
    const separator = input.geoipDirectory.includes('\\') ? '\\' : '/';
    args.push(
      '--GeoIPFile',
      `${input.geoipDirectory}${separator}geoip`,
      '--GeoIPv6File',
      `${input.geoipDirectory}${separator}geoip6`,
    );
  }
  return args;
}

/** Progresso da conexão à rede Tor numa linha do log (`Bootstrapped 45% ...`). */
export function bootstrapProgress(line: string): number | null {
  const match = /\bBootstrapped (\d{1,3})%/.exec(line);
  if (!match?.[1]) return null;
  const value = Number(match[1]);
  return value <= 100 ? value : null;
}
