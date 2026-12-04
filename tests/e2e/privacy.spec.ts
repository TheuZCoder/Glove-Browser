import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { _electron as electron, type Page } from '@playwright/test';
import {
  contactsFromNetLog,
  contactsFromNodeLog,
  findViolations,
  NODE_HOOK_LOADED,
  type NetLog,
} from '../privacy/network-contacts';
import { expect, gloveLaunchOptions, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-039 (RF-PRV-01, ADR-0005): o Glove aberto e usado sem visitar a web não pode contatar
// nada fora da lista fechada do ADR-0005. Tudo o que o Chromium faz (todas as sessões, inclusive
// as internas) sai do `--log-net-log`; o que o Node faz no processo principal, de um gancho
// carregado com `-r`.

const NODE_HOOK = resolve(__dirname, '../fixtures/capture-node-network.cjs');

/** Dicas de pré-busca que uma página comum manda; o ADR-0005 proíbe segui-las. */
const HINTS_PAGE = `<title>Dicas</title>
<link rel="dns-prefetch" href="//dns-prefetch.example">
<link rel="preconnect" href="https://preconnect.example">
<a href="https://link.example/">um link</a>`;

test.use({ pages: { '/dicas': HINTS_PAGE } });

test('CA-01/CA-02: sem visitar a web, nada sai fora do ADR-0005', async ({ server }) => {
  test.setTimeout(90_000);
  const workDir = mkdtempSync(join(tmpdir(), 'glove-privacy-'));
  const netLogPath = join(workDir, 'net-log.json');
  const nodeLogPath = join(workDir, 'node-network.log');
  writeFileSync(nodeLogPath, '');
  const options = gloveLaunchOptions(join(workDir, 'perfil'), [
    // Sem o "MAP * ~NOTFOUND" dos outros testes: o nome original de cada host tem de aparecer
    // no log. Só os sites do teste vão para o servidor local.
    '--host-resolver-rules=MAP *.test 127.0.0.1, EXCLUDE 127.0.0.1',
    // Um proxy do sistema esconderia as resoluções de nome.
    '--no-proxy-server',
    `--log-net-log=${netLogPath}`,
    '--net-log-capture-mode=Default',
  ]);
  const app = await electron.launch({
    ...options,
    // `-r` em vez de `NODE_OPTIONS`: o Playwright apaga essa variável ao abrir o Electron.
    args: ['-r', NODE_HOOK, ...(options.args ?? [])],
    env: { ...process.env, GLOVE_NODE_NETWORK_LOG: nodeLogPath },
  });
  try {
    const ui = await app.firstWindow();
    await ui.locator('.tab').first().waitFor();
    await useWithoutVisitingTheWeb(ui, server.url('/dicas', 'dicas.test'));
    // A janela privada tem sessão própria, criada na hora: ela também não pode vazar.
    const privateUi = await openPrivateWindow(app, ui);
    await useWithoutVisitingTheWeb(privateUi, server.url('/dicas', 'privada.test'));
  } finally {
    await app.close();
  }

  const nodeLog = readFileSync(nodeLogPath, 'utf8');
  const contacts = [
    ...contactsFromNetLog(JSON.parse(readFileSync(netLogPath, 'utf8')) as NetLog),
    ...contactsFromNodeLog(nodeLog),
  ];
  rmSync(workDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  // Os dois logs precisam ter funcionado; senão o teste não mediu nada.
  expect(nodeLog).toContain(`"kind":"${NODE_HOOK_LOADED}"`);
  expect(contacts.map(({ host }) => host)).toEqual(
    expect.arrayContaining(['dicas.test', 'privada.test']),
  );
  expect(findViolations(contacts).map(({ host, evidence }) => `${host} (${evidence})`)).toEqual([]);
});

/**
 * O que alguém faz ao abrir o navegador: espera a partida assentar, digita na barra sem
 * confirmar (não pode haver sugestão remota), abre as páginas internas e uma página local com
 * dicas de pré-busca.
 */
async function useWithoutVisitingTheWeb(ui: Page, hintsUrl: string): Promise<void> {
  await ui.waitForTimeout(5_000);
  await ui.getByLabel('Barra de endereço').fill('glove privacidade');
  await ui.waitForTimeout(1_000);
  await ui.getByLabel('Barra de endereço').fill('');
  await ui.keyboard.press('Control+H');
  await ui.keyboard.press('Control+Shift+O');
  await ui.getByRole('button', { name: 'Configurações' }).click();
  await navigate(ui, hintsUrl);
  await expect(ui.getByRole('tab', { name: 'Dicas' })).toBeVisible();
  await ui.waitForTimeout(3_000);
}
