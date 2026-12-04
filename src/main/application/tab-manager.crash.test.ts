import { describe, expect, it } from 'vitest';
import { setup } from './tab-manager.fixtures';

/** FEAT-044: a página que cai ou trava vira página de erro, e recarregar a recupera. */
async function openedPage() {
  const context = setup();
  context.manager.open('https://a.test/caminho');
  await Promise.resolve();
  const view = context.surface.view(0);
  view.events.onLoadingStopped();
  return { ...context, view };
}

describe('TabManager: aba que travou (FEAT-044)', () => {
  it('CA-01: a página que cai mostra a página de erro, não a aba em branco', async () => {
    const { manager, surface, view } = await openedPage();
    expect(surface.visible.has(view)).toBe(true);
    view.events.onPageGone('crashed');
    expect(manager.snapshot()[0]?.error).toEqual({
      url: 'https://a.test/caminho',
      description: 'crashed',
      kind: 'crashed',
    });
    // A view sai da janela para a UI desenhar o erro no lugar.
    expect(surface.visible.has(view)).toBe(false);
  });

  it('CA-02: "Tentar novamente" recarrega num processo novo, e a página volta', async () => {
    const { manager, surface, view } = await openedPage();
    view.events.onPageGone('crashed');
    manager.reload();
    expect(view.recover).toHaveBeenCalledOnce();
    expect(view.reload).not.toHaveBeenCalled();
    view.events.onLoadingStarted();
    expect(manager.snapshot()[0]?.error).toBeNull();
    expect(surface.visible.has(view)).toBe(true);
  });

  it('CA-03: sem memória, a explicação é outra', async () => {
    const { manager, view } = await openedPage();
    view.events.onPageGone('oom');
    expect(manager.snapshot()[0]?.error?.kind).toBe('out-of-memory');
  });

  it('CA-04: a página travada mostra o aviso e some se ela voltar sozinha', async () => {
    const { manager, surface, view } = await openedPage();
    view.events.onUnresponsive();
    expect(manager.snapshot()[0]?.error?.kind).toBe('unresponsive');
    expect(surface.visible.has(view)).toBe(false);
    view.events.onResponsive();
    expect(manager.snapshot()[0]?.error).toBeNull();
    expect(surface.visible.has(view)).toBe(true);
  });

  it('recarregar a página travada encerra o processo dela', async () => {
    const { manager, view } = await openedPage();
    view.events.onUnresponsive();
    manager.reload();
    expect(view.recover).toHaveBeenCalledOnce();
  });

  it('erro de rede continua com o recarregar comum', async () => {
    const { manager, view } = await openedPage();
    view.events.onLoadFailed('https://a.test/caminho', 'ERR_CONNECTION_RESET');
    manager.reload();
    expect(view.reload).toHaveBeenCalledOnce();
    expect(view.recover).not.toHaveBeenCalled();
  });

  it('voltar a responder não apaga um erro de outro tipo', async () => {
    const { manager, view } = await openedPage();
    view.events.onPageGone('crashed');
    view.events.onResponsive();
    expect(manager.snapshot()[0]?.error?.kind).toBe('crashed');
  });

  it('travar depois de cair não troca o erro', async () => {
    const { manager, view } = await openedPage();
    view.events.onPageGone('crashed');
    view.events.onUnresponsive();
    expect(manager.snapshot()[0]?.error?.kind).toBe('crashed');
  });

  it('saída normal do processo não mostra erro', async () => {
    const { manager, view, onChange } = await openedPage();
    const calls = onChange.mock.calls.length;
    view.events.onPageGone('clean-exit');
    expect(manager.snapshot()[0]?.error).toBeNull();
    expect(onChange.mock.calls.length).toBe(calls);
  });

  it('a queda registra o motivo, nunca o endereço', async () => {
    const { logger, view } = await openedPage();
    view.events.onPageGone('crashed');
    expect(logger.warn).toHaveBeenCalledWith('Glove: o processo de uma aba terminou (crashed).');
  });

  it('a queda de uma aba de fundo não mexe na aba ativa', async () => {
    const { manager, surface, view } = await openedPage();
    manager.open('https://b.test/');
    await Promise.resolve();
    const active = surface.view(1);
    view.events.onPageGone('crashed');
    expect(surface.visible.has(active)).toBe(true);
    expect(manager.snapshot()[1]?.error).toBeNull();
    expect(manager.snapshot()[0]?.error?.kind).toBe('crashed');
  });

  it('a busca na página acaba quando ela cai', async () => {
    const { manager, view } = await openedPage();
    manager.pageTools.findInPage('gato', true);
    view.events.onFindResult({ activeMatch: 1, matches: 3 });
    view.events.onPageGone('crashed');
    expect(manager.snapshot()[0]?.find).toBeNull();
  });

  it('a aba suspensa não recebe a queda do processo antigo', async () => {
    const { manager, view } = await openedPage();
    manager.open();
    await manager.suspendTab(manager.snapshot()[0]?.id ?? 0);
    view.events.onPageGone('killed');
    expect(manager.snapshot()[0]).toMatchObject({ isSuspended: true, error: null });
  });
});
