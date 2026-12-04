// Tor falso para os testes (FEAT-035): anuncia o progresso como o tor e abre um proxy SOCKS5
// na porta pedida. Pedidos com IP já resolvido são recusados: só passa o que vem por nome.
// - FAKE_TOR_TARGET: liga cada conexão a 127.0.0.1:porta. Sem ele, o próprio tor falso
//   responde com uma página cujo título é `tor:<nome pedido>|<IPs vistos pelo WebRTC>`.
// - FAKE_TOR_LOG: anota cada nome pedido, um por linha.
// - FAKE_TOR_CONTROL: arquivo lido ao iniciar; se contém "fail", o tor falso sai com erro.
// - FAKE_TOR_STARTS: ganha uma linha a cada vez que o tor falso sobe (FEAT-116).
// - FAKE_TOR_HOLD: enquanto esse arquivo existir, o tor falso fica nos 10% (o teste decide
//   quando conecta, em vez de depender da velocidade da máquina).
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';

const args = process.argv.slice(2);
const socks = args[args.indexOf('--SocksPort') + 1] ?? '';
const port = Number(/:(\d+)/.exec(socks)?.[1]);
const target = Number(process.env.FAKE_TOR_TARGET ?? 0);
const log = process.env.FAKE_TOR_LOG;
const control = process.env.FAKE_TOR_CONTROL;
if (process.env.FAKE_TOR_FAIL === '1') process.exit(1);
if (process.env.FAKE_TOR_STARTS) appendFileSync(process.env.FAKE_TOR_STARTS, 'start\n');
if (control && existsSync(control) && readFileSync(control, 'utf8').includes('fail')) {
  process.exit(1);
}

/** Página que mostra o nome pedido e os IPs que o WebRTC deixaria a página ver. */
function page(host) {
  return `<script>
  (async () => {
    const peer = new RTCPeerConnection();
    const found = new Set();
    peer.createDataChannel('x');
    peer.onicecandidate = ({ candidate }) => {
      const ip = candidate && /(\\d{1,3}(?:\\.\\d{1,3}){3})/.exec(candidate.candidate);
      if (ip) found.add(ip[1]);
    };
    await peer.setLocalDescription(await peer.createOffer());
    await new Promise((done) => {
      peer.onicegatheringstatechange = () => peer.iceGatheringState === 'complete' && done();
      setTimeout(done, 3000);
    });
    document.title = 'tor:${host}|' + (found.size === 0 ? 'sem-ip' : [...found].join(','));
  })();
</script>`;
}

function respond(client, host) {
  client.once('data', () => {
    const body = page(host);
    client.end(
      `HTTP/1.1 200 OK\r\ncontent-type: text/html; charset=utf-8\r\ncontent-length: ${Buffer.byteLength(body)}\r\nconnection: close\r\n\r\n${body}`,
    );
  });
}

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
    if (!target) {
      client.write(Buffer.from([5, 0, 0, 1, 127, 0, 0, 1, 0, 0]));
      respond(client, host);
      return;
    }
    const upstream = connect(target, '127.0.0.1', () => {
      client.write(Buffer.from([5, 0, 0, 1, 127, 0, 0, 1, 0, 0]));
      client.pipe(upstream).pipe(client);
    });
    upstream.on('error', () => client.destroy());
  });
});

server.listen(port, '127.0.0.1', () => {
  process.stdout.write('[notice] Bootstrapped 10% (conn_done): Connected to a relay\n');
  const hold = process.env.FAKE_TOR_HOLD;
  const finish = () => {
    if (hold && existsSync(hold)) {
      setTimeout(finish, 50);
      return;
    }
    process.stdout.write('[notice] Bootstrapped 100% (done): Done\n');
  };
  setTimeout(finish, Number(process.env.FAKE_TOR_DELAY_MS ?? 200));
});
process.on('SIGTERM', () => process.exit(0));
