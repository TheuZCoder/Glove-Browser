import { describe, expect, it } from 'vitest';
import { isSite, siteOf } from './site';

describe('siteOf', () => {
  it.each([
    ['https://news.example.com/a?b=1', 'example.com'],
    ['https://shop.example.com/', 'example.com'],
    ['https://news.example.co.uk/x', 'example.co.uk'],
    ['https://WWW.Example.COM/', 'example.com'],
    ['https://alice.github.io/blog', 'alice.github.io'],
    ['http://localhost:8080/', 'localhost'],
    ['http://127.0.0.1:3000/', '127.0.0.1'],
    ['http://[::1]/', '::1'],
  ])('%s pertence ao site %s', (url, site) => {
    expect(siteOf(url)).toBe(site);
  });

  it.each(['', 'about:blank', 'file:///etc/passwd', 'glove://newtab', 'javascript:alert(1)'])(
    'não há site em %o',
    (url) => {
      expect(siteOf(url)).toBeNull();
    },
  );
});

describe('isSite', () => {
  it.each(['example.com', 'localhost', '127.0.0.1', '::1'])('aceita %s', (value) => {
    expect(isSite(value)).toBe(true);
  });

  it.each(['', 'Example.com', 'https://example.com', 'example.com/a', 'a b', 'x'.repeat(254)])(
    'recusa %o',
    (value) => {
      expect(isSite(value)).toBe(false);
    },
  );
});
