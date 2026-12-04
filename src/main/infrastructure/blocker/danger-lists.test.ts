import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DangerIndex } from '../../domain/dangerous-sites/danger-index';
import { DANGER_LISTS } from '../../domain/dangerous-sites/danger-sources';
import { downloadDangerIndex } from './danger-lists';

const work = mkdtempSync(join(tmpdir(), 'glove-danger-'));
afterEach(() => {
  rmSync(work, { recursive: true, force: true });
});

const manyHosts = (prefix: string) =>
  Array.from({ length: 800 }, (_, index) => `${prefix}${String(index)}.top`).join('\n');

describe('downloadDangerIndex (FEAT-119)', () => {
  it('junta as duas listas e grava o índice no perfil', async () => {
    const path = join(work, 'dangerous-sites.bin');
    const asked: string[] = [];
    const { engine } = await downloadDangerIndex(path, (url) => {
      asked.push(url);
      return Promise.resolve(manyHosts(url.includes('phishing') ? 'golpe' : 'malware'));
    });
    expect(asked).toEqual([...DANGER_LISTS]);
    expect(engine.matches('https://golpe7.top/')).toBe(true);
    expect(DangerIndex.fromBytes(readFileSync(path)).matches('https://malware9.top/')).toBe(true);
  });

  it('lista quase vazia (página de erro) é recusada', async () => {
    await expect(
      downloadDangerIndex(join(work, 'x.bin'), () => Promise.resolve('<html>erro</html>')),
    ).rejects.toThrow();
  });
});
