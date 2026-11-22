import { describe, expect, it } from 'vitest';
import { withoutTrackingParams } from './tracking-params';

describe('withoutTrackingParams (RF-PRV-09)', () => {
  it('tira utm_*, fbclid e gclid e mantém o resto', () => {
    expect(
      withoutTrackingParams(
        'https://loja.example/produto?id=42&utm_source=news&utm_medium=email&fbclid=abc#fotos',
      ),
    ).toBe('https://loja.example/produto?id=42#fotos');
    expect(withoutTrackingParams('https://example.com/?gclid=1')).toBe('https://example.com/');
  });

  it('não diferencia maiúsculas', () => {
    expect(withoutTrackingParams('https://example.com/?UTM_Source=x&q=1')).toBe(
      'https://example.com/?q=1',
    );
  });

  it('remove todas as repetições do mesmo parâmetro', () => {
    expect(withoutTrackingParams('https://example.com/?fbclid=1&a=2&fbclid=3')).toBe(
      'https://example.com/?a=2',
    );
  });

  it('devolve null quando não há o que tirar', () => {
    expect(withoutTrackingParams('https://example.com/?q=utm_source')).toBeNull();
    expect(withoutTrackingParams('https://example.com/busca?utm=1')).toBeNull();
    expect(withoutTrackingParams('https://example.com/')).toBeNull();
    expect(withoutTrackingParams('mailto:a@example.com?utm_source=x')).toBeNull();
    expect(withoutTrackingParams('não é endereço')).toBeNull();
  });
});
