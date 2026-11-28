import { describe, expect, it } from 'vitest';
import { decodePunycode } from './punycode';

describe('decodePunycode', () => {
  it.each([
    // Exemplos da RFC 3492, seção 7.1.
    ['egbpdaj6bu4bxfgehfvwxn', 'ليهمابتكلموشعربي؟'],
    ['ihqwcrb4cv8a8dqg056pqjye', '他们为什么不说中文'],
    ['3B-ww4c5e180e575a65lsy2b', '3年B組金八先生'],
    // Domínios reais.
    ['80ak6aa92e', 'аррӏе'],
    ['pple-43d', 'аpple'],
    ['mnchen-3ya', 'münchen'],
    ['e1afmkfd', 'пример'],
    ['n3h', '☃'],
  ])('decodifica %s', (input, expected) => {
    expect(decodePunycode(input)).toBe(expected);
  });

  it('texto só com a parte básica fica igual', () => {
    expect(decodePunycode('abc-')).toBe('abc');
  });

  it.each(['a-!', 'zzzzzzzzzzzzzzzzzzzzzzz', 'ü-a', '99999999999'])(
    'recusa Punycode inválido: %s',
    (input) => {
      expect(decodePunycode(input)).toBeNull();
    },
  );
});
