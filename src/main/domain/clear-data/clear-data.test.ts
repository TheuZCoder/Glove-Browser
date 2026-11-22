import { describe, expect, it } from 'vitest';
import { clearSince, clearSiteOf } from './clear-data';

const NOW = Date.UTC(2026, 10, 22, 12);
const HOUR = 60 * 60 * 1000;

describe('clearSince', () => {
  it.each([
    ['hour', NOW - HOUR],
    ['day', NOW - 24 * HOUR],
    ['week', NOW - 7 * 24 * HOUR],
    ['month', NOW - 28 * 24 * HOUR],
    ['all', null],
  ] as const)('%s → %s', (period, since) => {
    expect(clearSince(period, NOW)).toBe(since);
  });
});

describe('clearSiteOf', () => {
  it.each([
    ['exemplo.com', 'exemplo.com'],
    ['  WWW.Exemplo.com ', 'exemplo.com'],
    ['https://noticias.exemplo.co.uk/a?b=1', 'exemplo.co.uk'],
    ['http://localhost:8080/', 'localhost'],
    ['127.0.0.1', '127.0.0.1'],
  ])('%s → %s', (text, site) => {
    expect(clearSiteOf(text)).toBe(site);
  });

  it('vazio vale para todos os sites', () => {
    expect(clearSiteOf(null)).toBeNull();
    expect(clearSiteOf('   ')).toBeNull();
  });

  it.each(['não é site', 'file:///etc/passwd', 'ftp://exemplo.com', 'a b.com'])(
    'recusa %s',
    (text) => {
      expect(clearSiteOf(text)).toBeUndefined();
    },
  );
});
