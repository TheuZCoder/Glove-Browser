import type { Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// Alto contraste do Windows (FEAT-132, RNF-A11Y-05). No modo `forced-colors`, o sistema apaga os
// fundos da UI: antes, o interruptor sumia inteiro (trilho e bolinha viravam a cor do fundo), a
// opção escolhida ficava igual às outras e a aba atual igual às de trás. O axe não emula esse modo;
// as cores vêm do CSS calculado, que no Chromium já é o forçado.

test.use({ pages: { '/': '<title>Inicio</title><body>ok</body>' } });

/** Liga o alto contraste na UI e espera ele valer, sem transição em curso. */
async function useForcedColors(ui: Page): Promise<void> {
  await ui.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await expect
    .poll(() =>
      ui.evaluate(() => {
        const page = globalThis as unknown as {
          matchMedia(query: string): { matches: boolean };
          document: { getAnimations(): unknown[] };
        };
        return (
          page.matchMedia('(forced-colors: active)').matches &&
          page.document.getAnimations().length === 0
        );
      }),
    )
    .toBe(true);
}

/**
 * O fundo calculado do primeiro elemento de cada seletor. `Canvas` é a cor de fundo do sistema:
 * no alto contraste, um fundo forçado vira `Canvas` ou transparente, e os dois dão no mesmo.
 */
function backgrounds(ui: Page, selectors: readonly string[]): Promise<string[]> {
  return ui.evaluate((list) => {
    type Element = { style: { backgroundColor: string }; remove(): void };
    const dom = globalThis as unknown as {
      document: {
        querySelector(selector: string): Element | null;
        createElement(tag: string): Element;
        body: { append(node: Element): void };
      };
      getComputedStyle(element: Element): { backgroundColor: string };
    };
    return list.map((selector) => {
      if (selector === 'Canvas') {
        const probe = dom.document.createElement('span');
        probe.style.backgroundColor = 'Canvas';
        dom.document.body.append(probe);
        const canvas = dom.getComputedStyle(probe).backgroundColor;
        probe.remove();
        return canvas;
      }
      const element = dom.document.querySelector(selector);
      if (element === null) throw new Error(`nada em ${selector}`);
      return dom.getComputedStyle(element).backgroundColor;
    });
  }, selectors);
}

test('CA-01: o interruptor aparece e ligado se distingue de desligado', async ({
  glove: { ui },
  server,
}) => {
  // Numa página aberta, o painel tem interruptores ligados e desligados (cortar a rede, cofre).
  await navigate(ui, server.url('/'));
  await expect(ui.getByRole('tab', { name: /Inicio/ })).toBeVisible();
  await useForcedColors(ui);
  await ui.locator('.protection-button').click();
  await expect(ui.locator('.switch.on').first()).toBeVisible();
  await expect(ui.locator('.switch:not(.on)').first()).toBeVisible();

  const [onTrack, onKnob, offTrack, offKnob, panel] = await backgrounds(ui, [
    '.switch.on',
    '.switch.on span',
    '.switch:not(.on)',
    '.switch:not(.on) span',
    '.protection-popover',
  ]);
  // A bolinha se destaca do trilho nos dois estados, e o trilho ligado se destaca do painel.
  expect(onKnob).not.toBe(onTrack);
  expect(offKnob).not.toBe(offTrack);
  expect(onTrack).not.toBe(panel);
  expect(onTrack).not.toBe(offTrack);
});

test('CA-02: a opção escolhida e a seção atual das configurações se destacam', async ({
  glove: { ui },
}) => {
  await useForcedColors(ui);
  await ui.getByRole('button', { name: 'Configurações', exact: true }).click();
  await expect(ui.getByRole('radio', { checked: true }).first()).toBeVisible();

  const [checkedMark, currentGroup, currentSection, canvas] = await backgrounds(ui, [
    '.settings-choice.checked .settings-choice-mark',
    ".settings-nav button[aria-current='true']",
    ".settings-nav button[aria-current='location']",
    'Canvas',
  ]);
  expect(checkedMark).not.toBe(canvas);
  expect(currentGroup).not.toBe(canvas);
  expect(currentSection).not.toBe(canvas);
});

test('CA-03: a aba atual se distingue das outras', async ({ glove: { ui }, server }) => {
  await navigate(ui, server.url('/'));
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(ui.getByRole('tab')).toHaveCount(2);
  await useForcedColors(ui);

  const [selected, canvas] = await backgrounds(ui, ['.tab.selected', 'Canvas']);
  expect(selected).not.toBe(canvas);
});

test('CA-04: ao lado de um texto longo, o interruptor não encolhe', async ({ glove: { ui } }) => {
  await ui.getByRole('button', { name: 'Configurações', exact: true }).click();
  // O texto do modo mini automático ocupa a linha toda: antes, o interruptor virava uma bolinha.
  const toggle = ui.getByRole('switch', { name: /Modo mini automático/ });
  await toggle.scrollIntoViewIfNeeded();
  const box = await toggle.boundingBox();
  expect(box?.width).toBe(40);
});
