import type { Session } from 'electron';

/** Um pedido terminou: `ok` diz se houve resposta sem erro HTTP. */
export type ObservedRequest = (url: string, ok: boolean) => void;

const WEB_URLS = { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] };

function urlOf(input: Parameters<typeof fetch>[0]): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

/**
 * Observa todo `fetch` do processo principal (listas de filtros e listas do usuário, FEAT-051).
 * Só registra: o pedido e a resposta passam intactos. Envolver o global, e não cada chamada,
 * é o que deixa aparecer um pedido que ninguém esperava.
 */
export function observeNodeFetch(target: { fetch: typeof fetch }, observe: ObservedRequest): void {
  const original = target.fetch.bind(target);
  target.fetch = async (input, init) => {
    const url = urlOf(input);
    try {
      const response = await original(input, init);
      observe(url, response.ok);
      return response;
    } catch (error) {
      observe(url, false);
      throw error;
    }
  };
}

/**
 * Observa os pedidos web de uma sessão que não é de página: a do `electron-updater` e a da
 * interface, que nunca deveria pedir nada à rede. Usa só eventos de leitura (`onCompleted`,
 * `onErrorOccurred`), que não seguram o pedido.
 */
export function observeSessionRequests(session: Session, observe: ObservedRequest): void {
  session.webRequest.onCompleted(WEB_URLS, ({ url, statusCode }) => {
    observe(url, statusCode < 400);
  });
  session.webRequest.onErrorOccurred(WEB_URLS, ({ url }) => {
    observe(url, false);
  });
}
