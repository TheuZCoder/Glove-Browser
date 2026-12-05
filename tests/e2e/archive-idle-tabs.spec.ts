import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { expect, launchGlove, navigate, test } from './glove-app';

// FEAT-135 (RF-RES-23).
test.use({
  pages: {
    '/um': '<title>Um</title><body>um</body>',
    '/dois': '<title>Dois</title><body>dois</body>',
  },
});

const DAY_MS = 86_400_000;

const settingsPage = (ui: Page) => ui.getByRole('main', { name: 'Configurações' });
const archiveChoice = (ui: Page, name: string) =>
  settingsPage(ui)
    .getByRole('radiogroup', { name: 'Guardar as abas paradas' })
    .getByRole('radio', { name });

function titlesOf(ui: Page): Promise<string[]> {
  return ui.evaluate(async () => {
    const { glove } = globalThis as unknown as { glove: GloveAPI };
    const result = await glove.browser.getState();
    return result.ok ? result.value.tabs.map((tab) => tab.title) : [];
  });
}

function savedTitlesOf(ui: Page): Promise<string[]> {
  return ui.evaluate(async () => {
    const { glove } = globalThis as unknown as { glove: GloveAPI };
    const result = await glove.savedTabs.list();
    return result.ok ? result.value.flatMap((group) => group.tabs.map((tab) => tab.title)) : [];
  });
}

/** Volta o relógio de uma aba na sessão gravada, como se ela estivesse parada há `days` dias. */
function ageTab(userDataDir: string, title: string, days: number): void {
  const file = join(userDataDir, 'session.json');
  const session = JSON.parse(readFileSync(file, 'utf8')) as {
    windows: { tabs: { title: string; usedOn?: number }[] }[];
  };
  const today = Math.floor(Date.now() / DAY_MS);
  for (const tab of session.windows.flatMap((window) => window.tabs)) {
    expect(tab.usedOn).toBe(today);
    if (tab.title === title) tab.usedOn = today - days;
  }
  writeFileSync(file, JSON.stringify(session));
}

test('CA-01, CA-06: ao abrir, a aba parada há 7 dias vai para "Abas guardadas"', async ({
  glove: { app, ui, userDataDir },
  server,
}) => {
  await ui.getByRole('button', { name: 'Configurações' }).click();
  const choice = archiveChoice(ui, 'Paradas há 7 dias');
  // Sem "Reabrir as abas", a escolha não vale e fica desabilitada.
  await expect(choice).toBeDisabled();
  await settingsPage(ui).getByRole('switch', { name: 'Reabrir as abas da última vez' }).click();
  await choice.click();
  await expect(choice).toHaveAttribute('aria-checked', 'true');
  await ui.keyboard.press('Escape');

  await navigate(ui, server.url('/um'));
  await expect(ui.getByRole('tab', { name: /^Um/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, server.url('/dois'));
  await expect(ui.getByRole('tab', { name: /^Dois/ })).toBeVisible();
  await app.close();

  ageTab(userDataDir, 'Um', 10);
  const again = await launchGlove(userDataDir);
  try {
    await expect.poll(() => titlesOf(again.ui)).toEqual(['Dois']);
    await expect.poll(() => savedTitlesOf(again.ui)).toEqual(['Um']);
  } finally {
    await again.app.close();
  }
});

test('CA-03: em "Nunca" (padrão), a aba parada volta para a barra', async ({
  glove: { app, ui, userDataDir },
  server,
}) => {
  await ui.getByRole('button', { name: 'Configurações' }).click();
  await settingsPage(ui).getByRole('switch', { name: 'Reabrir as abas da última vez' }).click();
  await expect(archiveChoice(ui, 'Nunca')).toHaveAttribute('aria-checked', 'true');
  await ui.keyboard.press('Escape');
  await navigate(ui, server.url('/um'));
  await expect(ui.getByRole('tab', { name: /^Um/ })).toBeVisible();
  await ui.getByRole('button', { name: 'Nova guia', exact: true }).click();
  await expect(ui.getByRole('tab', { name: /^Nova guia/, selected: true })).toBeVisible();
  await navigate(ui, server.url('/dois'));
  await expect(ui.getByRole('tab', { name: /^Dois/ })).toBeVisible();
  await app.close();

  ageTab(userDataDir, 'Um', 400);
  const again = await launchGlove(userDataDir);
  try {
    await expect.poll(() => titlesOf(again.ui)).toEqual(['Um', 'Dois']);
    await expect.poll(() => savedTitlesOf(again.ui)).toEqual([]);
  } finally {
    await again.app.close();
  }
});
