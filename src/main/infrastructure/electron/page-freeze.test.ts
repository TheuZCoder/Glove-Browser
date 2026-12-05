import { describe, expect, it, vi } from 'vitest';
import type { WebContents } from 'electron';
import { setPageFrozen } from './page-freeze';

function contents({
  attached = false,
  destroyed = false,
  failsAttach = false,
  failsCommand = false,
} = {}) {
  let isAttached = attached;
  const debug = {
    isAttached: () => isAttached,
    attach: vi.fn(() => {
      if (failsAttach) throw new Error('Another debugger is already attached');
      isAttached = true;
    }),
    detach: vi.fn(() => {
      isAttached = false;
    }),
    sendCommand: vi.fn(() =>
      failsCommand ? Promise.reject(new Error('Target closed')) : Promise.resolve({}),
    ),
  };
  return {
    debug,
    page: { debugger: debug, isDestroyed: () => destroyed } as unknown as WebContents,
  };
}

describe('congelar a página pelo ciclo de vida do Chromium (FEAT-095)', () => {
  it('pede o estado e solta o depurador logo depois', async () => {
    const { debug, page } = contents();
    await expect(setPageFrozen(page, true)).resolves.toBe(true);
    expect(debug.sendCommand).toHaveBeenCalledWith('Page.setWebLifecycleState', {
      state: 'frozen',
    });
    expect(debug.isAttached()).toBe(false);

    await setPageFrozen(page, false);
    expect(debug.sendCommand).toHaveBeenLastCalledWith('Page.setWebLifecycleState', {
      state: 'active',
    });
  });

  it('não mexe na página fechada nem com o depurador em uso', async () => {
    const closed = contents({ destroyed: true });
    await expect(setPageFrozen(closed.page, true)).resolves.toBe(false);
    expect(closed.debug.attach).not.toHaveBeenCalled();

    const busy = contents({ attached: true });
    await expect(setPageFrozen(busy.page, true)).resolves.toBe(false);
    expect(busy.debug.detach).not.toHaveBeenCalled();

    const refused = contents({ failsAttach: true });
    await expect(setPageFrozen(refused.page, true)).resolves.toBe(false);
  });

  it('uma falha no pedido não deixa o depurador ligado', async () => {
    const { debug, page } = contents({ failsCommand: true });
    await expect(setPageFrozen(page, true)).resolves.toBe(false);
    expect(debug.isAttached()).toBe(false);
  });
});
