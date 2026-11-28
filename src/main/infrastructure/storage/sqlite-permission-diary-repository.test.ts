import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Logger } from '../../application/ports';
import { SqlitePermissionDiaryRepository } from './sqlite-permission-diary-repository';

const DAY = 24 * 60 * 60 * 1000;
const NOW = 100 * DAY;

describe('SqlitePermissionDiaryRepository (FEAT-062)', () => {
  let directory: string;
  let path: string;
  let logger: Logger;
  const open = (now = NOW) => new SqlitePermissionDiaryRepository({ path, logger, now: () => now });

  beforeEach(async () => {
    directory = await fs.mkdtemp(join(tmpdir(), 'glove-diary-'));
    path = join(directory, 'permission-diary.sqlite');
    logger = { warn: vi.fn(), error: vi.fn() };
  });
  afterEach(async () => {
    await fs.rm(directory, { recursive: true, force: true });
  });

  it('guarda e lista do mais recente ao mais antigo, só o período pedido', () => {
    const repository = open();
    repository.record([
      { site: 'a.test', kind: 'camera', startedAt: NOW - 50, endedAt: NOW - 40 },
      { site: 'b.test', kind: 'microphone', startedAt: NOW - 30, endedAt: NOW - 10 },
      { site: 'c.test', kind: 'geolocation', startedAt: NOW - 9 * DAY, endedAt: NOW - 8 * DAY },
    ]);
    expect(repository.list(NOW - DAY, 10)).toEqual([
      { site: 'b.test', kind: 'microphone', startedAt: NOW - 30, endedAt: NOW - 10 },
      { site: 'a.test', kind: 'camera', startedAt: NOW - 50, endedAt: NOW - 40 },
    ]);
    expect(repository.list(0, 1)).toHaveLength(1);
    repository.close();
  });

  it('sobrevive a reabrir e apaga o que passou de 30 dias', () => {
    const first = open();
    first.record([
      { site: 'a.test', kind: 'camera', startedAt: NOW - 31 * DAY, endedAt: NOW - 31 * DAY },
      { site: 'b.test', kind: 'camera', startedAt: NOW - DAY, endedAt: NOW - DAY },
    ]);
    first.close();
    const second = open();
    expect(second.list(0, 10).map(({ site }) => site)).toEqual(['b.test']);
    second.close();
  });

  it('CA-04: apaga por período e por site, como o histórico', () => {
    const repository = open();
    repository.record([
      { site: 'a.test', kind: 'camera', startedAt: NOW - 3 * DAY, endedAt: NOW - 3 * DAY },
      { site: 'a.test', kind: 'camera', startedAt: NOW - 10, endedAt: NOW - 5 },
      { site: 'b.test', kind: 'camera', startedAt: NOW - 10, endedAt: NOW - 5 },
    ]);
    repository.removeMatching({ since: NOW - DAY, site: 'a.test' });
    expect(repository.list(0, 10).map(({ site, endedAt }) => [site, endedAt])).toEqual([
      ['b.test', NOW - 5],
      ['a.test', NOW - 3 * DAY],
    ]);
    repository.removeMatching({ since: null, site: null });
    expect(repository.list(0, 10)).toEqual([]);
    repository.close();
  });

  it('se o arquivo não abre, segue sem diário', async () => {
    await fs.mkdir(path);
    const repository = open();
    expect(logger.error).toHaveBeenCalled();
    repository.record([{ site: 'a.test', kind: 'camera', startedAt: 1, endedAt: 2 }]);
    expect(repository.list(0, 10)).toEqual([]);
    repository.close();
  });
});
