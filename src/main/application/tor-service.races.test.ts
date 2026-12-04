import { describe, expect, it, vi } from 'vitest';
import { TorService, type TorProcessEvents } from './tor-service';

/**
 * BUG-002: a janela Tor fechada enquanto o Glove ainda escolhia a porta SOCKS. A janela seguinte
 * precisa de um tor escutando na porta que a sessão dela usa.
 */

function deferredPort() {
  let resolve: (port: number) => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const promise = new Promise<number>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

function setup() {
  const launches: { port: number; events: TorProcessEvents }[] = [];
  const freePort = vi.fn(() => Promise.resolve(9150));
  const service = new TorService({
    launcher: {
      launch: (port, events) => {
        launches.push({ port, events });
        return { stop: vi.fn(() => Promise.resolve()) };
      },
    },
    freePort,
    onChange: vi.fn(),
    logger: { warn: vi.fn(), error: vi.fn() },
  });
  return { service, launches, freePort };
}

describe('TorService: janela fechada durante a escolha da porta (BUG-002)', () => {
  it('fechar e abrir outra janela durante a espera usa a porta da janela nova', async () => {
    const { service, launches, freePort } = setup();
    const stale = deferredPort();
    const fresh = deferredPort();
    freePort.mockReturnValueOnce(stale.promise).mockReturnValueOnce(fresh.promise);
    const closed = service.acquire();
    service.release();
    const opened = service.acquire();
    stale.resolve(9001);
    fresh.resolve(9002);
    await closed;
    expect(await opened).toBe(9002);
    // O tor tem de escutar na porta que a sessão da janela aberta usa.
    expect(launches.map(({ port }) => port)).toEqual([9002]);
  });

  it('a porta que falha depois de a janela fechar não estraga a contagem', async () => {
    const { service, launches, freePort } = setup();
    const port = deferredPort();
    freePort.mockReturnValueOnce(port.promise);
    const closed = service.acquire();
    service.release();
    port.reject(new Error('sem porta'));
    await expect(closed).rejects.toThrow('sem porta');
    // A janela seguinte precisa iniciar o tor.
    await service.acquire();
    expect(launches).toHaveLength(1);
  });

  it('duas janelas esperando a mesma porta que falha: a próxima ainda inicia o tor', async () => {
    const { service, launches, freePort } = setup();
    const port = deferredPort();
    freePort.mockReturnValueOnce(port.promise);
    const first = service.acquire();
    const second = service.acquire();
    port.reject(new Error('sem porta'));
    await expect(first).rejects.toThrow();
    await expect(second).rejects.toThrow();
    // As duas fecham; a contagem não pode ficar negativa nem sobrar janela.
    service.release();
    service.release();
    await service.acquire();
    expect(launches).toHaveLength(1);
    service.release();
    expect(service.state.status).toBe('off');
  });
});
