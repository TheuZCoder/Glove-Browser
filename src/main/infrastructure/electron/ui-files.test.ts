import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { UI_URL, uiFilePath, uiStartUrl } from './ui-files';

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

describe('uiStartUrl (BUG-004)', () => {
  const DEV = 'http://127.0.0.1:5173';

  it('no app empacotado, sempre a interface embutida, mesmo com a variável definida', () => {
    expect(uiStartUrl({ devServerUrl: 'https://atacante.example/', packaged: true })).toBe(UI_URL);
    expect(uiStartUrl({ devServerUrl: DEV, packaged: true })).toBe(UI_URL);
  });

  it('sem a variável, a interface embutida', () => {
    expect(uiStartUrl({ devServerUrl: undefined, packaged: false })).toBe(UI_URL);
    expect(uiStartUrl({ devServerUrl: '', packaged: false })).toBe(UI_URL);
  });

  it('no desenvolvimento, só o servidor local do Vite', () => {
    expect(uiStartUrl({ devServerUrl: DEV, packaged: false })).toBe(DEV);
    expect(uiStartUrl({ devServerUrl: 'http://localhost:5173/', packaged: false })).toBe(
      'http://localhost:5173/',
    );
  });

  it.each([
    'https://atacante.example/',
    'http://192.168.0.10:5173',
    'http://127.0.0.1.atacante.example:5173',
    'file:///tmp/ui.html',
    'javascript:alert(1)',
    'não é endereço',
  ])('no desenvolvimento, recusa %s e usa a interface embutida', (devServerUrl) => {
    expect(uiStartUrl({ devServerUrl, packaged: false })).toBe(UI_URL);
  });
});
