import { describe, expect, it } from 'vitest';
import type { BookmarkNode } from '../../../contracts/bookmarks';
import {
  bookmarkUrl,
  exportBookmarksHtml,
  MAX_IMPORTED_ITEMS,
  parseBookmarksHtml,
} from './netscape-html';

// Recorte de um arquivo exportado pelo Firefox/Chrome, com atributos extras e maiúsculas.
const FILE = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks Menu</H1>
<DL><p>
    <DT><H3 ADD_DATE="1" PERSONAL_TOOLBAR_FOLDER="true">Barra &amp; outros</H3>
    <DL><p>
        <DT><A HREF="https://example.com/a?x=1&amp;y=2" ADD_DATE="1" ICON="data:image/png;base64,AAAA">Página A</A>
        <DT><H3>Vazia</H3>
        <DL><p>
        </DL><p>
        <DT><a href='https://example.org/'>  Org  &#233; </a>
    </DL><p>
    <DT><A HREF="javascript:alert(1)">Ruim</A>
    <DT><A HREF="file:///etc/passwd">Arquivo</A>
    <DT><A HREF="http://sem-titulo.example/"></A>
</DL><p>`;

describe('parseBookmarksHtml', () => {
  it('lê pastas aninhadas, favoritos e entidades, e descarta o que não é da web', () => {
    expect(parseBookmarksHtml(FILE)).toEqual({
      ok: true,
      count: 5,
      items: [
        {
          kind: 'folder',
          title: 'Barra & outros',
          children: [
            { kind: 'bookmark', title: 'Página A', url: 'https://example.com/a?x=1&y=2' },
            { kind: 'folder', title: 'Vazia', children: [] },
            { kind: 'bookmark', title: 'Org é', url: 'https://example.org/' },
          ],
        },
        {
          kind: 'bookmark',
          title: 'http://sem-titulo.example/',
          url: 'http://sem-titulo.example/',
        },
      ],
    });
  });

  it('arquivo que não é de favoritos não traz nada', () => {
    expect(parseBookmarksHtml('<html><body>oi</body></html>')).toEqual({
      ok: true,
      count: 0,
      items: [],
    });
  });

  it('recusa arquivos com itens demais', () => {
    const many = '<DT><A HREF="https://a.example/">a</A>'.repeat(MAX_IMPORTED_ITEMS + 1);
    expect(parseBookmarksHtml(`<DL>${many}</DL>`)).toEqual({ ok: false, reason: 'too-many' });
  });

  it('pastas fundas demais não estouram a pilha', () => {
    const deep = '<DT><H3>p</H3><DL>'.repeat(200) + '</DL>'.repeat(200);
    expect(parseBookmarksHtml(`<DL>${deep}</DL>`).ok).toBe(true);
  });
});

describe('exportBookmarksHtml', () => {
  const nodes: BookmarkNode[] = [
    { id: 1, parentId: null, kind: 'folder', title: 'Notícias & <cia>', url: null },
    { id: 2, parentId: 1, kind: 'bookmark', title: 'A "aspas"', url: 'https://a.example/?q=1&r=2' },
    { id: 3, parentId: null, kind: 'bookmark', title: 'B', url: 'https://b.example/' },
  ];

  it('escapa o texto e volta igual ao importar', () => {
    const html = exportBookmarksHtml(nodes);
    expect(html).toContain('<H3>Notícias &amp; &lt;cia&gt;</H3>');
    expect(html).toContain('HREF="https://a.example/?q=1&amp;r=2"');
    expect(parseBookmarksHtml(html)).toEqual({
      ok: true,
      count: 3,
      items: [
        {
          kind: 'folder',
          title: 'Notícias & <cia>',
          children: [{ kind: 'bookmark', title: 'A "aspas"', url: 'https://a.example/?q=1&r=2' }],
        },
        { kind: 'bookmark', title: 'B', url: 'https://b.example/' },
      ],
    });
  });
});

describe('bookmarkUrl', () => {
  it('aceita só HTTP(S)', () => {
    expect(bookmarkUrl('https://example.com')).toBe('https://example.com/');
    expect(bookmarkUrl('javascript:alert(1)')).toBeNull();
    expect(bookmarkUrl('data:text/html,x')).toBeNull();
    expect(bookmarkUrl('não')).toBeNull();
  });
});
