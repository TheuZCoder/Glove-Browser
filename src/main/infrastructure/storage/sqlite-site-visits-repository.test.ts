import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { SqliteSiteVisitsRepository } from './sqlite-site-visits-repository';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('SqliteSiteVisitsRepository (FEAT-108)', () => {
  let directory: string;
  let logger: {
    warn: Mock<(message: string, detail?: unknown) => void>;
    error: Mock<(message: string, detail?: unknown) => void>;
  };
  const open = () =>
    new SqliteSiteVisitsRepository({ path: join(directory, 'site-visits.sqlite'), logger });

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'glove-visits-'));
    logger = { warn: vi.fn(), error: vi.fn() };
  });
  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it('guarda o dia mais recente de cada site e sobrevive a reabrir', () => {
    const visits = open();
    visits.record('a.com', 10);
    visits.record('a.com', 8);
    visits.recordFirstSeen(['a.com', 'b.com'], 12);
    visits.close();
    const reopened = open();
    expect(reopened.lastVisits()).toEqual(
      new Map([
        ['a.com', 10],
        ['b.com', 12],
      ]),
    );
    reopened.close();
  });

  it('esquece os sites limpos e soma a faxina só no mês corrente', () => {
    const visits = open();
    visits.record('a.com', 1);
    visits.record('b.com', 1);
    visits.forget(['a.com'], '2026-10');
    visits.forget(['b.com'], '2026-11');
    visits.forget([], '2026-11');
    expect(visits.lastVisits().size).toBe(0);
    expect(visits.cleanedIn('2026-11')).toBe(1);
    expect(visits.cleanedIn('2026-10')).toBe(0);
    visits.close();
  });

  it('"Limpar dados de navegação" tira as visitas do período ou do site', () => {
    const visits = open();
    visits.record('a.com', 10);
    visits.record('b.com', 20);
    visits.record('c.com', 20);
    visits.removeMatching({ since: null, site: 'c.com' });
    visits.removeMatching({ since: 15 * DAY_MS, site: null });
    expect([...visits.lastVisits().keys()]).toEqual(['a.com']);
    visits.close();
  });

  it('arquivo estragado: segue sem a faxina, sem erro', () => {
    writeFileSync(join(directory, 'site-visits.sqlite'), 'não é um banco');
    const visits = open();
    expect(visits.isOpen).toBe(false);
    visits.record('a.com', 1);
    expect(visits.lastVisits().size).toBe(0);
    expect(visits.cleanedIn('2026-11')).toBe(0);
    expect(logger.error).toHaveBeenCalled();
    visits.close();
  });
});
