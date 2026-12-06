import { describe, expect, it, vi } from 'vitest';
import { openLinkInTor, type TorLinkWindow } from './tor-links';

function window(tor: boolean, name: string): TorLinkWindow & { name: string } {
  return { tor, name, tabs: { open: vi.fn() } };
}

function setup(windows: ReturnType<typeof window>[]) {
  const deps = { windows: () => windows, openTorWindow: vi.fn(), focus: vi.fn() };
  return deps;
}

describe('openLinkInTor', () => {
  it('CA-02: sem janela Tor aberta, abre uma nova já com o endereço', () => {
    const normal = window(false, 'normal');
    const deps = setup([normal]);
    openLinkInTor('https://a.test/x', deps);
    expect(deps.openTorWindow).toHaveBeenCalledWith('https://a.test/x');
    expect(normal.tabs.open).not.toHaveBeenCalled();
    expect(deps.focus).not.toHaveBeenCalled();
  });

  it('CA-03: com janela Tor aberta, abre uma aba nela e a traz para a frente', () => {
    const tor = window(true, 'tor');
    const normal = window(false, 'normal');
    const deps = setup([tor, normal]);
    openLinkInTor('https://a.test/x', deps);
    expect(tor.tabs.open).toHaveBeenCalledWith('https://a.test/x');
    expect(normal.tabs.open).not.toHaveBeenCalled();
    expect(deps.focus).toHaveBeenCalledWith(tor);
    expect(deps.openTorWindow).not.toHaveBeenCalled();
  });

  it('CA-03: com mais de uma janela Tor, usa a mais nova', () => {
    const older = window(true, 'antiga');
    const newer = window(true, 'nova');
    const deps = setup([older, window(false, 'normal'), newer]);
    openLinkInTor('https://a.test/x', deps);
    expect(newer.tabs.open).toHaveBeenCalledOnce();
    expect(older.tabs.open).not.toHaveBeenCalled();
  });

  it('com a janela Tor cheia, o erro do limite de abas sobe e nada vai para a frente', () => {
    const tor = window(true, 'tor');
    vi.mocked(tor.tabs.open).mockImplementation(() => {
      throw new Error('limite');
    });
    const deps = setup([tor]);
    expect(() => {
      openLinkInTor('https://a.test/x', deps);
    }).toThrow('limite');
    expect(deps.focus).not.toHaveBeenCalled();
  });
});
