import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { UI_URL, uiFilePath } from './ui-files';

const ROOT = resolve('/app/out/renderer');

describe('uiFilePath', () => {
  it('serve os arquivos da pasta da interface', () => {
    expect(uiFilePath(ROOT, UI_URL)).toBe(join(ROOT, 'index.html'));
    expect(uiFilePath(ROOT, 'glove://ui/')).toBe(join(ROOT, 'index.html'));
    expect(uiFilePath(ROOT, 'glove://ui/assets/index-abc.js?x=1')).toBe(
      join(ROOT, 'assets', 'index-abc.js'),
    );
  });

  it('o `..` do endereço é resolvido pelo próprio URL e não sai da pasta', () => {
    expect(uiFilePath(ROOT, 'glove://ui/../main/index.js')).toBe(join(ROOT, 'main', 'index.js'));
    expect(uiFilePath(ROOT, 'glove://ui/%2e%2e/main/index.js')).toBe(
      join(ROOT, 'main', 'index.js'),
    );
  });

  it.each([
    'glove://ui/assets/..%2f..%2fmain/index.js',
    'glove://ui/..%5cmain%5cindex.js',
    'glove://ui/a%00b',
    'glove://outro/index.html',
    'file:///app/out/renderer/index.html',
    'https://ui/index.html',
    'não é endereço',
    'glove://ui/%E0%A4%A',
  ])('recusa %s', (address) => {
    expect(uiFilePath(ROOT, address)).toBeNull();
  });
});
