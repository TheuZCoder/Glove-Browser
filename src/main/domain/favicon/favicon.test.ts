import { describe, expect, it } from 'vitest';
import { faviconCandidate, isEmbeddedFavicon } from './favicon';

describe('faviconCandidate (FEAT-089)', () => {
  const page = 'https://news.example.com/artigo';

  it('fica com o primeiro ícone do mesmo site', () => {
    expect(
      faviconCandidate(
        ['https://cdn.terceiro.net/i.png', 'https://static.example.com/f.png'],
        page,
      ),
    ).toBe('https://static.example.com/f.png');
  });

  it('sem ícone do mesmo site, pede o /favicon.ico do endereço da página', () => {
    expect(faviconCandidate(['https://cdn.terceiro.net/i.png'], page)).toBe(
      'https://news.example.com/favicon.ico',
    );
    expect(faviconCandidate([], page)).toBe('https://news.example.com/favicon.ico');
  });

  it('aceita ícone embutido pequeno e recusa um grande', () => {
    const small = 'data:image/png;base64,AAAA';
    expect(faviconCandidate([small], page)).toBe(small);
    const big = `data:image/png;base64,${'A'.repeat(20_000)}`;
    expect(faviconCandidate([big], page)).toBe('https://news.example.com/favicon.ico');
  });

  it('recusa data: que não é imagem', () => {
    expect(faviconCandidate(['data:text/html,<script>1</script>'], page)).toBe(
      'https://news.example.com/favicon.ico',
    );
  });

  it('não pede nada fora de http(s)', () => {
    expect(faviconCandidate(['https://example.com/f.png'], 'file:///tmp/a.html')).toBeNull();
    expect(faviconCandidate([], 'glove://settings')).toBeNull();
  });

  it('reconhece o ícone embutido', () => {
    expect(isEmbeddedFavicon('data:image/png;base64,AA')).toBe(true);
    expect(isEmbeddedFavicon('https://example.com/f.png')).toBe(false);
  });
});
