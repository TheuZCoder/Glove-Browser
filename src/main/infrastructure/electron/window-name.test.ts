import { describe, expect, it, vi } from 'vitest';

const { listeners } = vi.hoisted(() => ({
  listeners: new Map<string, (event: unknown) => void>(),
}));

vi.mock('electron', () => ({
  ipcMain: {
    on: (channel: string, listener: (event: unknown) => void) => listeners.set(channel, listener),
  },
}));

const { WINDOW_NAME_CHANNELS } = await import('../../../contracts/window-name');
const { WindowNameSites } = await import('../../domain/window-name');
const { listenWindowName } = await import('./window-name');

type FakeContents = {
  id: number;
  mainFrame: object;
  once: ReturnType<typeof vi.fn>;
};

function fakeContents(id: number): FakeContents {
  return { id, mainFrame: {}, once: vi.fn() };
}

function ask(contents: FakeContents, frame: object | null): boolean {
  const event: { sender: FakeContents; senderFrame: object | null; returnValue?: boolean } = {
    sender: contents,
    senderFrame: frame,
  };
  listeners.get(WINDOW_NAME_CHANNELS.start)?.(event);
  return event.returnValue ?? false;
}

function start() {
  const sites = new WindowNameSites();
  listenWindowName(sites);
  return sites;
}

describe('listenWindowName (FEAT-114)', () => {
  it('apaga o nome só quando o quadro principal troca de site', () => {
    start();
    const contents = fakeContents(1);
    const at = (url: string) => Object.assign(contents.mainFrame, { url });
    expect(ask(contents, at('https://a.example/1'))).toBe(false);
    expect(ask(contents, at('https://a.example/2'))).toBe(false);
    expect(ask(contents, at('https://b.example/'))).toBe(true);
    expect(contents.once).toHaveBeenCalledTimes(1);
  });

  it('esquece a aba quando ela é destruída', () => {
    const sites = start();
    const forget = vi.spyOn(sites, 'forget');
    const contents = fakeContents(2);
    ask(contents, Object.assign(contents.mainFrame, { url: 'https://a.example/' }));
    const [event, onDestroyed] = contents.once.mock.calls[0] as [string, () => void];
    expect(event).toBe('destroyed');
    onDestroyed();
    expect(forget).toHaveBeenCalledWith(2);
  });

  it('sempre responde, mesmo para subquadro, quadro ausente ou endereço gigante', () => {
    start();
    const contents = fakeContents(3);
    expect(ask(contents, { url: 'https://b.example/' })).toBe(false);
    expect(ask(contents, null)).toBe(false);
    const blank = fakeContents(4);
    expect(ask(blank, blank.mainFrame)).toBe(false);
    const huge = `https://a.example/${'x'.repeat(2 * 1024 * 1024)}`;
    expect(ask(contents, Object.assign(contents.mainFrame, { url: huge }))).toBe(false);
  });
});
