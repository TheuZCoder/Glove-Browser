import { describe, expect, it } from 'vitest';
import { tabTitle } from './tab-title';

describe('tabTitle', () => {
  it('usa o título da página quando existe', () => {
    expect(tabTitle({ title: 'Exemplo', isNewTab: false })).toBe('Exemplo');
  });

  it('mostra "Nova guia" ou "Página sem título" quando não há título', () => {
    expect(tabTitle({ title: '', isNewTab: true })).toBe('Nova guia');
    expect(tabTitle({ title: '', isNewTab: false })).toBe('Página sem título');
  });
});
