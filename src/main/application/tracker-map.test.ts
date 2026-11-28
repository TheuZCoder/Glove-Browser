import { describe, expect, it, vi } from 'vitest';
import { TRACKER_FLUSH_MS, TrackerMap } from './tracker-map';

function setup() {
  const repository = { record: vi.fn(), report: vi.fn(() => []), removeMatching: vi.fn() };
  let flush: (() => void) | null = null;
  const schedule = vi.fn((run: () => void, delayMs: number) => {
    expect(delayMs).toBe(TRACKER_FLUSH_MS);
    flush = run;
    return () => (flush = null);
  });
  const map = new TrackerMap({ repository: () => repository, now: () => 1_000_000_000, schedule });
  return { map, repository, schedule, fire: () => flush?.() };
}

describe('TrackerMap (FEAT-056)', () => {
  it('CA-02: junta os bloqueios e grava em lote, um par por vez', () => {
    const { map, repository, schedule, fire } = setup();
    map.sighted({ tracker: 'rastreio.test', site: 'a.test' });
    map.sighted({ tracker: 'rastreio.test', site: 'a.test' });
    map.sighted({ tracker: 'rastreio.test', site: 'b.test' });
    expect(schedule).toHaveBeenCalledOnce();
    expect(repository.record).not.toHaveBeenCalled();
    fire();
    expect(repository.record).toHaveBeenCalledWith([
      { tracker: 'rastreio.test', site: 'a.test', seenAt: 1_000_000_000 },
      { tracker: 'rastreio.test', site: 'b.test', seenAt: 1_000_000_000 },
    ]);
  });

  it('o relatório grava o que falta e olha a última semana', () => {
    const { map, repository } = setup();
    map.sighted({ tracker: 'rastreio.test', site: 'a.test' });
    expect(map.report().since).toBe(1_000_000_000 - 7 * 24 * 60 * 60 * 1000);
    expect(repository.record).toHaveBeenCalledOnce();
    expect(repository.report).toHaveBeenCalledOnce();
  });

  it('limpar grava antes e apaga com o filtro do histórico', () => {
    const { map, repository } = setup();
    map.sighted({ tracker: 'rastreio.test', site: 'a.test' });
    map.removeMatching({ since: null, site: 'a.test' });
    expect(repository.record).toHaveBeenCalledOnce();
    expect(repository.removeMatching).toHaveBeenCalledWith({ since: null, site: 'a.test' });
  });

  it('sem arquivo (falhou ao abrir), não guarda nada', () => {
    const map = new TrackerMap({ repository: () => null, now: () => 0 });
    map.sighted({ tracker: 'rastreio.test', site: 'a.test' });
    expect(map.report().trackers).toEqual([]);
  });
});
