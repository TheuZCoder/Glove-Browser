import { describe, expect, it } from 'vitest';
import { MAX_SAVED_FAVICON, tabsToSave, type SavableTab } from './saved-tabs';

const tab = (id: number, extra: Partial<SavableTab> = {}): SavableTab => ({
  id,
  url: `https://site${String(id)}.test/`,
  title: `Site ${String(id)}`,
  favicon: null,
  pinned: false,
  isNewTab: false,
  ...extra,
});

describe('tabsToSave (FEAT-120)', () => {
  it('fecha e guarda as abas comuns; as fixadas e a nova guia ficam', () => {
    const result = tabsToSave([
      tab(1, { pinned: true }),
      tab(2),
      tab(3, { isNewTab: true }),
      tab(4),
    ]);
    expect(result.ids).toEqual([2, 4]);
    expect(result.saved.map(({ url }) => url)).toEqual([
      'https://site2.test/',
      'https://site4.test/',
    ]);
  });

  it('página interna, do cofre ou de endereço enorme fecha sem deixar linha', () => {
    const result = tabsToSave(
      [
        tab(1, { url: 'glove://settings' }),
        tab(2, { url: 'https://banco.test/' }),
        tab(3, { url: `https://a.test/${'x'.repeat(5000)}` }),
      ],
      (url) => url.includes('banco'),
    );
    expect(result.ids).toEqual([1, 2, 3]);
    expect(result.saved).toEqual([]);
  });

  it('título longo é cortado; ícone grande fica de fora', () => {
    const [saved] = tabsToSave([
      tab(1, {
        title: 'a'.repeat(400),
        favicon: `data:image/png;base64,${'A'.repeat(MAX_SAVED_FAVICON)}`,
      }),
    ]).saved;
    expect(saved?.title).toHaveLength(300);
    expect(saved?.favicon).toBeNull();
  });
});
