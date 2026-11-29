import { EventEmitter } from 'node:events';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const power = new EventEmitter();
vi.mock('electron', () => ({ powerMonitor: power }));

const { watchWindowVisibility } = await import('./window-visibility');

class FakeWindow extends EventEmitter {
  minimized = false;
  visible = true;
  isMinimized = () => this.minimized;
  isVisible = () => this.visible;
}

/** O falso tem só o que a função usa; o tipo do Electron tem um `on` por evento. */
const asWindow = (fake: FakeWindow) => fake as unknown as Electron.BrowserWindow;

describe('watchWindowVisibility (FEAT-103)', () => {
  beforeEach(() => {
    power.removeAllListeners();
  });

  it('avisa ao minimizar e ao restaurar, uma vez por mudança', () => {
    const window = new FakeWindow();
    const onChange = vi.fn();
    watchWindowVisibility(asWindow(window), onChange);
    window.minimized = true;
    window.emit('minimize');
    window.emit('hide');
    window.minimized = false;
    window.emit('restore');
    expect(onChange.mock.calls).toEqual([[true], [false]]);
  });

  it('a tela bloqueada esconde; desbloquear com a janela minimizada continua escondido', () => {
    const window = new FakeWindow();
    const onChange = vi.fn();
    watchWindowVisibility(asWindow(window), onChange);
    power.emit('lock-screen');
    window.minimized = true;
    window.emit('minimize');
    power.emit('unlock-screen');
    expect(onChange.mock.calls).toEqual([[true]]);
  });

  it('para de ouvir o sistema quando a janela fecha', () => {
    const window = new FakeWindow();
    watchWindowVisibility(asWindow(window), vi.fn());
    window.emit('closed');
    expect(power.listenerCount('lock-screen')).toBe(0);
    expect(power.listenerCount('unlock-screen')).toBe(0);
  });
});
