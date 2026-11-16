import { describe, expect, it } from 'vitest';
import { toNeutralUserAgent } from './user-agent';

const ELECTRON_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) ' +
  'glove-browser/0.1.0 Chrome/140.0.7339.249 Electron/38.2.0 Safari/537.36';

describe('toNeutralUserAgent', () => {
  it('remove os tokens do app e do Electron e reduz a versão do Chrome', () => {
    expect(toNeutralUserAgent(ELECTRON_UA, ['glove-browser', 'Glove Browser'])).toBe(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) ' +
        'Chrome/140.0.0.0 Safari/537.36',
    );
  });

  it('não altera um User-Agent que já é neutro', () => {
    const chrome =
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) ' +
      'Chrome/140.0.0.0 Safari/537.36';
    expect(toNeutralUserAgent(chrome, ['glove-browser'])).toBe(chrome);
  });

  it('trata nomes de app com caracteres especiais como texto literal', () => {
    expect(toNeutralUserAgent('A (x) app.name/1 Chrome/1.2.3 Safari/1', ['app.name'])).toBe(
      'A (x) Chrome/1.0.0.0 Safari/1',
    );
  });
});
