import { describe, expect, it } from 'vitest';
import { GloveFailure } from './glove-failure';
import { isSafeWebUrl, looksLikeAddress, resolveNavigation } from './navigation';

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

  it('navega em domínio internacional digitado sem protocolo (FEAT-100, 4º incremento)', () => {
    expect(resolveNavigation('münchen.de')).toBe('https://xn--mnchen-3ya.de/');
    expect(resolveNavigation('пример.рф/путь?q=1')).toBe(
      'https://xn--e1afmkfd.xn--p1ai/%D0%BF%D1%83%D1%82%D1%8C?q=1',
    );
    expect(resolveNavigation('中国.cn')).toBe('https://xn--fiqs8s.cn/');
    expect(resolveNavigation('café.com.br:8443')).toBe('https://xn--caf-dma.com.br:8443/');
    expect(resolveNavigation('example.xn--p1ai')).toBe('https://example.xn--p1ai/');
    // O disfarce também abre; quem avisa é o cadeado (CA-01).
    expect(resolveNavigation('аррӏе.com')).toBe('https://xn--80ak6aa92e.com/');
  });

  it('pesquisa o que tem ponto mas não é domínio internacional', () => {
    for (const text of ['3.14', 'olá mundo.com', '😀.com', 'münchen', 'a..de']) {
      expect(resolveNavigation(text)).toBe(`https://duckduckgo.com/?q=${encodeURIComponent(text)}`);
    }
  });

  it('aceita localhost com porta usando HTTP', () => {
    expect(resolveNavigation('localhost:3000/health')).toBe('http://localhost:3000/health');
  });

  it('FEAT-154: domínio com porta não é esquema (o completar da barra gera `site.com:8080`)', () => {
    expect(resolveNavigation('www.site.test:8080')).toBe('https://www.site.test:8080/');
    expect(resolveNavigation('münchen.de:8443/a')).toBe('https://xn--mnchen-3ya.de:8443/a');
    expect(() => resolveNavigation('tel:123')).toThrow();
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

describe('looksLikeAddress (FEAT-144)', () => {
  it.each([
    'exemplo.com',
    'https://a.test/x?y=1',
    'localhost:3000',
    'site.com:8080',
    '127.0.0.1',
    'münchen.de',
  ])('%s abre um site', (text) => {
    expect(looksLikeAddress(text)).toBe(true);
  });

  it.each(['gatos pretos', 'w gatos', '3.14', 'javascript:alert(1)', 'file:///etc', '', '   '])(
    '"%s" é busca ou recusado',
    (text) => {
      expect(looksLikeAddress(text)).toBe(false);
    },
  );

  it('concorda com resolveNavigation: endereço não vira busca', () => {
    for (const text of ['exemplo.com', 'gatos pretos', '999.999.999.999']) {
      const searched = resolveNavigation(text, 'https://busca.test/?q=').startsWith(
        'https://busca.test/',
      );
      expect(looksLikeAddress(text)).toBe(!searched);
    }
  });
});
