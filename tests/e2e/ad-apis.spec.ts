import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-113. As APIs de anúncio só existem em contexto seguro, então a página vem de
// `127.0.0.1` (o Chromium trata como seguro mesmo sem HTTPS). O título lista as que a página
// enxerga; o FedCM fica de fora de propósito (logins usam).
const PAGE = `<script>
  const apis = {
    topics: 'browsingTopics' in document,
    join: 'joinAdInterestGroup' in navigator,
    auction: 'runAdAuction' in navigator,
    fenced: 'HTMLFencedFrameElement' in window,
  };
  const seen = Object.keys(apis).filter((name) => apis[name]);
  document.title = isSecureContext ? 'apis:' + (seen.join(',') || 'nenhuma') : 'inseguro';
</script>`;

async function startServer(): Promise<{ server: Server; url: string }> {
  const server = createServer((_request, response) => {
    response.setHeader('content-type', 'text/html; charset=utf-8');
    response.end(PAGE);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return { server, url: `http://127.0.0.1:${String(port)}/` };
}

test('CA-01/CA-02: nenhuma API de anúncio nas janelas normal e privada', async ({
  glove: { app, ui },
}) => {
  const { server, url } = await startServer();
  try {
    await navigate(ui, url);
    await expect(ui.getByRole('tab', { name: 'apis:nenhuma' })).toBeVisible({ timeout: 15_000 });

    const privateUi = await openPrivateWindow(app, ui);
    await navigate(privateUi, url);
    await expect(privateUi.getByRole('tab', { name: 'apis:nenhuma' })).toBeVisible({
      timeout: 15_000,
    });
  } finally {
    await new Promise((done) => server.close(done));
  }
});
