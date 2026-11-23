// Tor falso para os testes (FEAT-035): anuncia o progresso como o tor e abre um proxy SOCKS5
// na porta pedida. Cada CONNECT por nome é anotado em FAKE_TOR_LOG (uma linha por nome) e
// ligado a 127.0.0.1:FAKE_TOR_TARGET. Pedidos com IP já resolvido são recusados.
import { appendFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';

const args = process.argv.slice(2);
const socks = args[args.indexOf('--SocksPort') + 1] ?? '';
const port = Number(/:(\d+)/.exec(socks)?.[1]);
const target = Number(process.env.FAKE_TOR_TARGET ?? 0);
const log = process.env.FAKE_TOR_LOG;
if (process.env.FAKE_TOR_FAIL === '1') process.exit(1);

const server = createServer((client) => {
  client.on('error', () => undefined);
  let stage = 'greeting';
  let buffer = Buffer.alloc(0);
  client.on('data', (chunk) => {
    if (stage === 'piped') return;
    buffer = Buffer.concat([buffer, chunk]);
    if (stage === 'greeting') {
      if (buffer.length < 2 || buffer.length < 2 + buffer[1]) return;
      buffer = buffer.subarray(2 + buffer[1]);
      stage = 'request';
      client.write(Buffer.from([5, 0]));
    }
    if (buffer.length < 5) return;
    if (buffer[3] !== 3) {
      client.end(Buffer.from([5, 8, 0, 1, 0, 0, 0, 0, 0, 0]));
      return;
    }
    const length = buffer[4];
    if (buffer.length < 5 + length + 2) return;
    const host = buffer.subarray(5, 5 + length).toString('utf8');
    if (log) appendFileSync(log, `${host}\n`);
    stage = 'piped';
    const upstream = connect(target, '127.0.0.1', () => {
      client.write(Buffer.from([5, 0, 0, 1, 127, 0, 0, 1, 0, 0]));
      client.pipe(upstream).pipe(client);
    });
    upstream.on('error', () => client.destroy());
  });
});

server.listen(port, '127.0.0.1', () => {
  process.stdout.write('[notice] Bootstrapped 10% (conn_done): Connected to a relay\n');
  setTimeout(
    () => {
      process.stdout.write('[notice] Bootstrapped 100% (done): Done\n');
    },
    Number(process.env.FAKE_TOR_DELAY_MS ?? 200),
  );
});
process.on('SIGTERM', () => process.exit(0));
