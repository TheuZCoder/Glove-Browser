import { describe, expect, it, vi } from 'vitest';
import { toggleBookmark } from './toggle-bookmark';

function setup(page: { url: string; title: string } | null, bookmarked = false) {
  const bookmarks = {
    isBookmarked: vi.fn(() => bookmarked),
    add: vi.fn(() => 1),
    removeUrl: vi.fn(),
  };
  const publish = vi.fn();
  toggleBookmark({ bookmarks, activePage: () => page, publish });
  return { bookmarks, publish };
}

describe('toggleBookmark', () => {
  it('favorita a página na raiz, com o título dela', () => {
    const { bookmarks, publish } = setup({ url: 'https://a.example/', title: 'A' });
    expect(bookmarks.add).toHaveBeenCalledWith({
      parentId: null,
      title: 'A',
      url: 'https://a.example/',
    });
    expect(publish).toHaveBeenCalledOnce();
  });

  it('tira dos favoritos se já estava', () => {
    const { bookmarks } = setup({ url: 'https://a.example/', title: 'A' }, true);
    expect(bookmarks.removeUrl).toHaveBeenCalledWith('https://a.example/');
    expect(bookmarks.add).not.toHaveBeenCalled();
  });

  it('sem página da web, não faz nada', () => {
    for (const page of [null, { url: 'file:///etc/passwd', title: 'x' }]) {
      const { bookmarks, publish } = setup(page);
      expect(bookmarks.add).not.toHaveBeenCalled();
      expect(publish).not.toHaveBeenCalled();
    }
  });
});
