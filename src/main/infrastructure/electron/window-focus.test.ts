import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { watchWindowFocus } from './window-focus';

const tick = () => new Promise((resolve) => setImmediate(resolve));

/** O falso tem só o que a função usa; o tipo do Electron tem um `on` por evento. */
const asWindow = (fake: EventEmitter) => fake as unknown as Electron.BrowserWindow;

describe('watchWindowFocus (FEAT-125)', () => {
  it('avisa quando o usuário vai para outro programa e quando volta, uma vez por mudança', async () => {
    const window = new EventEmitter();
    const onChange = vi.fn();
    watchWindowFocus(asWindow(window), () => false, onChange);
    window.emit('blur');
    await tick();
    window.emit('blur');
    await tick();
    window.emit('focus');
    window.emit('focus');
    expect(onChange.mock.calls).toEqual([[true], [false]]);
  });

  it('ir para outra janela do Glove não conta como sair', async () => {
    const window = new EventEmitter();
    const onChange = vi.fn();
    watchWindowFocus(asWindow(window), () => true, onChange);
    window.emit('blur');
    await tick();
    window.emit('focus');
    expect(onChange).not.toHaveBeenCalled();
  });
});
