import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import type { GloveAPI } from '../../src/contracts/glove-api';
import { expect, test } from './glove-app';

type WithGlove = { glove: GloveAPI };

// FEAT-111. As janelas de salvar e abrir do sistema são trocadas por um caminho fixo.
let dir: string;
let file: string;

test.beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'glove-backup-'));
  file = join(dir, 'meu.glove');
});

test.afterEach(() => {
  rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

async function answerFileDialogs(app: ElectronApplication, path: string): Promise<void> {
  await app.evaluate(({ dialog }, chosen) => {
    dialog.showSaveDialog = () => Promise.resolve({ canceled: false, filePath: chosen });
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [chosen] });
  }, path);
}

const askSwitch = (ui: Page) =>
  ui.getByRole('switch', { name: 'Perguntar onde salvar cada arquivo' });

async function fillPassword(ui: Page, password: string): Promise<void> {
  const section = ui.getByRole('region', { name: 'Backup' });
  await section.getByLabel('Senha', { exact: true }).fill(password);
  await section.getByLabel('Repita a senha (para exportar)').fill(password);
}

test('CA-01..CA-04: exporta cifrado, recusa a senha errada e restaura favoritos e configurações', async ({
  glove: { app, ui },
}) => {
  await answerFileDialogs(app, file);
  await ui.evaluate(() =>
    (window as unknown as WithGlove).glove.bookmarks.createFolder(null, 'Pasta do backup'),
  );
  await ui.getByRole('button', { name: 'Configurações' }).click();
  await askSwitch(ui).click();
  await expect(askSwitch(ui)).not.toBeChecked();

  const section = ui.getByRole('region', { name: 'Backup' });
  await fillPassword(ui, 'senha-de-teste-1');
  await section.getByRole('button', { name: 'Exportar backup…' }).click();
  await expect(section.getByRole('status')).toHaveText('Backup salvo.', { timeout: 15_000 });
  const sealed = readFileSync(file);
  expect(sealed.subarray(0, 5).toString('ascii')).toBe('GLOVE');
  expect(sealed.includes(Buffer.from('Pasta do backup'))).toBe(false);

  // Muda depois do backup: restaurar volta ao que estava nele.
  await askSwitch(ui).click();
  await expect(askSwitch(ui)).toBeChecked();

  await fillPassword(ui, 'senha-errada-123');
  await section.getByRole('button', { name: 'Importar backup…' }).click();
  await expect(section.getByRole('status')).toContainText('A senha não abre este backup', {
    timeout: 15_000,
  });
  await expect(askSwitch(ui)).toBeChecked();

  await fillPassword(ui, 'senha-de-teste-1');
  await section.getByRole('button', { name: 'Importar backup…' }).click();
  await expect(section.getByRole('status')).toContainText('Backup restaurado', {
    timeout: 15_000,
  });
  await expect(askSwitch(ui)).not.toBeChecked();
  const tree = await ui.evaluate(() => (window as unknown as WithGlove).glove.bookmarks.list());
  expect(tree.ok).toBe(true);
  const nodes = tree.ok ? tree.value : [];
  const restored = nodes.find((node) => node.title === 'Do backup');
  expect(restored).toBeDefined();
  expect(
    nodes.some((node) => node.title === 'Pasta do backup' && node.parentId === restored?.id),
  ).toBe(true);
});

test('CA-05: exportar só com as duas senhas iguais e de 8 caracteres ou mais', async ({
  glove: { ui },
}) => {
  await ui.getByRole('button', { name: 'Configurações' }).click();
  const section = ui.getByRole('region', { name: 'Backup' });
  const exportButton = section.getByRole('button', { name: 'Exportar backup…' });
  await section.getByLabel('Senha', { exact: true }).fill('curta');
  await expect(exportButton).toBeDisabled();
  await section.getByLabel('Senha', { exact: true }).fill('comprida-o-bastante');
  await section.getByLabel('Repita a senha (para exportar)').fill('outra-coisa-aqui');
  await expect(exportButton).toBeDisabled();
  await expect(section).toContainText('As duas senhas estão diferentes.');
  await section.getByLabel('Repita a senha (para exportar)').fill('comprida-o-bastante');
  await expect(exportButton).toBeEnabled();
});
