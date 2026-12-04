import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, navigate, test } from './glove-app';

// FEAT-119 (RF-ADB-11, ADR-0021). A lista vem de um arquivo do teste, sem rede.
const work = mkdtempSync(join(tmpdir(), 'glove-e2e-danger-'));
const list = join(work, 'lista.txt');
writeFileSync(
  list,
  ['! Title: lista de teste', 'golpe.test', '||arquivos.test/virus.zip^$all'].join('\n'),
);

test.use({
  launchArgs: [`--glove-test-danger-list=${list}`],
  pages: {
    '/': '<title>Inicio</title><body>Pagina de teste</body>',
    '/login': '<title>Banco falso</title><body>Digite a senha</body>',
    '/virus.zip': 'não é um zip',
    '/ok.zip': '<title>Arquivo bom</title><body>ok</body>',
  },
});

test.afterAll(() => {
  rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

test('CA-01/CA-02: o site da lista vira "Site perigoso", e "Sair deste site" volta à página anterior', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/', 'bom.test'));
  await expect(ui.getByRole('tab', { name: 'Inicio' })).toBeVisible();

  await navigate(ui, server.url('/login', 'golpe.test'));
  await expect(ui.getByRole('heading', { name: 'Site perigoso' })).toBeVisible();
  await expect(ui.getByRole('alert')).toContainText('golpe.test');
  await expect(ui.getByRole('button', { name: 'Sair deste site' })).toBeFocused();

  await ui.getByRole('button', { name: 'Sair deste site' }).click();
  await expect(ui.getByRole('heading', { name: 'Site perigoso' })).toBeHidden();
  await expect(ui.getByLabel('Barra de endereço')).toHaveValue(/bom\.test/);
});

test('CA-03: "Abrir mesmo assim" abre o site até fechar o Glove', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/login', 'golpe.test'));
  await ui.getByRole('button', { name: 'Abrir mesmo assim' }).click();
  await expect(ui.getByRole('tab', { name: 'Banco falso' })).toBeVisible();
  // O mesmo site, em outra página, não pergunta de novo.
  await navigate(ui, server.url('/', 'golpe.test'));
  await expect(ui.getByRole('tab', { name: 'Inicio' })).toBeVisible();
});

test('CA-04: só o arquivo da lista é barrado, não o resto do site', async ({
  glove: { ui },
  server,
}) => {
  await navigate(ui, server.url('/ok.zip', 'arquivos.test'));
  await expect(ui.getByRole('tab', { name: 'Arquivo bom' })).toBeVisible();
  await navigate(ui, server.url('/virus.zip', 'arquivos.test'));
  await expect(ui.getByRole('heading', { name: 'Site perigoso' })).toBeVisible();
});
