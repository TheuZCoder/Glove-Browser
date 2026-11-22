import { describe, expect, it } from 'vitest';
import {
  MAX_SITE_ZOOMS,
  memorySiteZoom,
  normalizeSiteZooms,
  stepZoom,
  withSiteZoom,
  zoomFor,
} from './site-zoom';

describe('stepZoom', () => {
  it('anda pelos passos do Chrome e para nas pontas', () => {
    expect(stepZoom(1, 1)).toBe(1.1);
    expect(stepZoom(1, -1)).toBe(0.9);
    expect(stepZoom(1.1, -1)).toBe(1);
    expect(stepZoom(5, 1)).toBe(5);
    expect(stepZoom(0.25, -1)).toBe(0.25);
  });

  it('de um valor fora dos passos, vai para o passo vizinho', () => {
    expect(stepZoom(1.05, 1)).toBe(1.1);
    expect(stepZoom(1.05, -1)).toBe(1);
  });
});

describe('withSiteZoom', () => {
  it('guarda o zoom e esquece o site que volta a 100%', () => {
    const zooms = withSiteZoom({}, 'example.com', 1.25);
    expect(zooms).toEqual({ 'example.com': 1.25 });
    expect(withSiteZoom(zooms, 'example.com', 1)).toEqual({});
  });

  it('o site mexido por último fica no fim e o mais antigo sai no limite', () => {
    let zooms = {};
    for (let index = 0; index <= MAX_SITE_ZOOMS; index++) {
      zooms = withSiteZoom(zooms, `s${String(index)}.example`, 1.1);
    }
    expect(Object.keys(zooms)).toHaveLength(MAX_SITE_ZOOMS);
    expect(zooms).not.toHaveProperty('s0.example');
  });
});

describe('normalizeSiteZooms', () => {
  it('descarta sites e valores inválidos', () => {
    expect(
      normalizeSiteZooms({
        'example.com': 1.5,
        'outro.com': 1,
        'ruim.com': 1.2345,
        'NÃO É SITE': 2,
        'texto.com': '2',
      }),
    ).toEqual({ 'example.com': 1.5 });
    expect(normalizeSiteZooms(null)).toEqual({});
    expect(normalizeSiteZooms([1])).toEqual({});
  });
});

describe('zoomFor e memorySiteZoom', () => {
  it('não confunde nomes do protótipo com sites guardados', () => {
    expect(zoomFor({ 'a.com': 1.5 }, 'a.com')).toBe(1.5);
    expect(zoomFor({}, 'constructor')).toBeUndefined();
    expect(zoomFor({}, '__proto__')).toBeUndefined();
  });

  it('guarda só na memória de cada janela privada (CA-05)', () => {
    const first = memorySiteZoom();
    first.set('a.com', 1.25);
    expect(first.get('a.com')).toBe(1.25);
    expect(memorySiteZoom().get('a.com')).toBeUndefined();
    first.set('a.com', 1);
    expect(first.get('a.com')).toBeUndefined();
  });
});
