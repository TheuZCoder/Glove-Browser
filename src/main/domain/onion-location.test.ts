import { describe, expect, it } from 'vitest';
import { onionLocationOf } from './onion-location';

const ONION = 'http://duckduckgogg42xjoc72x3sjasowoarfbgcmvfimaftt6twagswzczad.onion/';

describe('onionLocationOf (FEAT-116)', () => {
  it('aceita o endereço .onion anunciado por uma página HTTPS', () => {
    expect(onionLocationOf(` ${ONION} `, 'https://duckduckgo.com/')).toBe(ONION);
  });

  it('ignora página sem HTTPS ou que já é .onion', () => {
    expect(onionLocationOf(ONION, 'http://duckduckgo.com/')).toBeNull();
    expect(onionLocationOf(ONION, `${ONION}busca`)).toBeNull();
  });

  it('ignora destino que não é .onion, não é http(s) ou não é endereço', () => {
    const page = 'https://site.example/';
    expect(onionLocationOf('https://outro.example/', page)).toBeNull();
    expect(onionLocationOf('javascript:alert(1)//.onion', page)).toBeNull();
    expect(onionLocationOf('ftp://abc.onion/', page)).toBeNull();
    expect(onionLocationOf('não é endereço', page)).toBeNull();
    expect(onionLocationOf(undefined, page)).toBeNull();
    expect(onionLocationOf(`http://${'a'.repeat(3000)}.onion/`, page)).toBeNull();
  });
});
