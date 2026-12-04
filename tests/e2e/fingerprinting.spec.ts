import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Page } from '@playwright/test';
import { expect, navigate, openPrivateWindow, test } from './glove-app';

// FEAT-034 (D-11 = A). O Glove abre em português do Brasil.
test.use({ launchArgs: ['--lang=pt-BR'] });

/**
 * Página que mostra no título o que o site consegue saber do navegador sem pedir permissão:
 * idiomas (JS e cabeçalho), a API de fontes, o User-Agent e os endereços IP do WebRTC.
 */
const PAGE = `<script>
  async function webrtcAddresses() {
    const peer = new RTCPeerConnection();
    const found = new Set();
    peer.createDataChannel('x');
    peer.onicecandidate = ({ candidate }) => {
      const ip = candidate && /(\\d{1,3}(?:\\.\\d{1,3}){3})/.exec(candidate.candidate);
      if (ip) found.add(ip[1]);
    };
    await peer.setLocalDescription(await peer.createOffer());
    await new Promise((done) => {
      peer.onicegatheringstatechange = () => peer.iceGatheringState === 'complete' && done();
      setTimeout(done, 3000);
    });
    peer.close();
    return found.size === 0 ? 'sem-ip' : 'ip:' + [...found].join(',');
  }
  (async () => {
    const fonts = 'queryLocalFonts' in window ? 'com-api' : 'sem-api';
    const ua = /Electron|Glove/i.test(navigator.userAgent) ? 'revela' : 'neutro';
    const ip = await webrtcAddresses();
    document.title = [navigator.languages.join(','), HEADER, fonts, ua, ip].join('|');
  })();
</script>`;

/** O que a página leu, separado: assim a falha mostra o valor de cada item, não só "não achou". */
async function pageReport(ui: Page, url: string) {
  await navigate(ui, url);
  const tab = ui.getByRole('tab', { name: /\|/ });
  await expect(tab).toBeVisible({ timeout: 15_000 });
  const [languages = '', header = '', fonts, ua, ip] = (await tab.innerText()).trim().split('|');
  return { languages: languages.split(','), header, fonts, ua, ip };
}

async function startEchoServer(): Promise<{ server: Server; url: string }> {
  const server = createServer((request, response) => {
    response.setHeader('content-type', 'text/html; charset=utf-8');
    const header = JSON.stringify(request.headers['accept-language'] ?? '');
    response.end(PAGE.replace('HEADER', header));
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return { server, url: `http://127.0.0.1:${String(port)}/` };
}

test('CA-01..CA-05: o que a página vê sem permissão, nas janelas normal e privada', async ({
  glove: { app, ui },
}) => {
  const { server, url } = await startEchoServer();
  try {
    // Sem a API de fontes, UA neutro e nenhum IP pelo WebRTC. Idiomas: o cabeçalho leva só o
    // principal, e o JS começa por ele. O resto da lista do JS vem dos idiomas do sistema
    // (`LANG=C.UTF-8` da CI vira "c"): BUG-007, o Electron não deixa trocar sem script.
    const expected = { header: 'pt-BR', fonts: 'sem-api', ua: 'neutro', ip: 'sem-ip' };
    const normal = await pageReport(ui, url);
    expect(normal).toMatchObject(expected);
    expect(normal.languages[0]).toBe('pt-BR');

    const privateWindow = await pageReport(await openPrivateWindow(app, ui), url);
    expect(privateWindow).toMatchObject(expected);
    expect(privateWindow.languages[0]).toBe('pt-BR');
  } finally {
    await new Promise((done) => server.close(done));
  }
});
