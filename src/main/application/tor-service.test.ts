import { describe, expect, it, vi } from 'vitest';
import { TorService, type TorProcessEvents } from './tor-service';

function setup() {
  const launches: { port: number; events: TorProcessEvents; stop: ReturnType<typeof vi.fn> }[] = [];
  const onChange = vi.fn();
  const freePort = vi.fn(() => Promise.resolve(9150));
  const service = new TorService({
    launcher: {
      launch: (port, events) => {
        const stop = vi.fn(() => Promise.resolve());
        launches.push({ port, events, stop });
        return { stop };
      },
    },
    freePort,
    onChange,
    logger: { warn: vi.fn(), error: vi.fn() },
  });
  return { service, launches, onChange, freePort };
}

describe('TorService (FEAT-035)', () => {
  it('a primeira janela inicia o tor e a última o encerra', async () => {
    const { service, launches } = setup();
    expect(await service.acquire()).toBe(9150);
    expect(await service.acquire()).toBe(9150);
    expect(launches).toHaveLength(1);
    expect(service.state).toEqual({ status: 'starting', progress: 0 });

    service.release();
    expect(launches[0]?.stop).not.toHaveBeenCalled();
    service.release();
    expect(launches[0]?.stop).toHaveBeenCalledOnce();
    expect(service.state).toEqual({ status: 'off', progress: 0 });
  });

  it('mostra o progresso e libera a navegação em 100%', async () => {
    const { service, launches, onChange } = setup();
    await service.acquire();
    const ready = service.whenReady();
    launches[0]?.events.onProgress(45);
    expect(service.state).toEqual({ status: 'starting', progress: 45 });
    launches[0]?.events.onProgress(100);
    await expect(ready).resolves.toBeUndefined();
    expect(service.state).toEqual({ status: 'ready', progress: 100 });
    expect(onChange).toHaveBeenCalled();
  });

  it('o tor que cai antes de conectar falha a espera, e tentar de novo usa a mesma porta', async () => {
    const { service, launches } = setup();
    await service.acquire();
    const ready = service.whenReady();
    launches[0]?.events.onExit();
    await expect(ready).rejects.toThrow('Tor falhou');
    expect(service.state.status).toBe('failed');

    await service.retry();
    expect(launches).toHaveLength(2);
    expect(launches[1]?.port).toBe(9150);
    launches[1]?.events.onProgress(100);
    await expect(service.whenReady()).resolves.toBeUndefined();
  });

  it('o tor que cai depois de pronto faz as próximas navegações falharem', async () => {
    const { service, launches } = setup();
    await service.acquire();
    launches[0]?.events.onProgress(100);
    launches[0]?.events.onExit();
    await expect(service.whenReady()).rejects.toThrow('Tor falhou');
  });

  it('ignora eventos de um processo antigo', async () => {
    const { service, launches } = setup();
    await service.acquire();
    service.release();
    launches[0]?.events.onExit();
    expect(service.state.status).toBe('off');
  });

  it('release sem janela Tor aberta não deixa a contagem negativa', async () => {
    const { service, launches } = setup();
    service.release();
    await service.acquire();
    expect(launches).toHaveLength(1);
  });

  it('tentar de novo só vale depois de uma falha e com janela aberta', async () => {
    const { service, launches } = setup();
    await service.retry();
    expect(launches).toHaveLength(0);
    await service.acquire();
    await service.retry();
    expect(launches).toHaveLength(1);
    launches[0]?.events.onExit();
    service.release();
    await service.retry();
    expect(launches).toHaveLength(1);
  });

  it('progresso de um processo antigo não muda o estado do novo', async () => {
    const { service, launches } = setup();
    await service.acquire();
    launches[0]?.events.onExit();
    await service.retry();
    launches[0]?.events.onProgress(100);
    expect(service.state).toEqual({ status: 'starting', progress: 0 });
  });

  it('sem porta livre, a janela falha e a próxima tenta de novo', async () => {
    const { service, launches, freePort } = setup();
    freePort.mockRejectedValueOnce(new Error('sem porta'));
    await expect(service.acquire()).rejects.toThrow('sem porta');
    expect(launches).toHaveLength(0);
    service.release();
    expect(await service.acquire()).toBe(9150);
    expect(launches).toHaveLength(1);
  });

  it('a janela fechada enquanto esperava a porta não inicia o tor', async () => {
    const { service, launches, freePort } = setup();
    const port = deferredPort();
    freePort.mockReturnValueOnce(port.promise);
    const acquiring = service.acquire();
    service.release();
    port.resolve(9150);
    await acquiring;
    expect(launches).toHaveLength(0);
    expect(service.state.status).toBe('off');
  });

  it('FEAT-116: nova identidade encerra o tor e sobe outro na mesma porta, sem virar falha', async () => {
    const { service, launches } = setup();
    await service.acquire();
    launches[0]?.events.onProgress(100);
    const renewing = service.renew();
    expect(service.state).toEqual({ status: 'starting', progress: 0 });
    expect(launches[0]?.stop).toHaveBeenCalledOnce();
    // O processo antigo avisa que terminou: não é falha.
    launches[0]?.events.onExit();
    await renewing;
    expect(service.state.status).toBe('starting');
    expect(launches).toHaveLength(2);
    expect(launches[1]?.port).toBe(9150);
    const ready = service.whenReady();
    launches[1]?.events.onProgress(100);
    await expect(ready).resolves.toBeUndefined();
  });

  it('FEAT-116: sem janela Tor, nova identidade não faz nada', async () => {
    const { service, launches } = setup();
    await service.renew();
    expect(launches).toHaveLength(0);
  });

  it('FEAT-116: a última janela fechando durante a renovação não sobe outro tor', async () => {
    const { service, launches } = setup();
    await service.acquire();
    const renewing = service.renew();
    service.release();
    await renewing;
    expect(launches).toHaveLength(1);
    expect(service.state.status).toBe('off');
  });
});

function deferredPort() {
  let resolve: (port: number) => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const promise = new Promise<number>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}
