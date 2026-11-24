import { describe, expect, it, vi } from 'vitest';
import { recordBlockedRequest } from './record-blocked-request';

function setup() {
  return {
    blocker: { recordBlocked: vi.fn() },
    tabs: { recordBlocked: vi.fn(() => true) },
    publish: vi.fn(),
  };
}

describe('recordBlockedRequest', () => {
  it('conta na sessão e na aba e publica em segundo plano', () => {
    const deps = setup();
    recordBlockedRequest({ contentsId: 7, category: 'trackers' }, deps);
    expect(deps.blocker.recordBlocked).toHaveBeenCalledWith('trackers');
    expect(deps.tabs.recordBlocked).toHaveBeenCalledWith(7, 'trackers');
    expect(deps.publish).toHaveBeenCalledWith('background');
  });

  it('requisição sem aba conta só na sessão', () => {
    const deps = setup();
    recordBlockedRequest({ contentsId: null, category: 'ads' }, deps);
    expect(deps.blocker.recordBlocked).toHaveBeenCalledWith('ads');
    expect(deps.tabs.recordBlocked).not.toHaveBeenCalled();
  });
});
