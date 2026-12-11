import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { watchAppFocus } from './app-focus';

const tick = () => new Promise((resolve) => setImmediate(resolve));

/** O falso tem só o que a função usa; o tipo do Electron tem um `on` por evento. */
const asApp = (fake: EventEmitter) => fake as unknown as Electron.App;

describe('watchAppFocus (FEAT-150)', () => {
  it('avisa quando nenhuma janela do Glove fica em foco e quando uma volta', async () => {
    const app = new EventEmitter();
    const onChange = vi.fn();
    watchAppFocus(asApp(app), () => false, onChange);
    app.emit('browser-window-blur');
    await tick();
    app.emit('browser-window-blur');
    await tick();
    app.emit('browser-window-focus');
    app.emit('browser-window-focus');
    expect(onChange.mock.calls).toEqual([[true], [false]]);
  });

  it('ir para outra janela do Glove não conta como sair', async () => {
    const app = new EventEmitter();
    const onChange = vi.fn();
    watchAppFocus(asApp(app), () => true, onChange);
    app.emit('browser-window-blur');
    await tick();
    expect(onChange).not.toHaveBeenCalled();
  });
});
