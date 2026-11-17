import { describe, expect, it } from 'vitest';
import { externalSchemeOf, MAX_EXTERNAL_URL_LENGTH } from './external-protocols';

describe('externalSchemeOf', () => {
  it.each([
    ['mailto:alguem@example.com', 'mailto'],
    ['MAILTO:alguem@example.com', 'mailto'],
    ['tel:+5511999999999', 'tel'],
    ['magnet:?xt=urn:btih:abc', 'magnet'],
    ['zoommtg://zoom.us/join?confno=1', 'zoommtg'],
  ])('%s vai para outro aplicativo como %s', (url, scheme) => {
    expect(externalSchemeOf(url)).toBe(scheme);
  });

  it.each([
    'https://example.com/',
    'http://example.com/',
    'file:///C:/Windows/System32/calc.exe',
    'javascript:alert(1)',
    'data:text/html,oi',
    'ms-msdt:/id PCWDiagnostic',
    'search-ms:query=x',
    'chrome://settings',
    'sem esquema',
  ])('%s não é entregue', (url) => {
    expect(externalSchemeOf(url)).toBeNull();
  });

  it('recusa endereço longo demais', () => {
    expect(externalSchemeOf(`mailto:${'a'.repeat(MAX_EXTERNAL_URL_LENGTH)}`)).toBeNull();
  });
});
