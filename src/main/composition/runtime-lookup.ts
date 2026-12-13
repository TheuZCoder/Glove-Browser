import type { IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

/** A janela de quem mandou o pedido IPC; falha se ela já fechou. */
export function runtimeLookup(
  runtimes: ReadonlyMap<number, BrowserRuntime>,
): (sender: IpcSender) => BrowserRuntime {
  return (sender) => {
    const runtime = runtimes.get(sender.id);
    if (!runtime) throw new Error('A janela do navegador não está aberta.');
    return runtime;
  };
}
