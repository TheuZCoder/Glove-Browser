import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { TOR_LICENSE } from './tor-bundle';

/**
 * Avisos de licença de terceiros embutidos no app (FEAT-028). Gerado no build a partir das
 * dependências de produção que vão no pacote, mais o Electron, o Chromium e as listas de
 * filtros, que não são pacotes npm do app.
 */

export type NoticePackage = {
  name: string;
  version: string;
  license: string;
  /** Onde está o código-fonte; a MPL-2.0 do Ghostery pede que isso seja informado. */
  source: string | null;
  licenseText: string | null;
};

export type FilterListSource = {
  /** Trecho do endereço da lista que identifica a origem. */
  match: string;
  name: string;
  license: string;
  homepage: string;
};

/** Origens das listas de `adsAndTrackingLists` do Ghostery. Um teste garante que cobre todas. */
export const FILTER_LIST_SOURCES: readonly FilterListSource[] = [
  {
    match: '/easylist/',
    name: 'EasyList e EasyPrivacy (The EasyList authors)',
    license: 'GPL-3.0-or-later ou CC BY-SA 3.0, à escolha',
    homepage: 'https://easylist.to/',
  },
  {
    match: '/peter-lowe/',
    name: "Peter Lowe's Ad and tracking server list",
    license: 'termos de uso do autor',
    homepage: 'https://pgl.yoyo.org/adservers/',
  },
  {
    match: '/ublock-origin/',
    name: 'uBlock Origin filters, uAssets (Raymond Hill e colaboradores)',
    license: 'GPL-3.0-or-later',
    homepage: 'https://github.com/uBlockOrigin/uAssets',
  },
  {
    match: '/malware-filter/urlhaus-',
    name: 'Malicious URL Blocklist (curbengh), com dados do URLhaus (abuse.ch)',
    license: 'CC0-1.0 e MIT; dados do URLhaus em CC0',
    homepage: 'https://gitlab.com/malware-filter/urlhaus-filter',
  },
  {
    match: '/malware-filter/phishing-',
    name: 'Phishing URL Blocklist (curbengh), com dados de OpenPhish, PhishTank e IPThreat',
    license: 'CC0-1.0 e MIT',
    homepage: 'https://gitlab.com/malware-filter/phishing-filter',
  },
];

export function filterListSourceOf(url: string): FilterListSource | undefined {
  return FILTER_LIST_SOURCES.find(({ match }) => url.includes(match));
}

type PackageJson = {
  name?: string;
  version?: string;
  license?: string | { type?: string };
  licenses?: { type?: string }[];
  repository?: string | { url?: string };
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
};

function readPackageJson(directory: string): PackageJson {
  return JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8')) as PackageJson;
}

/** Acha `name` como o Node acharia, subindo de `from` até `root`. */
function resolvePackage(name: string, from: string, root: string): string | null {
  for (let directory = from; ; directory = dirname(directory)) {
    const candidate = join(directory, 'node_modules', name);
    if (existsSync(join(candidate, 'package.json'))) return candidate;
    if (directory === root || dirname(directory) === directory) return null;
  }
}

function licenseOf(pkg: PackageJson): string {
  if (typeof pkg.license === 'string') return pkg.license;
  if (pkg.license?.type) return pkg.license.type;
  const types = (pkg.licenses ?? []).flatMap(({ type }) => (type ? [type] : []));
  return types.length > 0 ? types.join(' OR ') : 'desconhecida';
}

export function sourceUrlOf(repository: PackageJson['repository']): string | null {
  const raw = typeof repository === 'string' ? repository : repository?.url;
  if (!raw) return null;
  if (/^[\w.-]+\/[\w.-]+$/.test(raw)) return `https://github.com/${raw}`;
  const shorthand = /^(github|gitlab|bitbucket):(.+)$/.exec(raw);
  if (shorthand)
    return `https://${shorthand[1]}.${shorthand[1] === 'bitbucket' ? 'org' : 'com'}/${shorthand[2]}`;
  return raw
    .replace(/^git\+/, '')
    .replace(/^git:\/\//, 'https://')
    .replace(/^ssh:\/\/git@/, 'https://')
    .replace(/\.git$/, '');
}

const LICENSE_FILE = /^(licen[cs]e|copying)(\b|[.-]|$)/i;

export function licenseTextIn(directory: string): string | null {
  const file = readdirSync(directory)
    .filter((name) => LICENSE_FILE.test(name))
    .sort()[0];
  return file ? readFileSync(join(directory, file), 'utf8').trim() : null;
}

/**
 * Dependências de produção (diretas e indiretas) a partir do `package.json` de `root`, na ordem
 * do nome. `peerDependencies` ficam de fora: quem as traz é o app (o Electron, por exemplo).
 */
export function collectProductionPackages(root: string): NoticePackage[] {
  const seen = new Map<string, NoticePackage>();
  const pending: { name: string; from: string; optional: boolean }[] = [];
  const enqueue = (pkg: PackageJson, from: string) => {
    for (const name of Object.keys(pkg.dependencies ?? {}))
      pending.push({ name, from, optional: false });
    for (const name of Object.keys(pkg.optionalDependencies ?? {}))
      pending.push({ name, from, optional: true });
  };
  enqueue(readPackageJson(root), root);

  for (let next = pending.pop(); next; next = pending.pop()) {
    const directory = resolvePackage(next.name, next.from, root);
    if (directory === null) {
      if (next.optional) continue;
      throw new Error(`Dependência não instalada: ${next.name} (rode npm ci)`);
    }
    if (seen.has(directory)) continue;
    const pkg = readPackageJson(directory);
    seen.set(directory, {
      name: pkg.name ?? next.name,
      version: pkg.version ?? '?',
      license: licenseOf(pkg),
      source: sourceUrlOf(pkg.repository),
      licenseText: licenseTextIn(directory),
    });
    enqueue(pkg, directory);
  }

  return [...seen.values()].sort(
    (a, b) => a.name.localeCompare(b.name, 'en') || a.version.localeCompare(b.version, 'en'),
  );
}

export type NoticesInput = {
  packages: readonly NoticePackage[];
  electron: { version: string; licenseText: string };
  filterLists: readonly string[];
};

const RULE = '='.repeat(72);

function section(title: string, body: string): string {
  return `${RULE}\n${title}\n${RULE}\n\n${body.trim()}\n`;
}

/** Pacotes com o mesmo texto de licença (como a MPL-2.0 do Ghostery) saem juntos, uma vez só. */
function groupByLicenseText(packages: readonly NoticePackage[]): [string, NoticePackage[]][] {
  const groups = new Map<string, NoticePackage[]>();
  for (const pkg of packages) {
    const text = pkg.licenseText ?? `Licença ${pkg.license}; o pacote não traz o texto.`;
    groups.set(text, [...(groups.get(text) ?? []), pkg]);
  }
  return [...groups];
}

export function renderNotices({ packages, electron, filterLists }: NoticesInput): string {
  const lists = FILTER_LIST_SOURCES.filter((source) =>
    filterLists.some((url) => url.includes(source.match)),
  );
  const parts = [
    'Glove Browser: avisos de licença de terceiros\n\n' +
      'O Glove é feito com o software livre abaixo. Agradecemos a quem o escreveu.\n',
    section(`Electron ${electron.version} (MIT)`, electron.licenseText),
    section(
      'Chromium',
      'O Glove usa o Chromium pelo Electron. As licenças do Chromium e dos componentes dele ' +
        'estão no arquivo LICENSES.chromium.html, na pasta onde o Glove foi instalado.',
    ),
    section(
      'Tor (BSD-3-Clause)',
      'A janela Tor usa o tor oficial do Tor Project, sem modificações, conferido pela ' +
        'assinatura do projeto. Site: https://www.torproject.org/. Código-fonte: ' +
        'https://gitlab.torproject.org/tpo/core/tor.\n\n' +
        TOR_LICENSE,
    ),
    section(
      'Listas de filtros',
      'O bloqueador e o aviso de site perigoso usam estas listas:\n\n' +
        lists
          .map((list) => `- ${list.name}\n  Licença: ${list.license}\n  ${list.homepage}`)
          .join('\n\n'),
    ),
    section(
      'Pacotes npm',
      packages
        .map(
          (pkg) =>
            `- ${pkg.name} ${pkg.version} (${pkg.license})${pkg.source ? `\n  Código-fonte: ${pkg.source}` : ''}`,
        )
        .join('\n'),
    ),
    ...groupByLicenseText(packages).map(([text, group]) =>
      section(
        `Licença de ${group.map(({ name, version }) => `${name} ${version}`).join(', ')}`,
        text,
      ),
    ),
  ];
  return parts.join('\n');
}

/** Monta o texto completo para o app em `root`, com o Electron instalado em `node_modules`. */
export function buildThirdPartyNotices(root: string, filterLists: readonly string[]): string {
  const electronDirectory = join(root, 'node_modules', 'electron');
  const electronText = licenseTextIn(electronDirectory);
  if (electronText === null) throw new Error('Licença do Electron não encontrada');
  return renderNotices({
    packages: collectProductionPackages(root),
    electron: {
      version: readPackageJson(electronDirectory).version ?? '?',
      licenseText: electronText,
    },
    filterLists,
  });
}
