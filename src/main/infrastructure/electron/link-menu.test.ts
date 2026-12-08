import { describe, expect, it, vi } from 'vitest';
import { linkMenuTemplate, type LinkMenuDeps } from './link-menu';

vi.mock('electron', () => ({ clipboard: { writeText: vi.fn() }, Menu: {} }));

function fakeDeps() {
  return {
    openInBackground: vi.fn<(url: string) => void>(),
    openInPrivateWindow: vi.fn<(url: string) => void>(),
    openInTorWindow: vi.fn<(url: string) => void>(),
    writeText: vi.fn<(text: string) => void>(),
  } satisfies LinkMenuDeps;
}

const LINK = 'https://a.test/artigo?utm_source=x&id=7';
const NORMAL = { offersPrivateWindow: true, offersTorWindow: true };

function choose(label: string, deps: LinkMenuDeps, url = LINK): void {
  const entry = linkMenuTemplate(url, NORMAL, deps).find((item) => item.label === label);
  if (!entry?.click) throw new Error(`Sem o item ${label}.`);
  // O Electron passa o item, a janela e o evento; o menu do link não usa nenhum.
  (entry.click as () => void)();
}

describe('linkMenuTemplate (FEAT-141)', () => {
  it('cada item leva o endereço ao destino dele (CA-01, CA-04)', () => {
    const deps = fakeDeps();
    choose('Abrir link em nova aba', deps);
    choose('Abrir link em janela privada', deps);
    choose('Abrir link na janela Tor', deps);
    expect(deps.openInBackground).toHaveBeenCalledWith(LINK);
    expect(deps.openInPrivateWindow).toHaveBeenCalledWith(LINK);
    expect(deps.openInTorWindow).toHaveBeenCalledWith(LINK);
  });

  it('copia sem os parâmetros de rastreio, como o menu da página', () => {
    const deps = fakeDeps();
    choose('Copiar endereço do link', deps);
    expect(deps.writeText).toHaveBeenCalledWith('https://a.test/artigo?id=7');
  });

  it('sem endereço, nenhum item', () => {
    expect(linkMenuTemplate('', NORMAL, fakeDeps())).toEqual([]);
  });
});
