import { describe, expect, it } from 'vitest';
import { GloveFailure } from './glove-failure';
import { isSafeWebUrl, resolveNavigation } from './navigation';

describe('resolveNavigation', () => {
  it('pesquisa texto com caractere partido ao meio em vez de quebrar (BUG-003)', () => {
    expect(resolveNavigation('gato \ud83d')).toBe('https://duckduckgo.com/?q=gato%20%EF%BF%BD');
    expect(resolveNavigation('\ude00x')).toBe('https://duckduckgo.com/?q=%EF%BF%BDx');
    // Um par completo continua intacto.
    expect(resolveNavigation('gato \ud83d\ude00')).toBe(
      'https://duckduckgo.com/?q=gato%20%F0%9F%98%80',
    );
  });

  it('pesquisa o que parece IP mas não é um endereço válido (BUG-003)', () => {
    expect(resolveNavigation('999.999.999.999')).toBe('https://duckduckgo.com/?q=999.999.999.999');
    expect(resolveNavigation('1.2.3.4')).toBe('https://1.2.3.4/');
  });

  it('navega em domínio sem protocolo usando HTTPS', () => {
    expect(resolveNavigation('example.com')).toBe('https://example.com/');
  });

  it('aceita localhost com porta usando HTTP', () => {
    expect(resolveNavigation('localhost:3000/health')).toBe('http://localhost:3000/health');
  });

  it('mantém URLs HTTP e HTTPS explícitas', () => {
    expect(resolveNavigation('  http://example.org/a?b=1 ')).toBe('http://example.org/a?b=1');
  });

  it('pesquisa no buscador escolhido (FEAT-008)', () => {
    expect(resolveNavigation('gatos e cães', 'https://www.mojeek.com/search?q=')).toBe(
      'https://www.mojeek.com/search?q=gatos%20e%20c%C3%A3es',
    );
    expect(resolveNavigation('example.com', 'https://www.mojeek.com/search?q=')).toBe(
      'https://example.com/',
    );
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
