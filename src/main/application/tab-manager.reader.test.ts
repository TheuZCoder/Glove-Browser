import { describe, expect, it } from 'vitest';
import type { TabFossil } from '../../contracts/fossil';
import { setup } from './tab-manager.fixtures';

const ARTICLE: TabFossil = {
  title: 'Artigo',
  text: 'Texto do artigo',
  article: [{ kind: 'paragraph', text: 'Texto do artigo' }],
};

async function pageOpen(isVault?: (url: string) => boolean) {
  const context = setup(isVault ? { isVault } : {});
  context.manager.open('https://a.test/artigo');
  await Promise.resolve();
  context.surface.view(0).events.onLoadingStopped();
  return context;
}

describe('TabManager: modo leitura (FEAT-086)', () => {
  it('CA-01: lê o artigo, tira a página da memória e mostra o artigo na aba', async () => {
    const { manager, surface } = await pageOpen();
    surface.view(0).articleResult = ARTICLE;
    await expect(manager.openReader()).resolves.toBe(true);
    expect(surface.view(0).destroyed).toBe(true);
    expect(manager.snapshot()[0]).toMatchObject({ isSuspended: true, hasFossil: true });
    expect(manager.activeFossil()).toEqual(ARTICLE);
  });

  it('CA-02: sem artigo, a página fica como está', async () => {
    const { manager, surface } = await pageOpen();
    await expect(manager.openReader()).resolves.toBe(false);
    expect(surface.view(0).destroyed).toBe(false);
    expect(manager.snapshot()[0]?.isSuspended).toBe(false);
  });

  it('CA-03: "ver a página original" recarrega a página e esquece o artigo', async () => {
    const { manager, surface } = await pageOpen();
    surface.view(0).articleResult = ARTICLE;
    await manager.openReader();
    manager.reload();
    expect(surface.views).toHaveLength(2);
    expect(manager.activeFossil()).toBeNull();
  });

  it('CA-04: no modo cofre não abre: nada da página fica guardado', async () => {
    const { manager, surface } = await pageOpen(() => true);
    surface.view(0).articleResult = ARTICLE;
    await expect(manager.openReader()).resolves.toBe(false);
    expect(surface.view(0).destroyed).toBe(false);
  });

  it('na nova guia não há o que ler', async () => {
    const { manager } = setup();
    manager.open();
    await expect(manager.openReader()).resolves.toBe(false);
  });
});
