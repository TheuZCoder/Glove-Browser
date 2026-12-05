import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { expect, launchGlove, test } from './glove-app';

// FEAT-112. Dois perfis fazem o papel de dois computadores; a pasta é uma só. O Xvfb não tem
// cofre de senhas, então a chave fica guardada sem ele só neste teste.
const PLAIN_KEY = ['--glove-test-plain-sync-key'];
const PASSWORD = 'senha-dos-dois-1';

type WithGlove = { glove: GloveAPI };

let root: string;
let shared: string;

test.beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'glove-sync-'));
  shared = mkdtempSync(join(root, 'pasta-'));
});

test.afterEach(() => {
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

async function chooseFolder(app: ElectronApplication, folder: string): Promise<void> {
  await app.evaluate(({ dialog }, chosen) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [chosen] });
  }, folder);
}

const section = (ui: Page) => ui.getByRole('region', { name: 'Pasta de sincronização' });
const askSwitch = (ui: Page) =>
  ui.getByRole('switch', { name: 'Perguntar onde salvar cada arquivo' });

function folders(ui: Page): Promise<string[]> {
  return ui.evaluate(async () => {
    const result = await (window as unknown as WithGlove).glove.bookmarks.list();
    return result.ok ? result.value.map((node) => node.title).sort() : [];
  });
}

function createFolder(ui: Page, title: string): Promise<unknown> {
  return ui.evaluate(
    (name) => (window as unknown as WithGlove).glove.bookmarks.createFolder(null, name),
    title,
  );
}

async function enable(app: ElectronApplication, ui: Page, password: string): Promise<void> {
  await chooseFolder(app, shared);
  await ui.getByRole('button', { name: 'Configurações' }).click();
  await section(ui).getByLabel('Senha do arquivo da pasta').fill(password);
  await section(ui).getByRole('button', { name: 'Escolher pasta…' }).click();
}

test('CA-01..CA-04: o segundo computador recebe favoritos e configurações, e apagar chega ao primeiro', async () => {
  const profileA = join(root, 'a');
  const profileB = join(root, 'b');

  let { app, ui } = await launchGlove(profileA, PLAIN_KEY);
  await createFolder(ui, 'Pasta de A');
  await ui.getByRole('button', { name: 'Configurações' }).click();
  await askSwitch(ui).click();
  await expect(askSwitch(ui)).not.toBeChecked();
  await ui.getByRole('button', { name: 'Fechar configurações' }).click();
  await enable(app, ui, PASSWORD);
  await expect(section(ui).getByTestId('sync-status')).toContainText(`Pasta: ${shared}`);
  await expect(section(ui).getByTestId('sync-status')).toContainText('Última sincronização', {
    timeout: 15_000,
  });
  const file = join(shared, 'glove-sync.glove');
  expect(readFileSync(file).subarray(0, 5).toString('ascii')).toBe('GLOVE');
  expect(readFileSync(file).includes(Buffer.from('Pasta de A'))).toBe(false);
  await app.close();

  ({ app, ui } = await launchGlove(profileB, PLAIN_KEY));
  await createFolder(ui, 'Pasta de B');
  await enable(app, ui, PASSWORD);
  await expect(section(ui).getByTestId('sync-status')).toContainText('Última sincronização', {
    timeout: 15_000,
  });
  expect(await folders(ui)).toEqual(['Pasta de A', 'Pasta de B']);
  await expect(askSwitch(ui)).not.toBeChecked();

  // B apaga a pasta que veio de A e sincroniza.
  await ui.evaluate(async () => {
    const glove = (window as unknown as WithGlove).glove;
    const result = await glove.bookmarks.list();
    const folder = result.ok ? result.value.find((node) => node.title === 'Pasta de A') : undefined;
    if (folder) await glove.bookmarks.remove(folder.id);
  });
  await section(ui).getByRole('button', { name: 'Sincronizar agora' }).click();
  await expect(section(ui).getByRole('button', { name: 'Sincronizar agora' })).toBeEnabled();
  await app.close();

  ({ app, ui } = await launchGlove(profileA, PLAIN_KEY));
  await ui.getByRole('button', { name: 'Configurações' }).click();
  await section(ui).getByRole('button', { name: 'Sincronizar agora' }).click();
  await expect.poll(() => folders(ui), { timeout: 15_000 }).toEqual(['Pasta de B']);
  await section(ui).getByRole('button', { name: 'Parar de sincronizar' }).click();
  await expect(section(ui).getByRole('button', { name: 'Escolher pasta…' })).toBeVisible();
  expect(existsSync(file)).toBe(true);
  await app.close();
});

test('CA-05: senha diferente da do arquivo não liga a pasta', async () => {
  let { app, ui } = await launchGlove(join(root, 'a'), PLAIN_KEY);
  await enable(app, ui, PASSWORD);
  await expect(section(ui).getByTestId('sync-status')).toBeVisible({ timeout: 15_000 });
  await app.close();

  ({ app, ui } = await launchGlove(join(root, 'b'), PLAIN_KEY));
  await enable(app, ui, 'outra-senha-99');
  await expect(section(ui).getByRole('status')).toContainText('A senha não abre', {
    timeout: 15_000,
  });
  await expect(section(ui).getByTestId('sync-status')).toHaveCount(0);
  await app.close();
});
