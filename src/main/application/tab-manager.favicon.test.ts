import { describe, expect, it } from 'vitest';
import { setup } from './tab-manager.fixtures';

const ICON = 'data:image/png;base64,AAAA';

async function onePage() {
  const context = setup();
  context.manager.open('https://news.example.com/');
  await Promise.resolve();
  const view = context.surface.view(0);
  view.favicon.mockResolvedValue(ICON);
  return { ...context, view };
}

async function settle() {
  for (let i = 0; i < 3; i++) await Promise.resolve();
}

describe('TabManager: ícone do site (FEAT-089)', () => {
  it('CA-01: baixa só o ícone do mesmo site e mostra na aba', async () => {
    const { manager, view } = await onePage();
    expect(manager.snapshot()[0]?.favicon).toBeNull();
    view.events.onFaviconsFound([
      'https://tracker.example.net/i.png',
      'https://static.example.com/f.png',
    ]);
    await settle();
    expect(view.favicon).toHaveBeenCalledExactlyOnceWith('https://static.example.com/f.png');
    expect(manager.snapshot()[0]?.favicon).toBe(ICON);
  });

  it('CA-02: o mesmo ícone de novo não é pedido outra vez', async () => {
    const { view } = await onePage();
    view.events.onFaviconsFound(['https://news.example.com/f.png']);
    view.events.onFaviconsFound(['https://news.example.com/f.png']);
    await settle();
    expect(view.favicon).toHaveBeenCalledTimes(1);
  });

  it('CA-03: trocar de documento apaga o ícone, e a resposta atrasada da página antiga é descartada', async () => {
    const { manager, view } = await onePage();
    let answer: (icon: string | null) => void = () => undefined;
    view.favicon.mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    view.events.onFaviconsFound(['https://news.example.com/old.png']);
    view.events.onDocumentNavigationStarted({ isSameDocument: false });
    answer(ICON);
    await settle();
    expect(manager.snapshot()[0]?.favicon).toBeNull();
  });

  it('CA-04: pular para uma âncora mantém o ícone', async () => {
    const { manager, view } = await onePage();
    view.events.onFaviconsFound(['https://news.example.com/f.png']);
    await settle();
    view.events.onDocumentNavigationStarted({ isSameDocument: true });
    expect(manager.snapshot()[0]?.favicon).toBe(ICON);
  });

  it('CA-05: a aba de rede cortada não pede ícone', async () => {
    const { manager, view } = await onePage();
    manager.toggleNetworkCut();
    view.events.onFaviconsFound(['https://news.example.com/f.png']);
    await settle();
    expect(view.favicon).not.toHaveBeenCalled();
  });
});

describe('TabManager: ícone que muda sem parar (FEAT-142)', () => {
  it('avisa a UI já na primeira troca e junta as seguintes da rajada', async () => {
    let now = 10_000;
    const context = setup({ now: () => now });
    context.manager.open('https://news.example.com/');
    await Promise.resolve();
    const view = context.surface.view(0);
    view.favicon.mockImplementation((url: string) => Promise.resolve(url));
    context.onChange.mockClear();
    view.events.onFaviconsFound(['data:image/png;base64,AAAA']);
    await settle();
    now += 100;
    view.events.onFaviconsFound(['data:image/png;base64,BBBB']);
    await settle();
    now += 1_000;
    view.events.onFaviconsFound(['data:image/png;base64,CCCC']);
    await settle();
    expect(context.onChange.mock.calls).toEqual([['interaction'], ['background'], ['interaction']]);
    expect(context.manager.snapshot()[0]?.favicon).toBe('data:image/png;base64,CCCC');
  });
});
