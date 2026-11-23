import { mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { ElectronApplication, Page } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-035. O tor de verdade precisa da internet; aqui um tor falso (tests/fixtures) fala SOCKS5
// como ele. Os sites têm nome sem ponto, que o DNS de teste não resolve: a página só abre se o
// nome for resolvido pelo "Tor".
const work = mkdtempSync(join(tmpdir(), 'glove-e2e-tor-'));
const control = join(work, 'control');
const hostsLog = join(work, 'hosts');
process.env.FAKE_TOR_CONTROL = control;
process.env.FAKE_TOR_LOG = hostsLog;
process.env.FAKE_TOR_DELAY_MS = '800';

test.use({
  launchArgs: [`--glove-test-tor=${resolve(__dirname, '../fixtures/fake-tor.mjs')}`],
});

test.beforeEach(() => {
  writeFileSync(control, 'ok');
  rmSync(hostsLog, { force: true });
});

test.afterAll(() => {
  rmSync(work, { recursive: true, force: true });
});

async function openTorWindow(app: ElectronApplication, ui: Page): Promise<Page> {
  const known = new Set(app.windows());
  await ui.getByRole('button', { name: 'Nova janela Tor' }).click();
  let opened: Page | undefined;
  await expect
    .poll(async () => {
      for (const candidate of app.windows()) {
        if (known.has(candidate)) continue;
        if ((await candidate.getByTestId('tor-badge').count()) > 0) opened = candidate;
      }
      return opened !== undefined;
    })
    .toBe(true);
  if (!opened) throw new Error('A janela Tor não abriu.');
  return opened;
}

function requestedHosts(): string[] {
  return existsSync(hostsLog) ? readFileSync(hostsLog, 'utf8').split('\n').filter(Boolean) : [];
}

test('CA-02/CA-03/CA-06: conecta, mostra o progresso e abre o site pelo nome, sem IP no WebRTC', async ({
  glove: { app, ui },
}) => {
  const torUi = await openTorWindow(app, ui);
  await expect(torUi).toHaveTitle('Glove Browser (janela Tor)');
  await expect(torUi.getByTestId('tor-badge')).toHaveText('Tor 10%');
  await expect(torUi.getByTestId('proxy-indicator')).toBeVisible();

  // Pedida antes de conectar, a página espera o Tor em vez de sair direto.
  await navigate(torUi, 'http://site-pelo-tor/');
  await expect(torUi.getByTestId('tor-badge')).toHaveAttribute('data-status', 'ready');
  await expect(torUi.getByRole('tab', { name: 'tor:site-pelo-tor|sem-ip' })).toBeVisible({
    timeout: 15_000,
  });
  expect(requestedHosts()).toContain('site-pelo-tor');

  // A janela normal continua sem proxy e sem Tor.
  await expect(ui.getByTestId('tor-badge')).toBeHidden();
  await expect(ui.getByTestId('proxy-indicator')).toBeHidden();
});

test('CA-05: tor que não sobe deixa a página falhar e "Tentar de novo" reinicia', async ({
  glove: { app, ui },
}) => {
  writeFileSync(control, 'fail');
  const torUi = await openTorWindow(app, ui);
  await expect(torUi.getByTestId('tor-badge')).toHaveText('Tor parado');
  await navigate(torUi, 'http://sem-tor/');
  await expect(torUi.getByRole('heading', { name: 'O proxy não respondeu' })).toBeVisible();
  expect(requestedHosts()).toEqual([]);

  writeFileSync(control, 'ok');
  await torUi.getByRole('button', { name: 'Nova guia' }).click();
  await torUi.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(torUi.getByTestId('tor-badge')).toHaveAttribute('data-status', 'ready');
  await navigate(torUi, 'http://depois-de-tentar/');
  await expect(torUi.getByRole('tab', { name: 'tor:depois-de-tentar|sem-ip' })).toBeVisible({
    timeout: 15_000,
  });
});
