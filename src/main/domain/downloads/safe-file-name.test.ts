import { describe, expect, it } from 'vitest';
import { FALLBACK_FILE_NAME, safeFileName } from './safe-file-name';

describe('safeFileName (FEAT-067)', () => {
  it('nomes comuns passam como estão', () => {
    expect(safeFileName('relatorio.pdf')).toBe('relatorio.pdf');
    expect(safeFileName('.bashrc')).toBe('.bashrc');
    expect(safeFileName('foto (1).jpg')).toBe('foto (1).jpg');
  });

  it.each([
    ['../../.bashrc', '.bashrc'],
    ['..\\..\\autoexec.bat', 'autoexec.bat'],
    ['/etc/cron.d/x', 'x'],
    ['C:\\Windows\\System32\\x.dll', 'x.dll'],
    ['sub/dir/arquivo.txt', 'arquivo.txt'],
    ['a\u0000b\u001f.txt', 'ab.txt'],
  ])('%s vira só o nome: %s', (suggested, expected) => {
    expect(safeFileName(suggested)).toBe(expected);
  });

  it.each(['', '   ', '.', '..', '../', 'pasta/', '\u0000'])(
    '%j sem nome que sirva vira o nome padrão',
    (suggested) => {
      expect(safeFileName(suggested)).toBe(FALLBACK_FILE_NAME);
    },
  );
});
