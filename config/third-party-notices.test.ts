import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { adsAndTrackingLists } from '@ghostery/adblocker-electron';
import { DANGER_LISTS } from '../src/main/domain/dangerous-sites/danger-sources';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildThirdPartyNotices,
  collectProductionPackages,
  filterListSourceOf,
  renderNotices,
  sourceUrlOf,
} from './third-party-notices';

let root: string;

function writePackage(directory: string, pkg: object, license?: string) {
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, 'package.json'), JSON.stringify(pkg));
  if (license !== undefined) writeFileSync(join(directory, 'LICENSE'), license);
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'glove-notices-'));
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('collectProductionPackages', () => {
  it('pega dependências diretas e indiretas, inclusive aninhadas, sem as de desenvolvimento nem peers', () => {
    writePackage(root, {
      dependencies: { a: '1' },
      optionalDependencies: { ausente: '1' },
      devDependencies: { dev: '1' },
    });
    writePackage(
      join(root, 'node_modules/a'),
      {
        name: 'a',
        version: '1.0.0',
        license: 'MIT',
        repository: 'git+https://github.com/x/a.git',
        dependencies: { b: '2' },
        peerDependencies: { electron: '*' },
      },
      'MIT a',
    );
    writePackage(
      join(root, 'node_modules/a/node_modules/b'),
      {
        name: 'b',
        version: '2.0.0',
        license: { type: 'ISC' },
      },
      'ISC b',
    );
    writePackage(join(root, 'node_modules/b'), { name: 'b', version: '1.0.0' });
    writePackage(join(root, 'node_modules/dev'), { name: 'dev', version: '1.0.0' });
    writePackage(join(root, 'node_modules/electron'), { name: 'electron', version: '1.0.0' });

    expect(collectProductionPackages(root)).toEqual([
      {
        name: 'a',
        version: '1.0.0',
        license: 'MIT',
        source: 'https://github.com/x/a',
        licenseText: 'MIT a',
      },
      { name: 'b', version: '2.0.0', license: 'ISC', source: null, licenseText: 'ISC b' },
    ]);
  });

  it('falha se uma dependência obrigatória não estiver instalada', () => {
    writePackage(root, { dependencies: { falta: '1' } });
    expect(() => collectProductionPackages(root)).toThrow(/falta/);
  });
});

describe('sourceUrlOf', () => {
  it.each([
    ['ghostery/adblocker', 'https://github.com/ghostery/adblocker'],
    ['github:remusao/tldts', 'https://github.com/remusao/tldts'],
    ['git://github.com/x/y.git', 'https://github.com/x/y'],
    [{ url: 'git+https://github.com/react/react.git' }, 'https://github.com/react/react'],
    [undefined, null],
  ])('%j vira %s', (repository, expected) => {
    expect(sourceUrlOf(repository)).toBe(expected);
  });
});

describe('listas de filtros', () => {
  it('toda lista usada pelo Ghostery tem origem e licença conhecidas', () => {
    for (const url of [...adsAndTrackingLists, ...DANGER_LISTS]) {
      expect(filterListSourceOf(url), url).toBeDefined();
    }
  });
});

describe('renderNotices', () => {
  const text = renderNotices({
    electron: { version: '45.0.0', licenseText: 'Copyright Electron' },
    filterLists: ['https://x/easylist/easylist.txt'],
    packages: [
      { name: 'm1', version: '1.0.0', license: 'MPL-2.0', source: 'https://m', licenseText: 'MPL' },
      { name: 'm2', version: '1.0.0', license: 'MPL-2.0', source: 'https://m', licenseText: 'MPL' },
      { name: 'sem', version: '1.0.0', license: 'MIT', source: null, licenseText: null },
    ],
  });

  it('traz Electron, Chromium, listas usadas e o código-fonte de cada pacote', () => {
    expect(text).toContain('Electron 45.0.0 (MIT)');
    expect(text).toContain('LICENSES.chromium.html');
    expect(text).toContain('EasyList');
    expect(text).not.toContain('uBlock');
    expect(text).toContain('- m1 1.0.0 (MPL-2.0)\n  Código-fonte: https://m');
  });

  it('escreve um texto de licença repetido uma vez só', () => {
    expect(text).toContain('Licença de m1 1.0.0, m2 1.0.0');
    expect(text.match(/^MPL$/gm)).toHaveLength(1);
    expect(text).toContain('Licença MIT; o pacote não traz o texto.');
  });
});

it('o app real gera avisos com o Ghostery e o React', () => {
  const text = buildThirdPartyNotices(join(__dirname, '..'), adsAndTrackingLists);
  expect(text).toContain('@ghostery/adblocker-electron');
  expect(text).toContain('Mozilla Public License Version 2.0');
  expect(text).toMatch(/- react \d/);
  expect(text).not.toContain('- vitest');
});
