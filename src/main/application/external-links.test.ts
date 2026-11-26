import { describe, expect, it, vi } from 'vitest';
import { ExternalLinks, type ExternalLinkDependencies, type LinkWindow } from './external-links';

function windowOf(scope: LinkWindow['scope'], tor = false, url: string | null = null) {
  return {
    scope,
    tor,
    tabs: {
      open: vi.fn(),
      activePage: vi.fn(() => (url === null ? null : { url, title: '' })),
      closeActive: vi.fn(),
    },
  } satisfies LinkWindow;
}
type FakeWindow = ReturnType<typeof windowOf>;

function setup(windows: FakeWindow[], quarantine = true) {
  const deps = {
    windows: () => windows,
    quarantine: () => quarantine,
    openWindow: vi.fn(),
    focus: vi.fn(),
  } satisfies ExternalLinkDependencies<FakeWindow>;
  const links = new ExternalLinks(deps);
  links.ready();
  return { links, deps };
}

describe('ExternalLinks', () => {
  it('CA-01: com quarentena, o link abre numa janela privada nova, marcado', () => {
    const { links, deps } = setup([windowOf('normal')]);
    links.receive('https://loja.test/');
    expect(deps.openWindow).toHaveBeenCalledWith('private', 'https://loja.test/', true);
  });

  it('CA-01: reaproveita a janela privada mais nova, nunca a do Tor', () => {
    const older = windowOf('private');
    const newer = windowOf('private');
    const tor = windowOf('private', true);
    const { links, deps } = setup([older, newer, tor]);
    links.receive('https://loja.test/');
    expect(newer.tabs.open).toHaveBeenCalledWith('https://loja.test/', true);
    expect(older.tabs.open).not.toHaveBeenCalled();
    expect(tor.tabs.open).not.toHaveBeenCalled();
    expect(deps.focus).toHaveBeenCalledWith(newer);
  });

  it('CA-03: sem quarentena, vai para a janela normal', () => {
    const normal = windowOf('normal');
    const { links } = setup([normal, windowOf('private')], false);
    links.receive('https://loja.test/');
    expect(normal.tabs.open).toHaveBeenCalledWith('https://loja.test/', false);
  });

  it('CA-02: "Abrir normalmente" fecha a aba privada e abre a página na janela normal', () => {
    const normal = windowOf('normal');
    const quarantine = windowOf('private', false, 'https://loja.test/p');
    const { links } = setup([normal, quarantine]);
    links.openNormally(quarantine);
    expect(quarantine.tabs.closeActive).toHaveBeenCalled();
    expect(normal.tabs.open).toHaveBeenCalledWith('https://loja.test/p', false);
  });

  it('"Abrir normalmente" não tira nada da janela Tor nem da normal', () => {
    const tor = windowOf('private', true, 'https://loja.test/');
    const normal = windowOf('normal', false, 'https://loja.test/');
    const { links, deps } = setup([normal, tor]);
    links.openNormally(tor);
    links.openNormally(normal);
    expect(tor.tabs.closeActive).not.toHaveBeenCalled();
    expect(normal.tabs.closeActive).not.toHaveBeenCalled();
    expect(deps.openWindow).not.toHaveBeenCalled();
  });

  it('CA-05: abrir o Glove de novo sem link abre uma janela normal', () => {
    const { links, deps } = setup([windowOf('normal')]);
    links.receive(null);
    expect(deps.openWindow).toHaveBeenCalledWith('normal');
  });

  it('o que chega antes de estar pronto espera', () => {
    const deps = {
      windows: () => [],
      quarantine: () => true,
      openWindow: vi.fn(),
      focus: vi.fn(),
    } satisfies ExternalLinkDependencies<FakeWindow>;
    const links = new ExternalLinks(deps);
    links.receive('https://loja.test/');
    expect(deps.openWindow).not.toHaveBeenCalled();
    links.ready();
    expect(deps.openWindow).toHaveBeenCalledWith('private', 'https://loja.test/', true);
  });
});
