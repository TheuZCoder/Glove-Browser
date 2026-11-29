import { describe, expect, it } from 'vitest';
import { isCrossSiteReport } from './cross-site-reports';

describe('isCrossSiteReport (FEAT-104)', () => {
  const page = 'https://news.example.com/artigo';

  it('CA-02: beacon e relatório para outro site são avisos a barrar', () => {
    expect(isCrossSiteReport('ping', 'https://metrics.tracker.net/b', page)).toBe(true);
    expect(isCrossSiteReport('cspReport', 'https://report.other.org/csp', page)).toBe(true);
  });

  it('CA-03: o aviso para o próprio site, mesmo em outro subdomínio, passa', () => {
    expect(isCrossSiteReport('ping', 'https://stats.example.com/b', page)).toBe(false);
    expect(isCrossSiteReport('cspReport', 'https://example.com/csp', page)).toBe(false);
  });

  it('outros tipos de pedido não são avisos', () => {
    expect(isCrossSiteReport('xhr', 'https://metrics.tracker.net/b', page)).toBe(false);
    expect(isCrossSiteReport('script', 'https://cdn.other.org/a.js', page)).toBe(false);
  });

  it('sem página conhecida ou fora da web, passa', () => {
    expect(isCrossSiteReport('ping', 'https://metrics.tracker.net/b', null)).toBe(false);
    expect(isCrossSiteReport('ping', 'https://metrics.tracker.net/b', 'glove://nova-guia')).toBe(
      false,
    );
  });
});
