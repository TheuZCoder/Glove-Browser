import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import { expect, gloveLaunchOptions, test } from './glove-app';

// FEAT-058: links vindos de outro aplicativo (e-mail, chat) abrem em quarentena.
test.use({ pages: { '/promo': '<title>Promoção</title><p>Oferta</p>' } });

/** A UI de uma janela que tem (ou não) o selo de privada, com a aba de título `title`. */
async function uiWithTab(app: ElectronApplication, title: string, isPrivate: boolean) {
  let found: Page | undefined;
  await expect
    .poll(async () => {
      for (const candidate of app.windows()) {
        if (!candidate.url().startsWith('glove://ui/')) continue;
        const privateBadge = (await candidate.getByTestId('private-badge').count()) > 0;
        const tab = await candidate.getByRole('tab', { name: title }).count();
        if (privateBadge === isPrivate && tab > 0) found = candidate;
      }
      return found !== undefined;
    })
    .toBe(true);
  if (!found) throw new Error(`A aba ${title} não apareceu.`);
  return found;
}

/**
 * Abre o Glove de novo, como o sistema faz ao clicar num link em outro aplicativo. Devolve como
 * a segunda instância saiu; se não foi pelo código 0, o fim da saída de erro explica o porquê.
 */
async function openFromAnotherApp(userDataDir: string, url: string): Promise<string> {
  const options = gloveLaunchOptions(userDataDir);
  const child = spawn(options.executablePath ?? '', [...(options.args ?? []), url], {
    cwd: options.cwd,
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let errors = '';
  child.stderr.on('data', (chunk: Buffer) => {
    errors = (errors + chunk.toString()).slice(-2000);
  });
  return new Promise((done) => {
    child.on('exit', (code, signal) => {
      done(code === 0 ? 'code 0' : `code ${String(code)}, signal ${String(signal)}: ${errors}`);
    });
  });
}

test('CA-01, CA-02: aberto por um link, só a janela privada dele; um clique leva à janela normal', async ({
  server,
}) => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'glove-e2e-'));
  const options = gloveLaunchOptions(userDataDir);
  const url = server.url('/promo', 'loja.test');
  const app = await electron.launch({ ...options, args: [...(options.args ?? []), url] });
  try {
    const quarantine = await uiWithTab(app, 'Promoção', true);
    const uis = app.windows().filter((window) => window.url().startsWith('glove://ui/'));
    expect(uis).toHaveLength(1);

    await quarantine.getByRole('button', { name: /abriu em quarentena/ }).click();
    const normal = await uiWithTab(app, 'Promoção', false);
    await expect(normal.getByRole('button', { name: /abriu em quarentena/ })).toHaveCount(0);
  } finally {
    await app.close();
    rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('CA-03, CA-04: com o Glove aberto, o link chega nele; sem quarentena, na janela normal', async ({
  glove: { app, ui, userDataDir },
  server,
}) => {
  const url = server.url('/promo', 'loja.test');
  // A segunda instância passa o link para esta e sai.
  expect(await openFromAnotherApp(userDataDir, url)).toBe('code 0');
  await uiWithTab(app, 'Promoção', true);

  await ui.getByRole('button', { name: 'Configurações' }).click();
  await ui.getByRole('switch', { name: /Abrir links de outros aplicativos em quarentena/ }).click();
  expect(await openFromAnotherApp(userDataDir, url)).toBe('code 0');
  await uiWithTab(app, 'Promoção', false);
});

test('FEAT-068: depois do `--` do registro do Windows, nada do link vira opção do Chromium', async ({
  server,
}) => {
  const userDataDir = mkdtempSync(join(tmpdir(), 'glove-e2e-'));
  const options = gloveLaunchOptions(userDataDir);
  const url = server.url('/promo', 'loja.test');
  // Como `"glove.exe" -- "%1"` com um link que traz aspas e uma opção perigosa no fim.
  const args = [...(options.args ?? []), '--', url, '--disable-web-security'];
  const app = await electron.launch({ ...options, args });
  try {
    await uiWithTab(app, 'Promoção', true);
    const injected = await app.evaluate(({ app: electronApp }) =>
      electronApp.commandLine.hasSwitch('disable-web-security'),
    );
    expect(injected).toBe(false);
  } finally {
    await app.close();
    rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
