import { isAbsolute, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addressLike, fuzz, FUZZ_RUNS } from '../../../../tests/support/fuzz';
import { uiFilePath } from './ui-files';

// Fase 7, item 5: o protocolo `glove://ui/` serve arquivos da pasta da interface. Nenhum
// endereço, por mais torto, pode sair dela.

const RENDERER = resolve('/opt/glove/out/renderer');
const TRAVERSAL = [
  '..',
  '%2e%2e',
  '%2E%2E',
  '.%2e',
  '%2f',
  '%5c',
  '\\',
  '//',
  '/',
  '%00',
  '~',
  '.',
];

describe('arquivos da interface (fuzz)', () => {
  it('uiFilePath nunca aponta para fora da pasta da interface', () => {
    fuzz(FUZZ_RUNS, (random) => {
      const parts = Array.from({ length: 1 + random.int(8) }, () =>
        random.chance(0.6) ? random.pick(TRAVERSAL) : addressLike(random),
      );
      const address = `glove://ui/${parts.join(random.chance(0.5) ? '/' : '')}`;
      const file = uiFilePath(RENDERER, address);
      if (file === null) return;
      const inside = relative(RENDERER, file);
      expect(inside.startsWith('..') || isAbsolute(inside) || inside === '', address).toBe(false);
      expect(file.includes('\0'), address).toBe(false);
    });
  });
});
