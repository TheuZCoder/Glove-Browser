import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-016. Um servidor próprio entrega os arquivos: `/relatorio` de uma vez e `/lento` só
// quando o teste solta, para dar tempo de pausar e cancelar.
const CHUNK = Buffer.alloc(64 * 1024, 'x');
const SLOW_CHUNKS = 40;

let files: Server;
let filesUrl: (path: string) => string;
/** Respostas lentas em andamento: o teste pode soltar o resto de uma vez. */
const releases: (() => void)[] = [];

test.beforeAll(async () => {
  files = createServer((request, response) => {
    if (request.url === '/relatorio') {
      response.setHeader('content-type', 'application/pdf');
      response.setHeader('content-disposition', 'attachment; filename="relatorio.pdf"');
      response.end('%PDF-1.4 conteudo de teste');
      return;
    }
    if (request.url === '/lento') {
      response.setHeader('content-type', 'application/octet-stream');
      response.setHeader('content-disposition', 'attachment; filename="grande.bin"');
      response.setHeader('content-length', String(CHUNK.length * SLOW_CHUNKS));
      // Só o primeiro pedaço sai; o resto espera o teste soltar. Com um ritmo fixo, o Windows
      // lento da CI às vezes não mostrava a barra de progresso antes do tempo do teste.
      response.write(CHUNK);
      releases.push(() => {
        for (let sent = 1; sent < SLOW_CHUNKS && !response.destroyed; sent++) response.write(CHUNK);
        response.end();
      });
      return;
    }
    response.statusCode = 404;
    response.end();
  });
  await new Promise<void>((done) => files.listen(0, '127.0.0.1', done));
  const { port } = files.address() as AddressInfo;
  filesUrl = (path) => `http://127.0.0.1:${String(port)}${path}`;
});

test.afterAll(async () => {
  for (const release of releases.splice(0)) release();
  await new Promise((done) => files.close(done));
});

let downloadsDir: string;

test.beforeEach(async ({ glove: { app, ui } }) => {
  downloadsDir = mkdtempSync(join(tmpdir(), 'glove-downloads-'));
  await app.evaluate(({ app: electronApp }, dir) => {
    electronApp.setPath('downloads', dir);
  }, downloadsDir);
  // O "salvar como" é uma janela do sistema; o teste usa a opção de salvar direto na pasta.
  await ui.getByRole('button', { name: 'Configurações' }).click();
  await ui.getByRole('switch', { name: 'Perguntar onde salvar cada arquivo' }).click();
  await expect(
    ui.getByRole('switch', { name: 'Perguntar onde salvar cada arquivo' }),
  ).not.toBeChecked();
  await ui.getByRole('button', { name: 'Fechar configurações' }).click();
});

test.afterEach(() => {
  rmSync(downloadsDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

const panel = (ui: Page) => ui.getByRole('dialog', { name: 'Downloads' });
const row = (ui: Page, name: string) => panel(ui).getByRole('listitem', { name });

async function openPanel(ui: Page): Promise<void> {
  if (await panel(ui).isVisible()) return;
  await ui.getByRole('button', { name: /^Downloads/ }).click();
}

test('CA-01/CA-02: o arquivo vai para a pasta, a lista abre e um nome repetido ganha número', async ({
  glove: { ui },
}) => {
  await expect(ui.getByRole('button', { name: /^Downloads/ })).toHaveCount(0);
  await navigate(ui, filesUrl('/relatorio'));
  await expect(row(ui, 'relatorio.pdf')).toContainText('Concluído');
  await expect.poll(() => readdirSync(downloadsDir)).toEqual(['relatorio.pdf']);
  // A aba não mostra erro: a navegação virou download e ela voltou a ser nova guia.
  await expect(ui.getByRole('alert')).toHaveCount(0);
  await expect(ui.getByRole('tab', { name: /^Nova guia/ })).toBeVisible();

  await ui.keyboard.press('Escape');
  await expect(panel(ui)).toBeHidden();
  await navigate(ui, filesUrl('/relatorio'));
  await expect(row(ui, 'relatorio (1).pdf')).toContainText('Concluído');
  await expect
    .poll(() => readdirSync(downloadsDir).sort())
    .toEqual(['relatorio (1).pdf', 'relatorio.pdf']);
});

test('CA-03: pausar, continuar e cancelar', async ({ glove: { ui } }) => {
  await navigate(ui, filesUrl('/lento'));
  const item = row(ui, 'grande.bin');
  await expect(item.getByRole('progressbar')).toBeVisible();

  await item.getByRole('button', { name: 'Pausar grande.bin' }).click();
  await expect(item).toContainText('Pausado');
  await item.getByRole('button', { name: 'Continuar grande.bin' }).click();
  await expect(item.getByRole('button', { name: 'Pausar grande.bin' })).toBeVisible();
  for (const release of releases.splice(0)) release();
  await expect(item).toContainText('Concluído', { timeout: 15_000 });

  await ui.keyboard.press('Escape');
  await navigate(ui, filesUrl('/lento'));
  const second = row(ui, 'grande (1).bin');
  await second.getByRole('button', { name: 'Cancelar grande (1).bin' }).click();
  await expect(second).toContainText('Cancelado');
  expect(existsSync(join(downloadsDir, 'grande (1).bin'))).toBe(false);
});

/** Troca `shell.showItemInFolder` por um registro: o teste não abre o gerenciador de arquivos. */
async function recordShowInFolder(app: ElectronApplication): Promise<() => Promise<string[]>> {
  await app.evaluate(({ shell }) => {
    const shown: string[] = [];
    (globalThis as unknown as { shownInFolder: string[] }).shownInFolder = shown;
    shell.showItemInFolder = (path: string) => {
      shown.push(path);
    };
  });
  return () =>
    app.evaluate(() => (globalThis as unknown as { shownInFolder: string[] }).shownInFolder);
}

test('CA-04/CA-05: mostra na pasta e limpar a lista não apaga o arquivo', async ({
  glove: { app, ui },
}) => {
  const shown = await recordShowInFolder(app);
  await navigate(ui, filesUrl('/relatorio'));
  const item = row(ui, 'relatorio.pdf');
  await expect(item).toContainText('Concluído');
  await item.getByRole('button', { name: 'Mostrar relatorio.pdf na pasta' }).click();
  await expect.poll(shown).toEqual([join(downloadsDir, 'relatorio.pdf')]);

  await panel(ui).getByRole('button', { name: 'Limpar lista' }).click();
  await expect(ui.getByRole('button', { name: /^Downloads/ })).toHaveCount(0);
  expect(readdirSync(downloadsDir)).toEqual(['relatorio.pdf']);
});

test('CA-06: a janela privada tem a própria lista', async ({ glove: { app, ui } }) => {
  await navigate(ui, filesUrl('/relatorio'));
  await expect(row(ui, 'relatorio.pdf')).toContainText('Concluído');
  await ui.keyboard.press('Escape');

  const privateUi = await openPrivateWindow(app, ui);
  await expect(privateUi.getByRole('button', { name: /^Downloads/ })).toHaveCount(0);
  await navigate(privateUi, filesUrl('/relatorio'));
  // A lista da janela privada abre sozinha com o download novo.
  await expect(row(privateUi, 'relatorio (1).pdf')).toContainText('Concluído');
  // A janela normal não vê o download da privada.
  await openPanel(ui);
  await expect(row(ui, 'relatorio (1).pdf')).toHaveCount(0);
});

test('FEAT-155 CA-01/CA-03: cancelado é baixado de novo pelo teclado, no lugar da linha velha', async ({
  glove: { ui },
}) => {
  await navigate(ui, filesUrl('/lento'));
  const cancelled = row(ui, 'grande.bin');
  await cancelled.getByRole('button', { name: 'Cancelar grande.bin' }).click();
  await expect(cancelled).toContainText('Cancelado');
  // Pelo teclado: o botão recebe o foco e o Enter aperta.
  await cancelled.getByRole('button', { name: 'Baixar grande.bin de novo' }).focus();
  await ui.keyboard.press('Enter');
  const again = row(ui, 'grande.bin');
  await expect(again.getByRole('progressbar')).toBeVisible();
  await expect(panel(ui).getByRole('listitem')).toHaveCount(1);
  // O botão apertado saiu com a linha velha; o foco foi para o download novo (pausar), não
  // caiu no começo da janela.
  await expect(again.getByRole('button', { name: 'Pausar grande.bin' })).toBeFocused();
  for (const release of releases.splice(0)) release();
  await expect(again).toContainText('Concluído', { timeout: 15_000 });
  await expect.poll(() => readdirSync(downloadsDir)).toEqual(['grande.bin']);
});

test('FEAT-155 CA-04: o que concluiu não oferece baixar de novo', async ({ glove: { ui } }) => {
  await navigate(ui, filesUrl('/relatorio'));
  await expect(row(ui, 'relatorio.pdf')).toContainText('Concluído');
  await expect(row(ui, 'relatorio.pdf').getByRole('button', { name: /de novo$/ })).toHaveCount(0);
});
