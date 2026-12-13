import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import type { InvokeChannelName } from './channels';
import { invokeInputSchemas } from './schemas';
import { DEFAULT_VIRTUAL_GAMEPAD } from './virtual-gamepad';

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

  it('settings:set-virtual-gamepad confere teclas e sensibilidade (FEAT-152, CA-11)', () => {
    const schema = invokeInputSchemas['settings:set-virtual-gamepad'];
    const good = DEFAULT_VIRTUAL_GAMEPAD;
    expect(v.is(schema, good)).toBe(true);
    expect(v.is(schema, { ...good, sensitivity: 0 })).toBe(false);
    expect(v.is(schema, { ...good, sensitivity: 101 })).toBe(false);
    expect(v.is(schema, { ...good, invertY: 'sim' })).toBe(false);
    expect(v.is(schema, { ...good, bindings: { ...good.bindings, a: 'Escape' } })).toBe(false);
    expect(v.is(schema, { ...good, bindings: { ...good.bindings, turbo: 'KeyT' } })).toBe(false);
    expect(v.is(schema, { ...good, extra: 1 })).toBe(false);
  });

  it('aceita abrir aba sem endereço', () => {
    expect(v.is(invokeInputSchemas['tabs:open'], undefined)).toBe(true);
  });

  it('ui:set-overlay aceita só cobrir e painel ao lado, ambos booleanos', () => {
    const schema = invokeInputSchemas['ui:set-overlay'];
    expect(v.is(schema, { cover: true, beside: false })).toBe(true);
    expect(v.is(schema, true)).toBe(false);
    expect(v.is(schema, { cover: 'true', beside: false })).toBe(false);
    expect(v.is(schema, { cover: false })).toBe(false);
    expect(v.is(schema, { cover: false, beside: true, width: 900 })).toBe(false);
  });

  it('rejeita payload em canais sem entrada', () => {
    expect(v.is(invokeInputSchemas['blocker:toggle'], { enabled: false })).toBe(false);
  });

  describe('payloads hostis (RNF-SEG-03)', () => {
    const channels = Object.keys(invokeInputSchemas) as InvokeChannelName[];
    const schemaOf = (channel: InvokeChannelName) =>
      invokeInputSchemas[channel] as v.GenericSchema<unknown, unknown>;
    const noInputChannels = channels.filter((channel) => v.is(schemaOf(channel), undefined));

    it.each(channels)('%s recusa texto de 1 MB', (channel) => {
      expect(v.is(schemaOf(channel), 'x'.repeat(1_000_000))).toBe(false);
    });

    it.each(channels)('%s recusa números que não são finitos', (channel) => {
      for (const payload of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
        expect(v.is(schemaOf(channel), payload)).toBe(false);
      }
    });

    // Os canais que recebem uma lista de ids (FEAT-120) aceitam `[1]`; o resto não aceita lista.
    const listChannels = channels.filter((channel) => v.is(schemaOf(channel), []));

    it.each(channels)('%s recusa funções, símbolos e listas', (channel) => {
      const lists = listChannels.includes(channel) ? [] : [[1]];
      for (const payload of [() => 1, Symbol('x'), ['https://a.example/'], ...lists]) {
        expect(v.is(schemaOf(channel), payload)).toBe(false);
      }
    });

    it.each(listChannels)('%s recusa lista enorme e ids que não são inteiros', (channel) => {
      for (const payload of [Array.from({ length: 5001 }, (_, i) => i + 1), [1.5], [-1]]) {
        expect(v.is(schemaOf(channel), payload)).toBe(false);
      }
    });

    it('canais sem entrada só aceitam undefined', () => {
      expect(noInputChannels.length).toBeGreaterThan(10);
      for (const channel of noInputChannels) {
        if (channel === 'tabs:open') continue;
        for (const payload of [null, 0, '', false, {}]) {
          expect(
            v.is(schemaOf(channel), payload),
            `${channel} com ${JSON.stringify(payload)}`,
          ).toBe(false);
        }
      }
    });

    it('objetos recusam campo a mais, inclusive __proto__ vindo de JSON', () => {
      const polluted: unknown = JSON.parse('{"tabId":1,"toIndex":0,"__proto__":{"admin":true}}');
      expect(v.is(invokeInputSchemas['tabs:move'], polluted)).toBe(false);
      expect(
        v.is(invokeInputSchemas['permissions:answer'], {
          promptId: 1,
          answer: 'block',
          constructor: 'x',
        }),
      ).toBe(false);
    });
  });

  it.each([
    'Example.com',
    'a.com/caminho',
    'javascript:alert(1)',
    ' a.com',
    'a b.com',
    '',
    'a'.repeat(254),
  ])('site inválido é recusado: %j', (site) => {
    expect(v.is(invokeInputSchemas['blocker:remove-exception'], site)).toBe(false);
  });

  it('revogar permissão exige site e tipo conhecidos', () => {
    const schema = invokeInputSchemas['permissions:revoke'];
    expect(v.is(schema, { site: 'example.com', kind: 'camera' })).toBe(true);
    expect(v.is(schema, { site: 'example.com', kind: 'usb' })).toBe(false);
    expect(v.is(schema, { site: 'EXAMPLE.com', kind: 'camera' })).toBe(false);
  });

  it('resposta de permissão só com id positivo e resposta conhecida', () => {
    const schema = invokeInputSchemas['permissions:answer'];
    expect(v.is(schema, { promptId: 1, answer: 'allow-once' })).toBe(true);
    expect(v.is(schema, { promptId: 1, answer: 'allow-forever' })).toBe(false);
    expect(v.is(schema, { promptId: 0, answer: 'block' })).toBe(false);
    expect(v.is(schema, { promptId: 1 })).toBe(false);
  });

  it('DNS seguro (FEAT-040): cada modo com os campos dele e nada mais', () => {
    const schema = invokeInputSchemas['settings:set-secure-dns'];
    expect(v.is(schema, { mode: 'system' })).toBe(true);
    expect(v.is(schema, { mode: 'provider', provider: 'quad9' })).toBe(true);
    expect(v.is(schema, { mode: 'custom', template: 'https://dns.example/dns-query' })).toBe(true);
    expect(v.is(schema, { mode: 'provider', provider: 'google-falso' })).toBe(false);
    expect(v.is(schema, { mode: 'custom' })).toBe(false);
    expect(v.is(schema, { mode: 'custom', template: 'x'.repeat(600) })).toBe(false);
    expect(v.is(schema, { mode: 'system', template: 'https://dns.example/' })).toBe(false);
    expect(v.is(schema, { mode: 'off' })).toBe(false);
  });

  it('proxy (FEAT-033): só SOCKS5 ou HTTP, porta numérica e escopos booleanos', () => {
    const schema = invokeInputSchemas['settings:set-proxy'];
    const valid = {
      server: { kind: 'socks5', host: '127.0.0.1', port: 1080 },
      normalWindows: true,
      privateWindows: false,
    };
    expect(v.is(schema, valid)).toBe(true);
    expect(v.is(schema, { ...valid, server: null })).toBe(true);
    expect(v.is(schema, { ...valid, server: { ...valid.server, kind: 'socks4' } })).toBe(false);
    expect(v.is(schema, { ...valid, server: { ...valid.server, port: '1080' } })).toBe(false);
    expect(v.is(schema, { ...valid, server: { ...valid.server, port: 1.5 } })).toBe(false);
    expect(v.is(schema, { ...valid, normalWindows: 'sim' })).toBe(false);
    expect(v.is(schema, { server: null, normalWindows: true })).toBe(false);
  });

  it('apagar dados exige todos os campos e um período conhecido', () => {
    const schema = invokeInputSchemas['data:clear'];
    const valid = {
      period: 'hour',
      site: null,
      history: true,
      siteData: true,
      cache: false,
      permissions: false,
    };
    expect(v.is(schema, valid)).toBe(true);
    expect(v.is(schema, { ...valid, period: 'year' })).toBe(false);
    expect(v.is(schema, { ...valid, site: 42 })).toBe(false);
    expect(v.is(schema, { ...valid, cache: undefined })).toBe(false);
  });

  it('pop-up bloqueado só por posição de 0 a 99', () => {
    const schema = invokeInputSchemas['tabs:open-blocked-popup'];
    expect(v.is(schema, 0)).toBe(true);
    expect(v.is(schema, 99)).toBe(true);
    expect(v.is(schema, 100)).toBe(false);
    expect(v.is(schema, -1)).toBe(false);
  });

  it('gerenciador de tarefas exige janela e aba válidas', () => {
    const schema = invokeInputSchemas['tasks:suspend'];
    expect(v.is(schema, { windowId: 1, tabId: 2 })).toBe(true);
    expect(v.is(schema, { windowId: 0, tabId: 2 })).toBe(false);
    expect(v.is(schema, { tabId: 2 })).toBe(false);
  });

  it('busca na página tem limite de tamanho e direção booleana', () => {
    const schema = invokeInputSchemas['tabs:find'];
    expect(v.is(schema, { text: 'gato', forward: true })).toBe(true);
    expect(v.is(schema, { text: 'x'.repeat(1001), forward: true })).toBe(false);
    expect(v.is(schema, { text: 'gato', forward: 1 })).toBe(false);
  });
});
