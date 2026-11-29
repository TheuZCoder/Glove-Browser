import { describe, expect, it } from 'vitest';
import { downloadWarningOf, isProgram, withoutDirectionControls } from './disguised-download';

describe('downloadWarningOf (FEAT-105)', () => {
  const https = 'https://example.com/arquivo';

  it('CA-01: programa com extensão de documento antes avisa', () => {
    expect(downloadWarningOf('fatura.pdf.exe', https)).toBe('double-extension');
    expect(downloadWarningOf('FOTO.JPG.scr', https)).toBe('double-extension');
    expect(downloadWarningOf('contrato.docx .bat', https)).toBe('double-extension');
  });

  it('CA-02: caractere que inverte a direção do texto avisa, qualquer que seja a extensão', () => {
    expect(downloadWarningOf('fatura‮fdp.exe', https)).toBe('hidden-direction');
    expect(downloadWarningOf('nota⁧.txt', https)).toBe('hidden-direction');
  });

  it('CA-03: programa vindo por HTTP avisa; por HTTPS, não', () => {
    expect(downloadWarningOf('instalador.exe', 'http://example.com/i.exe')).toBe(
      'insecure-program',
    );
    expect(downloadWarningOf('instalador.exe', https)).toBeNull();
    expect(downloadWarningOf('glove.AppImage', https)).toBeNull();
  });

  it('CA-04: documentos e versões no nome não avisam', () => {
    expect(downloadWarningOf('relatorio.pdf', 'http://example.com/r.pdf')).toBeNull();
    expect(downloadWarningOf('app-1.2.3.exe', https)).toBeNull();
    expect(downloadWarningOf('backup.tar.gz', https)).toBeNull();
    expect(downloadWarningOf('sem-extensao', https)).toBeNull();
  });
});

describe('ajudantes do nome (FEAT-105)', () => {
  it('tira os caracteres de direção, revelando a extensão real', () => {
    expect(withoutDirectionControls('fatura‮fdp.exe')).toBe('faturafdp.exe');
  });

  it('a última extensão decide se é programa', () => {
    expect(isProgram('a.exe')).toBe(true);
    expect(isProgram('a.exe.txt')).toBe(false);
    expect(isProgram('.bashrc')).toBe(false);
  });
});
