import { describe, expect, it } from 'vitest';
import { MAX_ADDRESS_LENGTH } from '../../contracts/limits';
import { historyTitle, historyUrl, MAX_HISTORY_TITLE_LENGTH } from './history';

describe('historyUrl', () => {
  it('aceita páginas HTTP e HTTPS', () => {
    expect(historyUrl('https://exemplo.com/a?b=1#c')).toBe('https://exemplo.com/a?b=1#c');
    expect(historyUrl('http://exemplo.com')).toBe('http://exemplo.com/');
  });

  it('recusa outros esquemas e textos que não são endereço', () => {
    expect(historyUrl('file:///etc/passwd')).toBeNull();
    expect(historyUrl('about:blank')).toBeNull();
    expect(historyUrl('data:text/html,oi')).toBeNull();
    expect(historyUrl('não é endereço')).toBeNull();
  });

  it('nunca grava usuário e senha do endereço', () => {
    expect(historyUrl('https://eu:segredo@exemplo.com/x')).toBe('https://exemplo.com/x');
  });

  it('recusa endereços longos demais', () => {
    expect(historyUrl(`https://exemplo.com/${'a'.repeat(MAX_ADDRESS_LENGTH)}`)).toBeNull();
  });
});

describe('historyTitle', () => {
  it('tira espaços das pontas e corta títulos longos', () => {
    expect(historyTitle('  Gatos  ')).toBe('Gatos');
    expect(historyTitle('a'.repeat(MAX_HISTORY_TITLE_LENGTH + 10))).toHaveLength(
      MAX_HISTORY_TITLE_LENGTH,
    );
  });
});
