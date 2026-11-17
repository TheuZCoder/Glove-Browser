import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { invokeInputSchemas } from './schemas';

describe('invokeInputSchemas', () => {
  it('aceita ids de aba inteiros e positivos', () => {
    expect(v.is(invokeInputSchemas['tabs:activate'], 3)).toBe(true);
  });

  it.each([0, -1, 1.5, Number.NaN, '1', null, undefined, { id: 1 }])(
    'rejeita id de aba inválido: %s',
    (payload) => {
      expect(v.is(invokeInputSchemas['tabs:close'], payload)).toBe(false);
    },
  );

  it('rejeita endereço que não é texto ou é longo demais', () => {
    expect(v.is(invokeInputSchemas['tabs:navigate'], 42)).toBe(false);
    expect(v.is(invokeInputSchemas['tabs:navigate'], 'a'.repeat(4097))).toBe(false);
    expect(v.is(invokeInputSchemas['tabs:navigate'], 'example.com')).toBe(true);
  });

  it('tabs:move aceita só id de aba e posição inteira não negativa', () => {
    const schema = invokeInputSchemas['tabs:move'];
    expect(v.is(schema, { tabId: 2, toIndex: 0 })).toBe(true);
    expect(v.is(schema, { tabId: 2, toIndex: -1 })).toBe(false);
    expect(v.is(schema, { tabId: 0, toIndex: 1 })).toBe(false);
    expect(v.is(schema, { tabId: 2, toIndex: 1.5 })).toBe(false);
    expect(v.is(schema, { tabId: 2, toIndex: 1, extra: true })).toBe(false);
  });

  it('aceita abrir aba sem endereço', () => {
    expect(v.is(invokeInputSchemas['tabs:open'], undefined)).toBe(true);
  });

  it('ui:set-overlay aceita apenas booleano', () => {
    expect(v.is(invokeInputSchemas['ui:set-overlay'], true)).toBe(true);
    expect(v.is(invokeInputSchemas['ui:set-overlay'], 'true')).toBe(false);
  });

  it('rejeita payload em canais sem entrada', () => {
    expect(v.is(invokeInputSchemas['blocker:toggle'], { enabled: false })).toBe(false);
  });
});
