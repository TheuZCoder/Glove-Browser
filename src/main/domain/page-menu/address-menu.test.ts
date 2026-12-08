import { describe, expect, it } from 'vitest';
import { MAX_ADDRESS_LENGTH } from '../../../contracts/limits';
import { addressMenuEntries, pastedAddress } from './address-menu';

const FULL = { hasSelection: true, hasText: true };
const EMPTY = { hasSelection: false, hasText: false };

function labels(field = FULL, pasted = 'exemplo.com'): (string | null)[] {
  return addressMenuEntries(field, pasted).map((entry) => entry?.label ?? null);
}

describe('addressMenuEntries (FEAT-144)', () => {
  it('oferece editar, "Colar e ir" e selecionar tudo (CA-01)', () => {
    expect(labels()).toEqual([
      'Recortar',
      'Copiar',
      'Colar',
      'Colar e ir para exemplo.com',
      null,
      'Selecionar tudo',
    ]);
  });

  it('texto que não é endereço vira "Colar e pesquisar" (CA-03)', () => {
    expect(labels(FULL, 'gatos pretos')[3]).toBe('Colar e pesquisar "gatos pretos"');
    expect(labels(FULL, 'javascript:alert(1)')[3]).toBe('Colar e pesquisar "javascript:alert(1)"');
  });

  it('o rótulo mostra só o começo de um texto comprido', () => {
    const long = `https://exemplo.com/${'a'.repeat(80)}`;
    expect(labels(FULL, long)[3]).toBe('Colar e ir para https://exemplo.com/aaaa…');
  });

  it('sem nada copiado, colar e "Colar e ir" ficam desligados (CA-04)', () => {
    const entries = addressMenuEntries(FULL, '');
    expect(entries[2]).toMatchObject({ command: 'paste', enabled: false });
    expect(entries[3]).toMatchObject({
      command: 'paste-and-go',
      label: 'Colar e ir',
      enabled: false,
    });
  });

  it('recortar e copiar pedem seleção; selecionar tudo pede texto (CA-04)', () => {
    const entries = addressMenuEntries(EMPTY, 'x');
    expect(entries.map((entry) => entry?.enabled ?? null)).toEqual([
      false,
      false,
      true,
      true,
      null,
      false,
    ]);
  });
});

describe('pastedAddress (FEAT-144)', () => {
  it('junta um endereço quebrado em linhas (CA-05)', () => {
    expect(pastedAddress('  https://exemplo.com/um/\n  caminho-longo\r\n')).toBe(
      'https://exemplo.com/um/caminho-longo',
    );
  });

  it('outro texto vira uma linha, com espaços simples', () => {
    expect(pastedAddress('gatos\n  pretos\tfofos ')).toBe('gatos pretos fofos');
  });

  it('nada para colar: vazio, só espaços ou maior do que a barra aceita', () => {
    expect(pastedAddress('')).toBe('');
    expect(pastedAddress(' \n\t ')).toBe('');
    expect(pastedAddress('a'.repeat(MAX_ADDRESS_LENGTH + 1))).toBe('');
  });
});
