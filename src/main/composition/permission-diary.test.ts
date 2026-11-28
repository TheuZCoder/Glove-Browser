import { describe, expect, it, vi } from 'vitest';
import { createPermissionDiary } from './permission-diary';
import type { BrowserRuntime } from './runtime';

const runtime = (scope: 'normal' | 'private', tor: boolean, owns: boolean) =>
  ({ scope, tor, tabs: { ownsContents: () => owns } }) as unknown as BrowserRuntime;

function setup(runtimes: BrowserRuntime[]) {
  const composed = createPermissionDiary({
    runtimes: () => runtimes,
    logger: { warn: vi.fn(), error: vi.fn() },
  });
  const started = vi.spyOn(composed.diary, 'started');
  return { composed, started };
}

const USE = { contentsId: 7, site: 'meet.test', kinds: ['camera'] as const };

describe('createPermissionDiary (FEAT-062)', () => {
  it('CA-05: só a janela normal dona da página escreve; privada e Tor nunca', () => {
    const normal = setup([runtime('private', false, false), runtime('normal', false, true)]);
    normal.composed.started(USE);
    expect(normal.started).toHaveBeenCalledWith(7, 'meet.test', ['camera']);

    for (const owner of [runtime('private', false, true), runtime('normal', true, true)]) {
      const other = setup([owner]);
      other.composed.started(USE);
      expect(other.started).not.toHaveBeenCalled();
    }
  });
});
