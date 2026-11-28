import { describe, expect, it, vi } from 'vitest';
import { recordBlockedRequest } from './record-blocked-request';

function setup() {
  return {
    blocker: { recordBlocked: vi.fn() },
    tabs: { recordBlocked: vi.fn(() => true) },
    sighted: vi.fn(),
    publish: vi.fn(),
  };
}

const PIXEL = 'https://px.rastreio.test/p.gif';

describe('recordBlockedRequest', () => {
  it('conta na sessão e na aba, com o domínio no recibo, e publica em segundo plano', () => {
    const deps = setup();
    recordBlockedRequest(
      { contentsId: 7, category: 'trackers', requestUrl: PIXEL, pageUrl: 'https://jornal.test/' },
      deps,
    );
    expect(deps.blocker.recordBlocked).toHaveBeenCalledWith('trackers');
    expect(deps.tabs.recordBlocked).toHaveBeenCalledWith(7, 'trackers', 'rastreio.test');
    expect(deps.publish).toHaveBeenCalledWith('background');
  });

  it('FEAT-056: o domínio de outro site vira "visto em" o site da página', () => {
    const deps = setup();
    recordBlockedRequest(
      { contentsId: 7, category: 'ads', requestUrl: PIXEL, pageUrl: 'https://jornal.test/' },
      deps,
    );
    expect(deps.sighted).toHaveBeenCalledWith(7, { tracker: 'rastreio.test', site: 'jornal.test' });
  });

  it('o mesmo site entra no recibo, mas não segue ninguém entre sites', () => {
    const deps = setup();
    recordBlockedRequest(
      {
        contentsId: 7,
        category: 'ads',
        requestUrl: 'https://ads.jornal.test/x.js',
        pageUrl: 'https://jornal.test/',
      },
      deps,
    );
    expect(deps.tabs.recordBlocked).toHaveBeenCalledWith(7, 'ads', 'jornal.test');
    expect(deps.sighted).not.toHaveBeenCalled();
  });

  it('requisição sem aba conta só na sessão', () => {
    const deps = setup();
    recordBlockedRequest(
      { contentsId: null, category: 'ads', requestUrl: PIXEL, pageUrl: null },
      deps,
    );
    expect(deps.blocker.recordBlocked).toHaveBeenCalledWith('ads');
    expect(deps.tabs.recordBlocked).not.toHaveBeenCalled();
    expect(deps.sighted).not.toHaveBeenCalled();
  });
});
