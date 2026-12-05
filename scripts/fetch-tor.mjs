// Baixa o tor oficial (Tor Expert Bundle) para o instalador (FEAT-035, ADR-0006).
// Uso: `npm run tor:fetch`. Saída: resources/tor/ (fora do Git).
// Precisa de rede e do `gpg` (no Windows, o que vem com o Git for Windows).
// O pacote só entra se a assinatura for da chave do Tor Project fixada em config/tor-bundle.ts.
// Versão: TOR_BUNDLE_VERSION, ou a estável mais nova publicada pelo Tor Project.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isSignedByTorProject,
  latestTorBundleVersion,
  TOR_DOWNLOADS_JSON,
  TOR_LICENSE,
  TOR_SIGNING_KEY_URL,
  torBundlePlatform,
  torBundleUrls,
} from '../config/tor-bundle.ts';

const OUTPUT = join(fileURLToPath(new URL('..', import.meta.url)), 'resources', 'tor');

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

const platform = torBundlePlatform(process.platform, process.arch);
if (platform === null)
  throw new Error(`Sem pacote do tor para ${process.platform}-${process.arch}`);

const version =
  process.env.TOR_BUNDLE_VERSION ??
  latestTorBundleVersion(JSON.parse((await download(TOR_DOWNLOADS_JSON)).toString('utf8')));
const urls = torBundleUrls(version, platform);

const work = mkdtempSync(join(tmpdir(), 'glove-tor-fetch-'));
try {
  const archive = join(work, 'bundle.tar.gz');
  const signature = join(work, 'bundle.tar.gz.asc');
  const key = join(work, 'key.asc');
  writeFileSync(archive, await download(urls.archive));
  writeFileSync(signature, await download(urls.signature));
  writeFileSync(key, await download(TOR_SIGNING_KEY_URL));

  // Chaveiro só para esta conferência: nada do chaveiro do usuário entra nem sai.
  const gnupgHome = join(work, 'gnupg');
  mkdirSync(gnupgHome, { mode: 0o700 });
  // O gpg do Git for Windows (MSYS) lê `C:\...` como caminho relativo e só entende `/c/...`;
  // o do Gpg4win é nativo e quer o caminho do Windows. O `Home:` do --version diz qual é.
  const isMsysGpg =
    process.platform === 'win32' &&
    /^Home: \//m.test(execFileSync('gpg', ['--version'], { encoding: 'utf8' }));
  const gpgPath = (path) =>
    isMsysGpg
      ? path.replace(/^([A-Za-z]):/, (_, drive) => `/${drive.toLowerCase()}`).replaceAll('\\', '/')
      : path;
  const gpg = (args) =>
    execFileSync('gpg', ['--homedir', gpgPath(gnupgHome), '--batch', '--no-tty', ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  gpg(['--import', gpgPath(key)]);
  let status = '';
  try {
    status = gpg(['--status-fd', '1', '--verify', gpgPath(signature), gpgPath(archive)]);
  } catch (error) {
    status = String(error.stdout ?? '');
  }
  if (!isSignedByTorProject(status)) {
    throw new Error('Assinatura do pacote do tor inválida ou de outra chave. Nada foi instalado.');
  }

  const extracted = join(work, 'extracted');
  mkdirSync(extracted);
  // Caminhos relativos: o tar GNU do Git Bash (CI do Windows) lê "C:\\..." como servidor remoto.
  execFileSync('tar', ['-xzf', 'bundle.tar.gz', '-C', 'extracted'], { cwd: work });

  rmSync(OUTPUT, { recursive: true, force: true });
  mkdirSync(OUTPUT, { recursive: true });
  // Só o executável com as bibliotecas e os arquivos de GeoIP; sem pluggable transports.
  cpSync(join(extracted, 'tor'), join(OUTPUT, 'tor'), {
    recursive: true,
    filter: (source) => !source.includes('pluggable_transports'),
  });
  cpSync(join(extracted, 'data'), join(OUTPUT, 'data'), { recursive: true });
  writeFileSync(join(OUTPUT, 'LICENSE.tor.txt'), TOR_LICENSE);
  const sha256 = createHash('sha256').update(readFileSync(archive)).digest('hex');
  writeFileSync(
    join(OUTPUT, 'tor-bundle.json'),
    `${JSON.stringify({ version, platform, source: urls.archive, sha256 }, null, 2)}\n`,
  );
  console.warn(`tor ${version} (${platform}) conferido e copiado para ${OUTPUT}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
