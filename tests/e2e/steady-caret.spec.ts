import { expect, test } from './glove-app';

// FEAT-139: o cursor de texto da interface não pisca; um campo com o foco (a busca da nova guia,
// a barra de endereço) não faz a interface e a GPU redesenharem a cada meio segundo.
test('o cursor de texto dos campos da interface fica parado', async ({ glove: { ui } }) => {
  const caretAnimation = await ui.evaluate(() => {
    // Os testes compilam sem os tipos do DOM; só o necessário aqui.
    type Element = object;
    const page = globalThis as unknown as {
      document: { activeElement: Element | null; querySelector(selector: string): Element | null };
      getComputedStyle(element: Element): { caretAnimation: string };
    };
    const field = page.document.activeElement ?? page.document.querySelector('input');
    return field ? page.getComputedStyle(field).caretAnimation : null;
  });
  expect(caretAnimation).toBe('manual');
});
