import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ ipcMain: { on: vi.fn(), handle: vi.fn() } }));

const { FiltersEngine } = await import('@ghostery/adblocker-electron');
const {
  MAX_COSMETIC_URL_LENGTH,
  featureStyles,
  featuresOf,
  isolateScriptlet,
  pageStart,
  pageUrlOf,
} = await import('./cosmetic-filters');

/** Um scriptlet mínimo no formato do `resources.json` do uBlock Origin usado pelo Ghostery. */
const RESOURCES = JSON.stringify({
  scriptlets: [
    {
      name: 'set-constant.js',
      aliases: ['set.js'],
      body: 'function setConstant(name, value) { window[name] = value; }',
      dependencies: [],
    },
  ],
  redirects: [],
});

function engineWith(filters: string) {
  const engine = FiltersEngine.parse(filters, { loadCosmeticFilters: true });
  engine.updateResources(RESOURCES, 'teste');
  return engine;
}

const FILTERS = [
  'youtube.com##+js(set, ytAdsOff, true)',
  'youtube.com##.ad-banner',
  '##.generic-ad',
  'example.com###sidebar-ad',
].join('\n');

describe('pageStart (BUG-004)', () => {
  it('devolve os scriptlets do site para rodarem antes dos scripts da página', () => {
    const start = pageStart(engineWith(FILTERS), 'https://www.youtube.com/watch?v=x');
    expect(start?.scripts).toHaveLength(1);
    expect(start?.scripts[0]).toContain('ytAdsOff');
    expect(start?.styles).toContain('.ad-banner');
  });

  it('scriptlets com a mesma classe no topo rodam juntos no mesmo escopo global', () => {
    // Como o `json-edit-xhr-request`, que declara `class JSONPath` e quebrou o YouTube.
    const scriptlet = 'class JSONPath {} globalThis.ran = (globalThis.ran ?? 0) + 1;';
    const scripts = [scriptlet, scriptlet, scriptlet].map(isolateScriptlet);
    const page = { ran: 0 };
    // Cada `executeJavaScript` é um script clássico separado no mesmo escopo global.
    const context = vm.createContext(page);
    for (const script of scripts) vm.runInContext(script, context);
    expect(page.ran).toBe(3);
    expect(() => {
      vm.runInContext(isolateScriptlet('throw new Error("x")'), context);
    }).not.toThrow();
  });

  it('não entrega scriptlets de um site a outro', () => {
    const start = pageStart(engineWith(FILTERS), 'https://example.org/');
    expect(start?.scripts).toEqual([]);
  });

  it('respeita a exceção cosmética de uma lista ($elemhide)', () => {
    const engine = engineWith(`${FILTERS}\n@@||youtube.com^$elemhide`);
    const start = pageStart(engine, 'https://www.youtube.com/');
    expect(start?.styles ?? '').not.toContain('.ad-banner');
  });
});

describe('featureStyles', () => {
  it('esconde o que apareceu no DOM e nunca devolve scriptlets', () => {
    const engine = engineWith(FILTERS);
    const styles = featureStyles(engine, 'https://www.youtube.com/', {
      ids: [],
      classes: ['generic-ad'],
      hrefs: [],
    });
    expect(styles).toContain('.generic-ad');
    expect(styles).not.toContain('ytAdsOff');
  });
});

describe('featuresOf', () => {
  it('aceita só listas de texto dentro do limite', () => {
    expect(featuresOf({ ids: ['a'], classes: [], hrefs: [] })).toEqual({
      ids: ['a'],
      classes: [],
      hrefs: [],
    });
    expect(featuresOf({ ids: [1], classes: [], hrefs: [] })).toBeNull();
    expect(featuresOf({ ids: [], classes: [] })).toBeNull();
    expect(featuresOf(null)).toBeNull();
    expect(featuresOf({ ids: Array(5000).fill('x'), classes: [], hrefs: [] })).toBeNull();
  });
});

describe('pageUrlOf (FEAT-070)', () => {
  it('aceita o endereço http(s) da página', () => {
    expect(pageUrlOf('https://www.youtube.com/watch?v=1')).toBe(
      'https://www.youtube.com/watch?v=1',
    );
    expect(pageUrlOf('http://site.test/')).toBe('http://site.test/');
  });

  it.each([
    undefined,
    null,
    42,
    { url: 'https://site.test/' },
    '',
    'file:///etc/passwd',
    'glove://ui/index.html',
    'javascript:alert(1)',
    'não é endereço',
    `https://site.test/${'a'.repeat(MAX_COSMETIC_URL_LENGTH)}`,
  ])('recusa %j', (input) => {
    expect(pageUrlOf(input)).toBeNull();
  });
});
