import { describe, expect, it } from 'vitest';
import { MAX_ADDRESS_LENGTH } from '../../contracts/limits';
import { SEARCH_ENGINE_IDS, SEARCH_ENGINES } from '../../contracts/settings';
import { addressLike, fuzz, FUZZ_RUNS } from '../../../tests/support/fuzz';
import { siteOf } from './blocker/site';
import { clearSiteOf } from './clear-data/clear-data';
import { GloveFailure } from './glove-failure';
import { historyUrl } from './history';
import { httpsUpgradeOf } from './https-first';
import { isSafeWebUrl, resolveNavigation } from './navigation';
import { checkProxyServer } from './proxy';
import { normalizeDohTemplate } from './secure-dns';
import { withoutTrackingParams } from './tracking-params';

// Fase 7, item 5: o que o usuário digita ou cola na barra de endereço, e os endereços que as
// páginas mandam, passam por estas funções. Nenhuma pode lançar um erro inesperado nem deixar
// sair um esquema que não seja HTTP(S).

/** Como a busca trata um caractere partido ao meio: "�". */
const wellFormed = (text: string) =>
  text.replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '\ufffd');

const isWeb = (url: string) => /^https?:$/.test(new URL(url).protocol);

/** O texto, ou o endereço que ele vira, como as páginas mandariam. */
function resolvedOrRaw(text: string): string {
  try {
    return resolveNavigation(text);
  } catch {
    return text;
  }
}

describe('barra de endereço (fuzz)', () => {
  it('resolveNavigation só devolve HTTP(S) ou recusa com INVALID_ADDRESS', () => {
    fuzz(FUZZ_RUNS, (random) => {
      const text = addressLike(random);
      const engine = SEARCH_ENGINES[random.pick(SEARCH_ENGINE_IDS)].searchUrl;
      let url: string;
      try {
        url = resolveNavigation(text, engine);
      } catch (error) {
        expect(error, JSON.stringify(text)).toBeInstanceOf(GloveFailure);
        expect((error as GloveFailure).code).toBe('INVALID_ADDRESS');
        return;
      }
      expect(isSafeWebUrl(url), JSON.stringify({ text, url })).toBe(true);
      expect(isWeb(url)).toBe(true);
      // Endereço já resolvido não muda se for digitado de novo.
      if (!url.startsWith(engine)) {
        expect(resolveNavigation(url, engine), JSON.stringify({ text, url })).toBe(url);
        return;
      }
      // Busca: a consulta é o texto digitado, inteiro e sem espaços nas pontas.
      const query = url.slice(engine.length);
      expect(decodeURIComponent(query)).toBe(wellFormed(text.trim()));
    });
  });

  it('recusa vazio e endereço longo demais', () => {
    expect(() => resolveNavigation(' \t\n ')).toThrow(GloveFailure);
    expect(() => resolveNavigation(`https://a.com/${'a'.repeat(MAX_ADDRESS_LENGTH)}`)).toThrow(
      GloveFailure,
    );
  });

  it('funções de endereço não lançam e não inventam esquemas', () => {
    fuzz(FUZZ_RUNS, (random) => {
      const text = random.chance(0.5) ? addressLike(random) : resolvedOrRaw(addressLike(random));
      const context = JSON.stringify(text);

      const cleaned = withoutTrackingParams(text);
      if (cleaned !== null) expect(isWeb(cleaned), context).toBe(true);

      const stored = historyUrl(text);
      if (stored !== null) {
        expect(isWeb(stored), context).toBe(true);
        expect(stored.length).toBeLessThanOrEqual(MAX_ADDRESS_LENGTH);
        // Usuário e senha nunca vão para o histórico.
        expect(new URL(stored).username + new URL(stored).password).toBe('');
      }

      const upgraded = httpsUpgradeOf(text, () => random.chance(0.5));
      if (upgraded !== null) expect(new URL(upgraded).protocol, context).toBe('https:');

      const site = siteOf(text);
      if (site !== null) expect(site, context).toMatch(/^[a-z0-9.:\-[\]_]+$/);

      const typedSite = clearSiteOf(text);
      if (typeof typedSite === 'string') expect(typedSite, context).not.toMatch(/[\s/?#@]/);

      const template = normalizeDohTemplate(text);
      if (template !== null) expect(new URL(template).protocol, context).toBe('https:');

      const proxy = checkProxyServer({
        kind: random.pick(['http', 'socks5'] as const),
        host: text,
        port: random.int(70000) - 100,
      });
      if (proxy.ok) {
        expect(proxy.server.host, context).not.toMatch(/[\s/@]/);
        expect(proxy.server.port).toBeGreaterThanOrEqual(1);
        expect(proxy.server.port).toBeLessThanOrEqual(65535);
      }
    });
  });
});
