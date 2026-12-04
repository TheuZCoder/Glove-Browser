import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, launchGlove, navigate, test } from './glove-app';

// FEAT-040 (RF-PRV-12). O nome do servidor DoH não resolve no teste, então nada sai daqui: o
// log de rede só mostra que o Glove tentou perguntar a ele, e não ao DNS comum.

const settingsPage = (ui: Page) => ui.getByRole('main', { name: 'Configurações' });
const dnsSection = (ui: Page) => settingsPage(ui).getByRole('region', { name: 'DNS seguro' });

async function openSettings(ui: Page): Promise<void> {
  await ui.getByRole('button', { name: 'Configurações' }).click();
  await expect(settingsPage(ui)).toBeVisible();
}

test('CA-02/CA-05: escolher o Quad9 manda os nomes só para ele e fica salvo', async () => {
  const workDir = mkdtempSync(join(tmpdir(), 'glove-doh-'));
  const userDataDir = join(workDir, 'perfil');
  const netLogPath = join(workDir, 'net-log.json');
  const args = [
    // Sem o "MAP * ~NOTFOUND": o nome do site tem de chegar ao resolvedor de verdade.
    '--host-resolver-rules=MAP *.test 127.0.0.1, MAP dns.quad9.net ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--no-proxy-server',
    `--log-net-log=${netLogPath}`,
  ];
  try {
    let { app, ui } = await launchGlove(userDataDir, args);
    await openSettings(ui);
    await dnsSection(ui).getByRole('radio', { name: /Quad9/ }).click();
    await expect(dnsSection(ui).getByRole('status')).toHaveText('DNS seguro salvo.');
    await navigate(ui, 'http://nome-que-nao-existe.example/');
    await ui.waitForTimeout(2_000);
    await app.close();

    const netLog = readFileSync(netLogPath, 'utf8');
    expect(netLog).toContain('https://dns.quad9.net/dns-query');

    ({ app, ui } = await launchGlove(userDataDir));
    await openSettings(ui);
    await expect(dnsSection(ui).getByRole('radio', { name: /Quad9/ })).toBeChecked();
    await app.close();
  } finally {
    rmSync(workDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('CA-01: por padrão, fica o DNS do sistema', async ({ glove: { ui } }) => {
  await openSettings(ui);
  await expect(dnsSection(ui).getByRole('radio', { name: /DNS do sistema/ })).toBeChecked();
});

test('CA-04: servidor próprio sem HTTPS é recusado', async ({ glove: { ui } }) => {
  await openSettings(ui);
  await dnsSection(ui)
    .getByRole('radio', { name: /Outro servidor/ })
    .click();
  await dnsSection(ui).getByLabel('Endereço do servidor').fill('http://dns.exemplo.net/dns-query');
  await dnsSection(ui).getByRole('button', { name: 'Salvar servidor' }).click();
  await expect(dnsSection(ui).getByRole('status')).toContainText('Use um endereço https://');
  await expect(dnsSection(ui).getByRole('radio', { name: /DNS do sistema/ })).not.toBeChecked();
});
