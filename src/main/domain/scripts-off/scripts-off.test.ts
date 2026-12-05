import { describe, expect, it } from 'vitest';
import { pageSiteOf, toggledScriptsOff } from './scripts-off';

describe('JavaScript por site (FEAT-093)', () => {
  it('o documento principal é a página nova; o resto, a que a aba mostra', () => {
    const current = () => 'https://news.example.com/hoje';
    expect(pageSiteOf({ url: 'https://outro.test/', resourceType: 'mainFrame' }, current)).toBe(
      'outro.test',
    );
    expect(pageSiteOf({ url: 'https://cdn.net/a.js', resourceType: 'script' }, current)).toBe(
      'example.com',
    );
    expect(pageSiteOf({ url: 'https://x.test/', resourceType: 'subFrame' }, () => '')).toBeNull();
  });

  it('alterna o site na lista', () => {
    expect(toggledScriptsOff(['a.test'], 'b.test')).toEqual(['a.test', 'b.test']);
    expect(toggledScriptsOff(['a.test', 'b.test'], 'a.test')).toEqual(['b.test']);
  });
});
