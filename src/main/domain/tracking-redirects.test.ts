import { describe, expect, it } from 'vitest';
import { skipTrackingRedirect, withoutTracking } from './tracking-redirects';

const TARGET = 'https://example.com/artigo?id=7';
const q = encodeURIComponent(TARGET);

describe('skipTrackingRedirect (FEAT-092)', () => {
  it.each([
    `https://www.google.com/url?q=${q}&sa=D&usg=x`,
    `https://www.google.com.br/url?sa=t&url=${q}`,
    `https://google.co.uk/url?q=${q}`,
    `https://l.facebook.com/l.php?u=${q}&h=AT0`,
    `https://lm.facebook.com/l.php?u=${q}`,
    `https://l.messenger.com/l.php?u=${q}`,
    `https://l.instagram.com/?u=${q}&e=AT1`,
    `https://out.reddit.com/t3_abc?url=${q}&token=x`,
    `https://www.youtube.com/redirect?event=video&q=${q}`,
    `https://steamcommunity.com/linkfilter/?url=${q}`,
    `https://steamcommunity.com/linkfilter/?u=${q}`,
  ])('pula %s', (url) => {
    expect(skipTrackingRedirect(url)).toBe(TARGET);
  });

  it('pula saltos seguidos', () => {
    const inner = `https://l.facebook.com/l.php?u=${q}`;
    expect(skipTrackingRedirect(`https://www.google.com/url?q=${encodeURIComponent(inner)}`)).toBe(
      TARGET,
    );
  });

  it.each([
    // Destino que não é da web fica onde está.
    `https://www.google.com/url?q=${encodeURIComponent('javascript:alert(1)')}`,
    `https://l.facebook.com/l.php?u=${encodeURIComponent('file:///etc/passwd')}`,
    `https://www.google.com/url?q=relativo`,
    // Outro caminho ou outro site com o mesmo parâmetro.
    `https://www.google.com/search?q=${q}`,
    `https://www.youtube.com/watch?v=x&q=${q}`,
    `https://evil.com/url?q=${q}`,
    `https://google.evil.com/url?q=${q}`,
    'https://www.google.com/url',
    'não é endereço',
  ])('não mexe em %s', (url) => {
    expect(skipTrackingRedirect(url)).toBeNull();
  });
});

describe('withoutTracking', () => {
  it('pula o salto e tira os parâmetros de rastreio do destino', () => {
    const tracked = encodeURIComponent('https://example.com/a?utm_source=x&id=7');
    expect(withoutTracking(`https://www.google.com/url?q=${tracked}`)).toBe(
      'https://example.com/a?id=7',
    );
  });

  it('só tira parâmetros quando não há salto, e `null` sem nada a mudar', () => {
    expect(withoutTracking('https://example.com/?fbclid=1')).toBe('https://example.com/');
    expect(withoutTracking(TARGET)).toBeNull();
  });
});
