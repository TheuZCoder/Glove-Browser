import { describe, expect, it } from 'vitest';
import { GloveFailure } from './glove-failure';
import { isSafeWebUrl, resolveNavigation } from './navigation';

describe('resolveNavigation', () => {
  it('navega em domínio sem protocolo usando HTTPS', () => {
    expect(resolveNavigation('example.com')).toBe('https://example.com/');
  });

  it('aceita localhost com porta usando HTTP', () => {
    expect(resolveNavigation('localhost:3000/health')).toBe('http://localhost:3000/health');
  });

  it('mantém URLs HTTP e HTTPS explícitas', () => {
    expect(resolveNavigation('  http://example.org/a?b=1 ')).toBe('http://example.org/a?b=1');
  });

  it('transforma texto livre em pesquisa', () => {
    expect(resolveNavigation('como bloquear anuncios')).toBe(
      'https://duckduckgo.com/?q=como%20bloquear%20anuncios',
    );
  });

  it.each(['javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,hi', 'chrome://settings'])(
    'rejeita o protocolo perigoso %s',
    (url) => {
      expect(() => resolveNavigation(url)).toThrow(GloveFailure);
      expect(() => resolveNavigation(url)).toThrow(/HTTP ou HTTPS/);
    },
  );

  it('rejeita endereço vazio ou longo demais com código INVALID_ADDRESS', () => {
    for (const input of ['   ', `${'a'.repeat(4097)}.com`]) {
      try {
        resolveNavigation(input);
        expect.unreachable();
      } catch (error) {
        expect(error).toBeInstanceOf(GloveFailure);
        expect((error as GloveFailure).code).toBe('INVALID_ADDRESS');
      }
    }
  });
});

describe('isSafeWebUrl', () => {
  it('aceita apenas HTTP e HTTPS com host', () => {
    expect(isSafeWebUrl('https://example.org/hello')).toBe(true);
    expect(isSafeWebUrl('mailto:a@b.com')).toBe(false);
    expect(isSafeWebUrl('chrome://settings')).toBe(false);
    expect(isSafeWebUrl('isso não é url')).toBe(false);
  });
});
