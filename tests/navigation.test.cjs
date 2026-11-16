const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveNavigation, isSafeWebUrl } = require('../dist-electron/electron/navigation.js');

test('navega em dominio sem protocolo', () => {
  assert.equal(resolveNavigation('example.com'), 'https://example.com/');
});
test('aceita localhost para desenvolvimento', () => {
  assert.equal(resolveNavigation('localhost:3000/health'), 'http://localhost:3000/health');
});
test('transforma texto livre em pesquisa', () => {
  assert.equal(resolveNavigation('como bloquear anuncios'), 'https://duckduckgo.com/?q=como%20bloquear%20anuncios');
});
test('rejeita protocolos perigosos', () => {
  for (const url of ['javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,hi', 'chrome://settings']) {
    assert.throws(() => resolveNavigation(url), /HTTP ou HTTPS/);
    assert.equal(isSafeWebUrl(url), false);
  }
});
test('valida links externos', () => {
  assert.equal(isSafeWebUrl('https://example.org/hello'), true);
  assert.equal(isSafeWebUrl('mailto:a@b.com'), false);
});
