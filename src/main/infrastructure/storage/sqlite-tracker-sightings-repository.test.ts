import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Logger } from '../../application/ports';
import { SqliteTrackerSightingsRepository } from './sqlite-tracker-sightings-repository';

const DAY = 24 * 60 * 60 * 1000;
const NOW = 100 * DAY;

describe('SqliteTrackerSightingsRepository (FEAT-056)', () => {
  let directory: string;
  let path: string;
  let logger: Logger;
  const open = (now = NOW) =>
    new SqliteTrackerSightingsRepository({ path, logger, now: () => now });

  beforeEach(async () => {
    directory = await fs.mkdtemp(join(tmpdir(), 'glove-trackers-'));
    path = join(directory, 'trackers.sqlite');
    logger = { warn: vi.fn(), error: vi.fn() };
  });
  afterEach(async () => {
    await fs.rm(directory, { recursive: true, force: true });
  });

  it('CA-01: conta sites diferentes por domínio, o que mais segue em cima', () => {
    const repository = open();
    repository.record([
      { tracker: 'rastreio.test', site: 'a.test', seenAt: NOW - 3 },
      { tracker: 'rastreio.test', site: 'b.test', seenAt: NOW - 2 },
      { tracker: 'rastreio.test', site: 'a.test', seenAt: NOW - 1 },
      { tracker: 'pixel.test', site: 'a.test', seenAt: NOW - 1 },
      { tracker: 'antigo.test', site: 'c.test', seenAt: NOW - 8 * DAY },
    ]);
    expect(repository.report(NOW - 7 * DAY)).toEqual([
      { tracker: 'rastreio.test', sites: 2, lastSeen: NOW - 1, recentSites: ['a.test', 'b.test'] },
      { tracker: 'pixel.test', sites: 1, lastSeen: NOW - 1, recentSites: ['a.test'] },
    ]);
    repository.close();
  });

  it('CA-03: limpa por site e por período, como o histórico', () => {
    const repository = open();
    repository.record([
      { tracker: 'rastreio.test', site: 'a.test', seenAt: NOW - 2 * DAY },
      { tracker: 'rastreio.test', site: 'b.test', seenAt: NOW - 1 },
    ]);
    repository.removeMatching({ since: null, site: 'b.test' });
    expect(repository.report(0).map(({ recentSites }) => recentSites)).toEqual([['a.test']]);
    repository.removeMatching({ since: NOW - 3 * DAY, site: null });
    expect(repository.report(0)).toEqual([]);
    repository.close();
  });

  it('esquece o que passou de 30 dias ao abrir', () => {
    const first = open(NOW);
    first.record([{ tracker: 'rastreio.test', site: 'a.test', seenAt: NOW }]);
    first.close();
    const later = open(NOW + 31 * DAY);
    expect(later.report(0)).toEqual([]);
    later.close();
  });

  it('sem conseguir abrir, registra o erro e segue vazio', async () => {
    await fs.mkdir(path);
    const repository = open();
    repository.record([{ tracker: 'rastreio.test', site: 'a.test', seenAt: NOW }]);
    expect(repository.report(0)).toEqual([]);
    expect(logger.error).toHaveBeenCalledOnce();
  });
});
