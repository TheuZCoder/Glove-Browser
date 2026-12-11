import { describe, expect, it, vi } from 'vitest';

const { listeners } = vi.hoisted(() => ({
  listeners: new Map<string, (event: unknown) => void>(),
}));

vi.mock('electron', () => ({
  ipcMain: {
    on: (channel: string, listener: (event: unknown) => void) => listeners.set(channel, listener),
  },
}));

const { DEFAULT_VIRTUAL_GAMEPAD, VIRTUAL_GAMEPAD_CHANNELS } =
  await import('../../../contracts/virtual-gamepad');
const { listenVirtualGamepad } = await import('./virtual-gamepad');

const NORMAL = {};
const mainFrame = { url: 'https://www.xbox.com/play' };

function ask(sender: object, frame: object | null): unknown {
  const event: { sender: object; senderFrame: object | null; returnValue?: unknown } = {
    sender,
    senderFrame: frame,
  };
  listeners.get(VIRTUAL_GAMEPAD_CHANNELS.start)?.(event);
  return event.returnValue;
}

describe('listenVirtualGamepad (CA-01, CA-10)', () => {
  // Só a resposta do site ligado leva o script; as outras são `null`.
  const settingsFor = vi.fn((url: string) =>
    url.startsWith('https://www.xbox.com/') ? DEFAULT_VIRTUAL_GAMEPAD : null,
  );
  listenVirtualGamepad({ session: () => NORMAL as never, settingsFor });

  it('responde as configurações ao documento principal da janela normal', () => {
    const script = ask({ mainFrame, session: NORMAL }, mainFrame);
    expect(typeof script).toBe('string');
    expect(script).toContain('"sensitivity":50');
    expect(settingsFor).toHaveBeenCalledWith('https://www.xbox.com/play');
  });

  it('quadro, quadro já fechado ou outra sessão recebem null', () => {
    expect(ask({ mainFrame, session: NORMAL }, { url: mainFrame.url })).toBeNull();
    expect(ask({ mainFrame, session: NORMAL }, null)).toBeNull();
    expect(ask({ mainFrame, session: {} }, mainFrame)).toBeNull();
  });
});
