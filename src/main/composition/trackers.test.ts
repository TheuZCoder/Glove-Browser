import { describe, expect, it, vi } from 'vitest';
import type { BrowserRuntime } from './runtime';
import { createTrackers } from './trackers';

const runtime = (scope: 'normal' | 'private', tor: boolean, owns: boolean) =>
  ({ scope, tor, tabs: { ownsContents: () => owns } }) as unknown as BrowserRuntime;

function setup(runtimes: BrowserRuntime[]) {
  const trackers = createTrackers({
    runtimes: () => runtimes,
    logger: { warn: vi.fn(), error: vi.fn() },
  });
  const sighted = vi.spyOn(trackers.map, 'sighted');
  return { trackers, sighted };
}

const SIGHTING = { tracker: 'rastreio.test', site: 'jornal.test' };

describe('createTrackers (FEAT-056)', () => {
  it('CA-04: só a janela normal dona da página grava; privada e Tor nunca', () => {
    const normal = setup([runtime('private', false, false), runtime('normal', false, true)]);
    normal.trackers.sighted(7, SIGHTING);
    expect(normal.sighted).toHaveBeenCalledWith(SIGHTING);

    for (const owner of [runtime('private', false, true), runtime('private', true, true)]) {
      const other = setup([owner]);
      other.trackers.sighted(7, SIGHTING);
      expect(other.sighted).not.toHaveBeenCalled();
    }
  });
});
