import { expect, test } from './glove-app';

// FEAT-136: o ícone de carregando gira em passos e para sozinho; uma página que não termina de
// carregar não faz a interface e a GPU redesenharem para sempre.
test('o ícone de carregando gira em 8 passos e para depois de 5 voltas', async ({
  glove: { ui },
}) => {
  const animation = await ui.evaluate(() => {
    // Os testes compilam sem os tipos do DOM; só o necessário aqui.
    type Element = { className: string };
    type Style = { animationIterationCount: string; animationTimingFunction: string };
    const page = globalThis as unknown as {
      document: { createElement(tag: string): Element; body: { append(node: Element): void } };
      getComputedStyle(element: Element): Style;
    };
    const probe = page.document.createElement('span');
    probe.className = 'spin';
    page.document.body.append(probe);
    const style = page.getComputedStyle(probe);
    return { count: style.animationIterationCount, timing: style.animationTimingFunction };
  });
  expect(animation).toEqual({ count: '5', timing: 'steps(8)' });
});
