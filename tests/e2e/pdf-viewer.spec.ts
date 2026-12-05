import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { ElectronApplication } from '@playwright/test';
import { expect, navigate, test } from './glove-app';

// FEAT-109 (spike): o leitor de PDF do Chromium abre nas abas do Glove, e os processos dele
// fecham quando a aba sai do PDF.

/** Um PDF mínimo de uma página com o texto "Ola Glove". */
function tinyPdf(): Buffer {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
  ];
  const stream = 'BT /F1 24 Tf 50 80 Td (Ola Glove) Tj ET';
  let body = '%PDF-1.4\n';
  const offsets: number[] = [];
  const add = (text: string) => {
    offsets.push(body.length);
    body += text;
  };
  objects.forEach((object, index) => {
    add(`${String(index + 1)} 0 obj\n${object}\nendobj\n`);
  });
  add(`4 0 obj\n<< /Length ${String(stream.length)} >>\nstream\n${stream}\nendstream\nendobj\n`);
  add('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');
  const xref = body.length;
  body += `xref\n0 6\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  body += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${String(xref)}\n%%EOF\n`;
  return Buffer.from(body, 'latin1');
}

/** Quantos processos de página (renderizadores) o Glove tem agora. */
const renderers = (app: ElectronApplication) =>
  app.evaluate(
    ({ app: electronApp }) =>
      electronApp.getAppMetrics().filter(({ type }) => type === 'Tab').length,
  );

/** Os endereços dos quadros da página da frente. */
const frameUrls = (app: ElectronApplication) =>
  app.evaluate(({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows();
    const page = window?.contentView.children[0] as Electron.WebContentsView | undefined;
    return page?.webContents.mainFrame.framesInSubtree.map(({ url }) => url) ?? [];
  });

test('CA-01/CA-02: o PDF abre na aba, sem download, e o leitor fecha ao sair dele', async ({
  glove: { app, ui },
}) => {
  const pdf = tinyPdf();
  const server = createServer((request, response) => {
    if (request.url === '/doc.pdf') {
      response.setHeader('content-type', 'application/pdf');
      response.end(pdf);
    } else {
      response.setHeader('content-type', 'text/html; charset=utf-8');
      response.end('<title>pagina</title>oi');
    }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  try {
    await navigate(ui, `${base}/pagina`);
    await expect(ui.getByRole('tab', { name: /^pagina/ })).toBeVisible();
    await expect.poll(() => renderers(app)).toBeGreaterThan(0);
    const before = await renderers(app);

    await navigate(ui, `${base}/doc.pdf`);
    await expect(ui.getByRole('tab', { name: /doc\.pdf/ })).toBeVisible();
    await expect
      .poll(() => frameUrls(app))
      .toContainEqual(expect.stringMatching(/^chrome-extension:\/\/[a-p]{32}\/index\.html$/));

    await navigate(ui, `${base}/pagina`);
    await expect(ui.getByRole('tab', { name: /^pagina/ })).toBeVisible();
    await expect.poll(() => renderers(app), { timeout: 15_000 }).toBeLessThanOrEqual(before);
  } finally {
    server.close();
  }
});
