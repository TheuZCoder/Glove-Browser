import { describe, expect, it } from 'vitest';
import { embedServiceOf, loadLabel } from './embed-services';

describe('embedServiceOf (FEAT-121)', () => {
  it.each([
    ['https://www.youtube.com/embed/abc', 'YouTube'],
    ['https://www.youtube-nocookie.com/embed/abc?start=3', 'YouTube'],
    ['https://player.vimeo.com/video/123', 'Vimeo'],
    ['https://www.tiktok.com/embed/v2/123', 'TikTok'],
    ['https://platform.twitter.com/embed/Tweet.html?id=1', 'X'],
    ['https://www.instagram.com/p/AbC/embed/captioned', 'Instagram'],
    ['https://www.facebook.com/plugins/post.php?href=x', 'Facebook'],
    ['https://www.google.com/maps/embed?pb=1', 'Google Maps'],
    ['https://disqus.com/embed/comments/?f=a', 'Disqus'],
  ])('%s é do %s', (url, name) => {
    expect(embedServiceOf(url)?.name).toBe(name);
  });

  it.each([
    'https://www.youtube.com/watch?v=abc',
    'https://www.instagram.com/p/AbC/',
    'https://www.google.com/maps/place/x',
    'https://notyoutube.com/embed/abc',
    'https://youtube.com.example/embed/abc',
    'ftp://www.youtube.com/embed/abc',
    'não é endereço',
  ])('%s não é incorporado da lista', (url) => {
    expect(embedServiceOf(url)).toBeNull();
  });

  it('o botão diz o que carrega e de onde', () => {
    expect(loadLabel({ name: 'YouTube', kind: 'vídeo' })).toBe('Carregar vídeo do YouTube');
  });
});
