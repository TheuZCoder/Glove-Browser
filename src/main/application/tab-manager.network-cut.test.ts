import { describe, expect, it } from 'vitest';
import { setup } from './tab-manager.fixtures';

/** Uma aba com página carregada. */
async function pageTab() {
  const context = setup();
  context.manager.open('https://artigo.test/');
  await Promise.resolve();
  const view = context.surface.view(0);
  view.events.onLoadingStopped();
  return { ...context, view };
}

const cutOf = (manager: ReturnType<typeof setup>['manager']) =>
  manager.snapshot()[0]?.pageStatus.networkCut;

describe('TabManager: cortar a rede da aba (FEAT-054)', () => {
  it('CA-01: corta e devolve a rede da página aberta, e a UI sabe', async () => {
    const { manager, view } = await pageTab();
    manager.toggleNetworkCut();
    expect(view.setNetworkCut).toHaveBeenLastCalledWith(true);
    expect(cutOf(manager)).toBe(true);

    manager.toggleNetworkCut();
    expect(view.setNetworkCut).toHaveBeenLastCalledWith(false);
    expect(cutOf(manager)).toBe(false);
  });

  it('não corta a nova guia nem a página de erro', async () => {
    const empty = setup();
    empty.manager.open();
    empty.manager.toggleNetworkCut();
    expect(cutOf(empty.manager)).toBe(false);

    const { manager, view } = await pageTab();
    view.events.onLoadFailed('https://artigo.test/', 'ERR_CONNECTION_REFUSED (-102)');
    manager.toggleNetworkCut();
    expect(view.setNetworkCut).not.toHaveBeenCalled();
  });

  it('CA-02: a página não navega sozinha nem abre pop-up com a rede cortada', async () => {
    const { manager, view } = await pageTab();
    manager.toggleNetworkCut();
    expect(view.events.onNavigationRequested('https://rastreador.test/?dado=1')).toBe(true);
    expect(view.load).toHaveBeenCalledTimes(1);
    expect(view.events.onPopupRequested('https://rastreador.test/')).toBeNull();
    expect(manager.snapshot()[0]?.blockedPopups).toEqual(['https://rastreador.test/']);
  });

  it('CA-03: navegar, recarregar, voltar ou avançar pelo Glove devolve a rede', async () => {
    const { manager, view } = await pageTab();
    view.history = { back: true, forward: true };
    const steps: (() => Promise<void> | void)[] = [
      () => {
        manager.reload();
      },
      () => {
        manager.goBack();
      },
      () => {
        manager.goForward();
      },
      () => manager.navigate('https://outro.test/'),
    ];
    for (const step of steps) {
      manager.toggleNetworkCut();
      expect(cutOf(manager)).toBe(true);
      await step();
      expect(view.setNetworkCut).toHaveBeenLastCalledWith(false);
      expect(cutOf(manager)).toBe(false);
    }
  });

  it('a aba suspensa perde o corte e acorda com rede', async () => {
    const { manager, view } = await pageTab();
    manager.toggleNetworkCut();
    manager.open();
    await manager.suspendTab(1);
    expect(manager.snapshot()[0]?.isSuspended).toBe(true);
    expect(view.isDestroyed()).toBe(true);
    expect(cutOf(manager)).toBe(false);
  });
});
