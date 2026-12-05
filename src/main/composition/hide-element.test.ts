import type { BrowserWindow, WebContents } from 'electron';
import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ dialog: {} }));

const { hideElement } = await import('./hide-element');

/** A janela só passa adiante para a pergunta, que o teste troca. */
const WINDOW = { isDestroyed: () => false } as unknown as BrowserWindow;

function setup({ confirmed = true, rules = 'b.com##y', rejects = false } = {}) {
  const page = {
    isDestroyed: () => false,
    getURL: () => 'https://www.exemplo.com/noticia',
    insertCSS: vi.fn(() => Promise.resolve('')),
  };
  const customFilters = {
    get: () => ({ rules, ruleCount: 1, lists: [] }),
    setRules: vi.fn((text: string) =>
      rejects
        ? Promise.reject(new Error('regra'))
        : Promise.resolve({ rules: text, ruleCount: 2, lists: [] }),
    ),
  };
  const logger = { warn: vi.fn() };
  const confirm = vi.fn(() => Promise.resolve(confirmed));
  const run = () =>
    hideElement(
      WINDOW,
      page as unknown as WebContents,
      { x: 5, y: 6 },
      {
        customFilters,
        logger,
        confirm,
        elementPathAt: () =>
          Promise.resolve([
            { tag: 'div', id: '', classes: ['anuncio'], nthOfType: 1 },
            { tag: 'aside', id: 'lateral', classes: [], nthOfType: 1 },
          ]),
      },
    );
  return { page, customFilters, logger, confirm, run };
}

describe('hideElement (FEAT-094)', () => {
  it('confirma, grava a regra do host e esconde na hora', async () => {
    const { run, confirm, customFilters, page } = setup();
    await expect(run()).resolves.toBe(true);
    expect(confirm).toHaveBeenCalledWith(WINDOW, 'www.exemplo.com###lateral > div.anuncio');
    expect(customFilters.setRules).toHaveBeenCalledWith(
      'b.com##y\nwww.exemplo.com###lateral > div.anuncio',
    );
    expect(page.insertCSS).toHaveBeenCalledWith(
      '#lateral > div.anuncio { display: none !important; }',
    );
  });

  it('cancelado, não grava nada', async () => {
    const { run, customFilters, page } = setup({ confirmed: false });
    await expect(run()).resolves.toBe(false);
    expect(customFilters.setRules).not.toHaveBeenCalled();
    expect(page.insertCSS).not.toHaveBeenCalled();
  });

  it('regra recusada pelo motor fica só no log, sem endereço', async () => {
    const { run, logger, page } = setup({ rejects: true });
    await expect(run()).resolves.toBe(false);
    expect(logger.warn).toHaveBeenCalledOnce();
    expect(logger.warn.mock.calls[0]?.[0]).not.toContain('exemplo');
    expect(page.insertCSS).not.toHaveBeenCalled();
  });
});
