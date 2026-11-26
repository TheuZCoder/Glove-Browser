import type { CallbackResponse, OnBeforeRequestListenerDetails, Session } from 'electron';

type BeforeRequestHandler = (
  details: OnBeforeRequestListenerDetails,
  callback: (response: CallbackResponse) => void,
) => void;

const ALL_URLS = { urls: ['<all_urls>'] };

/**
 * Dono único do `webRequest.onBeforeRequest` de uma sessão. O Electron aceita um só ouvinte por
 * evento; o bloqueador (Ghostery) e o corte de rede da aba (FEAT-054) passam por aqui. O ouvinte
 * só existe enquanto alguém precisa dele: sem bloqueador e sem aba cortada, nenhum pedido passa
 * por código do Glove.
 */
export class RequestGate {
  private handler: BeforeRequestHandler | null = null;
  /** Conteúdos web cuja rede foi cortada: nenhum pedido novo sai deles. */
  private readonly cut = new Set<number>();
  private installed = false;

  constructor(private readonly session: Session) {}

  /** O bloqueador entra (ou sai, com `null`). */
  setHandler(handler: BeforeRequestHandler | null): void {
    this.handler = handler;
    this.sync();
  }

  setCut(contentsId: number, cut: boolean): void {
    if (cut) this.cut.add(contentsId);
    else this.cut.delete(contentsId);
    this.sync();
  }

  private sync(): void {
    const needed = this.handler !== null || this.cut.size > 0;
    if (needed === this.installed) return;
    this.installed = needed;
    if (!needed) {
      this.session.webRequest.onBeforeRequest(null);
      return;
    }
    this.session.webRequest.onBeforeRequest(ALL_URLS, (details, callback) => {
      this.handle(details, callback);
    });
  }

  private handle(
    details: OnBeforeRequestListenerDetails,
    callback: (response: CallbackResponse) => void,
  ): void {
    const { webContentsId } = details;
    if (webContentsId !== undefined && this.cut.has(webContentsId)) callback({ cancel: true });
    else if (this.handler) this.handler(details, callback);
    else callback({});
  }
}

const gates = new WeakMap<Session, RequestGate>();

/** A porta de pedidos da sessão, criada na primeira vez. */
export function requestGateOf(session: Session): RequestGate {
  let gate = gates.get(session);
  if (!gate) {
    gate = new RequestGate(session);
    gates.set(session, gate);
  }
  return gate;
}
