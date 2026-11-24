// Spike do FEAT-005 (D-09): o que cada técnica faz com cookies de terceiros no Electron em uso.
// Uso: npm run build && xvfb-run -a node scripts/spikes/third-party-cookies.mjs
// Resultado registrado em docs/adr/0011-cookies-de-terceiros.md. Para medir a referência, o
// script grava `blockThirdPartyCookies: false` no perfil de cada execução: assim só a opção
// da variante está em jogo, e não o padrão do Glove.
// Precisa de `openssl` no PATH. Nada sai para a internet: `*.test` aponta para um servidor HTTPS
// local com certificado autoassinado.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:https';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from '@playwright/test';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const electronPath = createRequire(import.meta.url)('electron');

const VARIANTS = {
  'sem nada (referência)': [],
  '--test-third-party-cookie-phaseout': ['--test-third-party-cookie-phaseout'],
  'feature ForceThirdPartyCookieBlocking': ['--enable-features=ForceThirdPartyCookieBlocking'],
  'feature TrackingProtection3pcd': ['--enable-features=TrackingProtection3pcd'],
};

function startServer(directory) {
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-days',
      '1',
      '-keyout',
      join(directory, 'key.pem'),
      '-out',
      join(directory, 'cert.pem'),
      '-subj',
      '/CN=glove-spike',
      '-addext',
      'subjectAltName=DNS:*.test',
    ],
    { stdio: 'ignore' },
  );
  /** Cookies recebidos por rota, para conferir o que o navegador enviou. */
  const seen = new Map();
  const server = createServer(
    {
      key: readFileSync(join(directory, 'key.pem')),
      cert: readFileSync(join(directory, 'cert.pem')),
    },
    (request, response) => {
      const url = new URL(request.url, 'https://x');
      seen.set(url.pathname, request.headers.cookie ?? '');
      const port = server.address().port;
      const tracker = `https://tracker.test:${port}`;
      const cookie = (name) => `${name}=1; SameSite=None; Secure; Path=/; Max-Age=3600`;
      response.setHeader('content-type', 'text/html; charset=utf-8');
      switch (url.pathname) {
        // 1. O "rastreador" visitado diretamente grava um cookie de primeira parte.
        case '/first-party-set':
          response.setHeader('set-cookie', cookie('fp'));
          return response.end('<title>fp-set</title>');
        // 2. Outro site embute o rastreador: imagem, iframe e fetch com credenciais.
        case '/embed':
          return response.end(`<title>embed</title>
            <img src="${tracker}/pixel">
            <iframe src="${tracker}/frame"></iframe>
            <script>fetch('${tracker}/fetch', { credentials: 'include', mode: 'no-cors' }).catch(() => {})</script>`);
        case '/pixel':
          response.setHeader('set-cookie', cookie('tp_img'));
          return response.end('');
        case '/frame':
          response.setHeader('set-cookie', cookie('tp_frame'));
          return response.end(
            '<script>document.cookie = "tp_js=1; SameSite=None; Secure; Path=/"</script>',
          );
        case '/fetch':
          return response.end('');
        // 3. De volta ao rastreador como primeira parte: quais cookies de terceiro ficaram?
        case '/first-party-read':
          return response.end('<title>fp-read</title>');
        default:
          response.statusCode = 404;
          return response.end('');
      }
    },
  );
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done({ server, seen })));
}

async function run(name, extraArgs, { server, seen }) {
  seen.clear();
  const port = server.address().port;
  const profile = mkdtempSync(join(tmpdir(), 'glove-spike-'));
  writeFileSync(
    join(profile, 'preferences.json'),
    JSON.stringify({
      version: 7,
      adblockEnabled: false,
      protectionExceptions: [],
      filterUpdatesEnabled: false,
      blockThirdPartyCookies: false,
      sitePermissions: {},
      resourceProfile: 'balanced',
      searchEngine: null,
    }),
  );
  const app = await electron.launch({
    executablePath: electronPath,
    args: [
      ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
      `--user-data-dir=${profile}`,
      '--ignore-certificate-errors',
      '--no-proxy-server',
      '--host-resolver-rules=MAP *.test 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      ...extraArgs,
      ROOT,
    ],
    cwd: ROOT,
  });
  const ui = await app.firstWindow();
  const visit = async (url, title) => {
    await ui.getByLabel('Barra de endereço').fill(url);
    await ui.getByLabel('Barra de endereço').press('Enter');
    try {
      await ui.getByRole('tab', { name: title }).waitFor({ timeout: 15_000 });
    } catch (error) {
      console.error(
        '  página:',
        (await ui.locator('.page-error, [role=tab]').allInnerTexts()).join(' | '),
      );
      await app.close();
      throw error;
    }
    await ui.waitForTimeout(1500);
  };
  await visit(`https://tracker.test:${port}/first-party-set`, 'fp-set');
  await visit(`https://site.test:${port}/embed`, 'embed');
  await visit(`https://tracker.test:${port}/first-party-read`, 'fp-read');
  await app.close();
  rmSync(profile, { recursive: true, force: true });

  const sent = (path) => (seen.get(path) ? `enviou "${seen.get(path)}"` : 'não enviou');
  const stored = seen.get('/first-party-read') ?? '';
  console.warn(`\n== ${name}`);
  console.warn(
    `  cookie do rastreador em contexto de terceiro: imagem ${sent('/pixel')}; iframe ${sent('/frame')}; fetch ${sent('/fetch')}`,
  );
  console.warn(
    `  cookies gravados em contexto de terceiro e visíveis depois: ${['tp_img', 'tp_frame', 'tp_js'].filter((n) => stored.includes(n)).join(', ') || 'nenhum'}`,
  );
  console.warn(`  cookie de primeira parte preservado: ${stored.includes('fp=1') ? 'sim' : 'NÃO'}`);
}

const directory = mkdtempSync(join(tmpdir(), 'glove-spike-cert-'));
const context = await startServer(directory);
for (const [name, args] of Object.entries(VARIANTS)) {
  try {
    await run(name, args, context);
  } catch (error) {
    console.warn(`\n== ${name}\n  falhou: ${error.message.split('\n')[0]}`);
  }
}
context.server.close();
rmSync(directory, { recursive: true, force: true });
