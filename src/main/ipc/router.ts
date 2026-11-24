import * as v from 'valibot';
import type { InvokeChannelName, InvokeInput, InvokeOutput } from '../../contracts/channels';
import { fail, ok, type Result } from '../../contracts/result';
import { invokeInputSchemas } from '../../contracts/schemas';
import type { Logger } from '../application/ports';
import { GloveFailure } from '../domain/glove-failure';

/** O mínimo do evento IPC de que o roteador precisa; evita depender do Electron. */
export type IpcSender = { id: number };
/** O quadro que mandou a mensagem; `null` se ele já saiu da página. */
export type IpcFrame = { processId: number; routingId: number };
export type IpcInvokeEvent = { sender: IpcSender; senderFrame: IpcFrame | null };

/**
 * O pedido veio do quadro principal da UI, e não de um iframe dentro dela (checklist de
 * segurança do Electron, item 17). A UI nunca navega, então o quadro principal é sempre ela.
 */
export function isMainFrame(frame: IpcFrame | null, mainFrame: IpcFrame): boolean {
  return (
    frame !== null &&
    frame.processId === mainFrame.processId &&
    frame.routingId === mainFrame.routingId
  );
}

/** Subconjunto de `ipcMain` usado pelo roteador. */
export type IpcRegistrar = {
  handle(channel: string, listener: (event: IpcInvokeEvent, payload: unknown) => unknown): void;
};

/** Cada handler recebe também o remetente, para agir na janela que fez o pedido (FEAT-004). */
export type IpcHandlers = {
  [C in InvokeChannelName]: (
    input: InvokeInput<C>,
    sender: IpcSender,
  ) => InvokeOutput<C> | Promise<InvokeOutput<C>>;
};

export type IpcRouterOptions = {
  registrar: IpcRegistrar;
  handlers: IpcHandlers;
  isTrustedSender: (sender: IpcSender, frame: IpcFrame | null) => boolean;
  logger: Logger;
};

/**
 * Único lugar que registra handlers IPC (ADR-0008, RNF-SEG-03). Para cada chamada:
 * 1. recusa remetente que não seja o quadro principal da UI do navegador;
 * 2. valida a entrada com o esquema do canal;
 * 3. executa o caso de uso;
 * 4. devolve `Result`, nunca uma exceção crua.
 */
export function registerIpcRouter(options: IpcRouterOptions): void {
  const channels = Object.keys(invokeInputSchemas) as InvokeChannelName[];
  for (const channel of channels) {
    options.registrar.handle(channel, (event, payload) =>
      dispatch(channel, event, payload, options),
    );
  }
}

async function dispatch<C extends InvokeChannelName>(
  channel: C,
  event: IpcInvokeEvent,
  payload: unknown,
  { handlers, isTrustedSender, logger }: IpcRouterOptions,
): Promise<Result<InvokeOutput<C>>> {
  if (!isTrustedSender(event.sender, event.senderFrame)) {
    logger.warn(`Glove: IPC ${channel} recusado de remetente não autorizado.`);
    return fail('UNAUTHORIZED_SENDER', 'Esta ação só pode ser executada pela interface.');
  }

  const schema = invokeInputSchemas[channel] as v.GenericSchema<unknown, InvokeInput<C>>;
  const parsed = v.safeParse(schema, payload);
  if (!parsed.success) {
    return fail('INVALID_INPUT', `Entrada inválida para ${channel}.`);
  }

  try {
    const handler = handlers[channel];
    return ok(await handler(parsed.output, event.sender));
  } catch (error) {
    if (error instanceof GloveFailure) return fail(error.code, error.message);
    logger.error(`Glove: erro inesperado em ${channel}.`, error);
    return fail('INTERNAL', 'Erro interno do navegador.');
  }
}
