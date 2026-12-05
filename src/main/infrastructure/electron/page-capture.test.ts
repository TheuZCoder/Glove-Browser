import { describe, expect, it, vi } from 'vitest';
import { captureNameOf, capturePage, type CapturePage } from './page-capture';

function fakePage({ attached = false, fullData = 'RlVMTA==' } = {}) {
  let isAttached = attached;
  const devtools = {
    isAttached: vi.fn(() => isAttached),
    attach: vi.fn(() => {
      isAttached = true;
    }),
    detach: vi.fn(() => {
      isAttached = false;
    }),
    sendCommand: vi.fn((method: string) =>
      Promise.resolve(
        method === 'Page.getLayoutMetrics'
          ? { cssContentSize: { width: 800, height: 5000 } }
          : { data: fullData },
      ),
    ),
  };
  const image = { isEmpty: () => false, toPNG: () => Buffer.from('VISIVEL') };
  const page = {
    isDestroyed: () => false,
    getURL: () => 'https://www.exemplo.com/artigo',
    capturePage: vi.fn(() => Promise.resolve(image)),
    downloadURL: vi.fn(),
    debugger: devtools,
  };
  return { page, devtools, asPage: page as unknown as CapturePage };
}

describe('capturePage (FEAT-110)', () => {
  it('área visível: baixa o PNG por data: com o nome do site', async () => {
    const { page, asPage, devtools } = fakePage();
    expect(await capturePage(asPage, 'visible')).toBe(true);
    const url = page.downloadURL.mock.calls[0]?.[0] as string;
    expect(url).toBe(`data:image/png;base64,${Buffer.from('VISIVEL').toString('base64')}`);
    expect(captureNameOf(url)).toMatch(/^Captura exemplo\.com .+\.png$/);
    expect(captureNameOf(url)).toBeNull();
    expect(devtools.attach).not.toHaveBeenCalled();
  });

  it('página inteira: prende o depurador só durante a captura', async () => {
    const { page, asPage, devtools } = fakePage();
    expect(await capturePage(asPage, 'full')).toBe(true);
    expect(devtools.sendCommand).toHaveBeenCalledWith(
      'Page.captureScreenshot',
      expect.objectContaining({
        captureBeyondViewport: true,
        clip: { x: 0, y: 0, width: 800, height: 5000, scale: 1 },
      }),
    );
    expect(devtools.detach).toHaveBeenCalledOnce();
    expect(page.downloadURL).toHaveBeenCalledWith('data:image/png;base64,RlVMTA==');
    expect(page.capturePage).not.toHaveBeenCalled();
  });

  it('com o DevTools aberto, fica a área visível sem mexer no depurador', async () => {
    const { page, asPage, devtools } = fakePage({ attached: true });
    expect(await capturePage(asPage, 'full')).toBe(true);
    expect(devtools.attach).not.toHaveBeenCalled();
    expect(devtools.detach).not.toHaveBeenCalled();
    expect(page.capturePage).toHaveBeenCalledOnce();
  });

  it('se o protocolo falha, solta o depurador e captura a área visível', async () => {
    const { page, asPage, devtools } = fakePage();
    devtools.sendCommand.mockRejectedValueOnce(new Error('falhou'));
    expect(await capturePage(asPage, 'full')).toBe(true);
    expect(devtools.detach).toHaveBeenCalledOnce();
    expect(page.capturePage).toHaveBeenCalledOnce();
  });
});
