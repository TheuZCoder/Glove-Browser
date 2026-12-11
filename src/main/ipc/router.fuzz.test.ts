import type * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';
import type { InvokeChannelName } from '../../contracts/channels';
import { invokeInputSchemas } from '../../contracts/schemas';
import {
  addressLike,
  anyValue,
  fuzzAsync,
  FUZZ_RUNS,
  mutate,
  type Random,
} from '../../../tests/support/fuzz';
import { registerIpcRouter, type IpcHandlers, type IpcInvokeEvent } from './router';

// Fase 7, item 5: tudo o que chega pelo IPC passa pelo roteador. Com qualquer payload, ele
// devolve um `Result` (nunca rejeita), e o caso de uso só recebe o que o esquema aceitou.

const CHANNELS = Object.keys(invokeInputSchemas) as InvokeChannelName[];
const TRUSTED: IpcInvokeEvent = { sender: { id: 1 }, senderFrame: { processId: 4, routingId: 1 } };

/** O mínimo dos esquemas do valibot que o gerador lê. */
type SchemaNode = {
  type: string;
  pipe?: readonly { type: string; requirement?: unknown }[];
  entries?: Record<string, SchemaNode>;
  wrapped?: SchemaNode;
  options?: readonly unknown[];
  item?: SchemaNode;
  literal?: unknown;
};

const limit = (node: SchemaNode, kind: string) =>
  node.pipe?.find((action) => action.type === kind)?.requirement as number | undefined;

/** Valores comuns para campos com formato fixo. */
const FITTING = ['example.com', 'a', '1', '#ffffff'];

/**
 * Um valor que costuma passar no esquema, perto das bordas dele (tamanho máximo, 0, 1…). `tame`
 * fica sempre dentro do esquema: um objeto com muitos campos (as teclas do controle virtual)
 * quase nunca passaria inteiro por sorte.
 */
function sampleOf(node: SchemaNode, random: Random, tame = false): unknown {
  switch (node.type) {
    case 'string': {
      const max = limit(node, 'max_length') ?? 100;
      // Com formato fixo (site, cor…), metade das vezes um valor comum que cabe nele: o canal
      // não pode depender da sorte das rodadas para ser aceito alguma vez.
      const pattern = node.pipe?.find((action) => action.type === 'regex')?.requirement;
      const fitting =
        pattern instanceof RegExp ? FITTING.find((text) => pattern.test(text)) : undefined;
      if (fitting !== undefined && (tame || random.chance(0.5))) return fitting;
      const text = addressLike(random);
      return random.chance(0.1) ? 'a'.repeat(max + random.int(2)) : text.slice(0, max);
    }
    case 'number': {
      const min = limit(node, 'min_value') ?? -10;
      const max = limit(node, 'max_value') ?? 70000;
      if (tame) return min;
      return random.pick([min, max, min + 1, max + 1, min - 1, random.int(1000), 0.5]);
    }
    case 'boolean':
      return random.chance(0.5);
    case 'undefined':
      return undefined;
    case 'literal':
      return node.literal;
    case 'picklist':
      return random.pick(node.options ?? []);
    case 'nullable':
    case 'optional':
      return random.chance(0.3)
        ? node.type === 'nullable'
          ? null
          : undefined
        : sampleOf(node.wrapped!, random, tame);
    case 'array': {
      const max = limit(node, 'max_length') ?? 5;
      const length = !tame && random.chance(0.1) ? max + 1 : random.int(4);
      return Array.from({ length }, () => sampleOf(node.item!, random, tame));
    }
    case 'strict_object':
    case 'object':
      return Object.fromEntries(
        Object.entries(node.entries ?? {}).map(([key, entry]) => [
          key,
          sampleOf(entry, random, tame),
        ]),
      );
    case 'variant':
      return sampleOf(random.pick(node.options ?? []) as SchemaNode, random, tame);
    default:
      throw new Error(`esquema sem gerador: ${node.type}`);
  }
}

function payloadFor(channel: InvokeChannelName, random: Random): unknown {
  const sample = sampleOf(invokeInputSchemas[channel], random, random.chance(0.2));
  if (random.chance(0.4)) return sample;
  if (random.chance(0.5)) return mutate(random, sample);
  return anyValue(random);
}

/** Sem chave herdada perigosa em lugar nenhum do que o caso de uso recebe. */
function hasDangerousKey(value: unknown): boolean {
  if (value === null || typeof value !== 'object') return false;
  return Object.entries(value).some(
    ([key, item]) =>
      ['__proto__', 'constructor', 'prototype'].includes(key) || hasDangerousKey(item),
  );
}

function setup() {
  const listeners = new Map<string, (event: IpcInvokeEvent, payload: unknown) => unknown>();
  const calls: { channel: InvokeChannelName; input: unknown }[] = [];
  const handlers = Object.fromEntries(
    CHANNELS.map((channel) => [
      channel,
      (input: unknown) => {
        calls.push({ channel, input });
      },
    ]),
  ) as unknown as IpcHandlers;
  const logger = { warn: vi.fn(), error: vi.fn() };
  registerIpcRouter({
    registrar: { handle: (channel, listener) => listeners.set(channel, listener) },
    handlers,
    isTrustedSender: () => true,
    logger,
  });
  return { listeners, calls, logger };
}

describe('roteador IPC (fuzz)', () => {
  it('sempre devolve Result, e o caso de uso só recebe o que o esquema aceita', async () => {
    const { listeners, calls, logger } = setup();
    const accepted = new Set<InvokeChannelName>();
    const rejected = new Set<InvokeChannelName>();
    let run = 0;
    await fuzzAsync(FUZZ_RUNS * 2, async (random) => {
      // Em rodízio: cada canal recebe a mesma parte das rodadas, por mais canais que existam.
      const channel = CHANNELS[run++ % CHANNELS.length];
      if (channel === undefined) throw new Error('sem canais');
      const payload = payloadFor(channel, random);
      const listener = listeners.get(channel);
      if (!listener) throw new Error(`canal sem handler: ${channel}`);
      calls.length = 0;
      const result = (await listener(TRUSTED, payload)) as {
        ok: boolean;
        error?: { code: string };
      };

      if (result.ok) {
        accepted.add(channel);
        expect(calls).toHaveLength(1);
        expect(hasDangerousKey(calls[0]?.input), channel).toBe(false);
      } else {
        rejected.add(channel);
        expect(result.error?.code).toBe('INVALID_INPUT');
        expect(calls).toHaveLength(0);
      }
    });
    expect(logger.error).not.toHaveBeenCalled();
    // O gerador passa e falha em todo canal que tem entrada.
    const withInput = CHANNELS.filter(
      (channel) => (invokeInputSchemas[channel] as v.GenericSchema).type !== 'undefined',
    );
    for (const channel of withInput) {
      expect(accepted.has(channel), `${channel} nunca aceitou`).toBe(true);
      expect(rejected.has(channel), `${channel} nunca recusou`).toBe(true);
    }
  });
});
