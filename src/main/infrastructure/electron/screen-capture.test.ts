import { EventEmitter } from 'node:events';
import type { Session } from 'electron';
import { describe, expect, it, vi } from 'vitest';
import type { ScreenShareService } from '../../application/screen-share-service';

/** A aba falsa que `webContents.fromFrame` devolve para o documento principal. */
class FakeContents extends EventEmitter {
  readonly id = 7;
}
const tab = new FakeContents();

vi.mock('electron', () => ({
  desktopCapturer: { getSources: vi.fn() },
  webContents: { fromFrame: () => tab },
}));

const { installScreenCapture } = await import('./screen-capture');

type Handler = (request: object, callback: (streams: object | null) => void) => void;

function setup(tor: boolean, choice: object | null = null) {
  let handler: Handler = () => undefined;
  const session = {
    setDisplayMediaRequestHandler: (next: Handler) => {
      handler = next;
    },
  } as unknown as Session;
  const service = {
    request: vi.fn(() => Promise.resolve(choice)),
    resetTab: vi.fn(),
  };
  installScreenCapture(session, tor, service as unknown as ScreenShareService);
  const ask = async (frame: object | null, audioRequested = false) => {
    const callback = vi.fn();
    handler({ frame, videoRequested: true, audioRequested }, callback);
    await vi.waitFor(() => {
      expect(callback).toHaveBeenCalled();
    });
    return callback.mock.calls[0]?.[0] as unknown;
  };
  return { ask, service };
}

const mainFrame = { parent: null, url: 'https://discord.com/channels/1' };
const iframe = { parent: mainFrame, url: 'https://anuncio.test/' };

describe('installScreenCapture (FEAT-160)', () => {
  it('CA-05: nega na janela Tor sem perguntar', async () => {
    const { ask, service } = setup(true);
    await expect(ask(mainFrame)).resolves.toBeNull();
    expect(service.request).not.toHaveBeenCalled();
  });

  it('CA-06: nega o pedido de um iframe sem perguntar', async () => {
    const { ask, service } = setup(false);
    await expect(ask(iframe)).resolves.toBeNull();
    await expect(ask(null)).resolves.toBeNull();
    expect(service.request).not.toHaveBeenCalled();
  });

  it('pergunta pelo site do documento principal e entrega a escolha', async () => {
    const source = { id: 'window:42:0', name: 'Jogo', kind: 'window', thumbnail: '' };
    const { ask, service } = setup(false, { source, audio: true });
    await expect(ask(mainFrame, true)).resolves.toEqual({
      video: { id: 'window:42:0', name: 'Jogo' },
      audio: 'loopback',
    });
    expect(service.request).toHaveBeenCalledWith({
      contentsId: 7,
      site: 'discord.com',
      audioRequested: true,
    });
  });

  it('trocar de página nega o pedido que esperava', async () => {
    const { ask, service } = setup(false);
    await ask(mainFrame);
    tab.emit('did-start-navigation', { isMainFrame: true, isSameDocument: false });
    expect(service.resetTab).toHaveBeenCalledWith(7);
  });
});
