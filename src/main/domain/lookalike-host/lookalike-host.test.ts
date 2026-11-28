import { describe, expect, it } from 'vitest';
import { lookalikeHostOf } from './lookalike-host';

describe('lookalikeHostOf', () => {
  it('pega o domínio todo em cirílico que imita um latino (CA-01)', () => {
    expect(lookalikeHostOf('https://xn--80ak6aa92e.com/login')).toEqual({
      shown: 'аррӏе.com',
      looksLike: 'apple.com',
    });
  });

  it('pega uma letra cirílica no meio de um nome latino (CA-02)', () => {
    expect(lookalikeHostOf('https://www.xn--pple-43d.com/')).toEqual({
      shown: 'www.аpple.com',
      looksLike: 'www.apple.com',
    });
  });

  it('pega o grego misturado com o latino', () => {
    // "pαypal" com alfa grego.
    const url = `https://${new URL('https://pαypal.com').hostname}/`;
    expect(lookalikeHostOf(url)).toEqual({ shown: 'pαypal.com', looksLike: 'paypal.com' });
  });

  it('aceita o endereço já em Unicode, como o URL normaliza', () => {
    expect(lookalikeHostOf('https://аррӏе.com/')?.looksLike).toBe('apple.com');
  });

  it.each([
    ['endereço só em ASCII', 'https://apple.com/'],
    ['acento latino', 'https://xn--mnchen-3ya.de/'],
    ['cirílico num domínio de topo cirílico', 'https://xn--e1afmkfd.xn--p1ai/'],
    ['grego com letras que não passam por latinas', 'https://xn--mxahbxey0c.gr/'],
    ['chinês', 'https://xn--fiqs8s.cn/'],
    ['símbolo', 'https://xn--n3h.com/'],
    ['página interna', 'glove://settings'],
    ['endereço inválido', 'xn--'],
  ])('não acusa %s (CA-03)', (_, url) => {
    expect(lookalikeHostOf(url)).toBeNull();
  });

  it('rótulo todo cirílico com uma letra sem gêmea latina não acusa', () => {
    // "сосо" em cirílico com um "ж" no fim: não mistura alfabetos e o "ж" não imita letra latina.
    expect(lookalikeHostOf(`https://${new URL('https://сосож.com').hostname}/`)).toBeNull();
  });

  it('mistura que não dá para traduzir toda para o latino mostra só o domínio', () => {
    const url = `https://${new URL('https://аpplж.com').hostname}/`;
    expect(lookalikeHostOf(url)).toEqual({ shown: 'аpplж.com', looksLike: null });
  });
});
