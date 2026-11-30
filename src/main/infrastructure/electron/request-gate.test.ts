import type { OnBeforeRequestListenerDetails, Session } from 'electron';
import { describe, expect, it, vi } from 'vitest';
import { RequestGate } from './request-gate';

type Listener = (
  details: Partial<OnBeforeRequestListenerDetails>,
  callback: (response: object) => void,
) => void;

function fakeSession() {
  let listener: Listener | null = null;
  const onBeforeRequest = vi.fn((...args: unknown[]) => {
    listener = (args.length === 2 ? args[1] : args[0]) as Listener | null;
  });
  const session = { webRequest: { onBeforeRequest } } as unknown as Session;
  const request = (details: Partial<OnBeforeRequestListenerDetails>) => {
    const callback = vi.fn();
    listener?.(details, callback);
    return callback;
  };
  return { session, onBeforeRequest, request, installed: () => listener !== null };
}

describe('RequestGate (FEAT-054)', () => {
  it('sem bloqueador e sem aba cortada, não ouve pedido nenhum', () => {
    const { session, onBeforeRequest, installed } = fakeSession();
    const gate = new RequestGate(session);
    gate.setCut(7, true);
    gate.setCut(7, false);
    expect(installed()).toBe(false);
    expect(onBeforeRequest).toHaveBeenLastCalledWith(null);
  });

  it('cancela todo pedido do conteúdo cortado e deixa os outros com o bloqueador', () => {
    const { session, request } = fakeSession();
    const gate = new RequestGate(session);
    const blocker = vi.fn((_details: unknown, callback: (response: object) => void) => {
      callback({});
    });
    gate.setHandler(blocker);
    gate.setCut(7, true);

    expect(request({ webContentsId: 7, url: 'https://rastreador.test/' })).toHaveBeenCalledWith({
      cancel: true,
    });
    expect(blocker).not.toHaveBeenCalled();
    expect(request({ webContentsId: 8, url: 'https://outra.test/' })).toHaveBeenCalledWith({});
    expect(blocker).toHaveBeenCalledOnce();
  });

  it('com só a aba cortada, os outros pedidos passam direto', () => {
    const { session, request } = fakeSession();
    const gate = new RequestGate(session);
    gate.setCut(7, true);
    expect(request({ url: 'https://glove.test/' })).toHaveBeenCalledWith({});
  });

  it('o bloqueador sai e o ouvinte continua enquanto há aba cortada', () => {
    const { session, request, installed } = fakeSession();
    const gate = new RequestGate(session);
    gate.setHandler(vi.fn());
    gate.setCut(7, true);
    gate.setHandler(null);
    expect(installed()).toBe(true);
    expect(request({ webContentsId: 7 })).toHaveBeenCalledWith({ cancel: true });
  });
});

describe('RequestGate: conteúdo vigiado (FEAT-055)', () => {
  it('cancela o pedido que o inspetor recusa e solta o ouvinte ao parar', () => {
    const { session, request, installed } = fakeSession();
    const gate = new RequestGate(session);
    gate.setInspector(7, (details) => details.url.includes('segredo'));
    expect(request({ webContentsId: 7, url: 'https://x.test/?segredo' })).toHaveBeenCalledWith({
      cancel: true,
    });
    expect(request({ webContentsId: 7, url: 'https://x.test/' })).toHaveBeenCalledWith({});
    gate.setInspector(7, null);
    expect(installed()).toBe(false);
  });

  it('FEAT-059: em dieta, só vídeo, áudio e fontes param, e cada um é avisado', () => {
    const { session, request, installed } = fakeSession();
    const gate = new RequestGate(session);
    const onTrimmed = vi.fn();
    gate.setTrimmed(7, onTrimmed);
    expect(installed()).toBe(true);
    expect(request({ webContentsId: 7, resourceType: 'media' })).toHaveBeenCalledWith({
      cancel: true,
    });
    expect(request({ webContentsId: 7, resourceType: 'font' })).toHaveBeenCalledWith({
      cancel: true,
    });
    expect(request({ webContentsId: 7, resourceType: 'image' })).toHaveBeenCalledWith({});
    expect(request({ webContentsId: 8, resourceType: 'media' })).toHaveBeenCalledWith({});
    expect(onTrimmed).toHaveBeenCalledTimes(2);

    gate.setTrimmed(7, null);
    expect(installed()).toBe(false);
  });

  it('FEAT-060: o modo cofre examina os pedidos de todo conteúdo da sessão', () => {
    const { session, request, installed } = fakeSession();
    const gate = new RequestGate(session);
    gate.setVault((details) => details.url.includes('terceiro'));
    expect(installed()).toBe(true);
    expect(request({ webContentsId: 3, url: 'https://terceiro.test/' })).toHaveBeenCalledWith({
      cancel: true,
    });
    expect(request({ webContentsId: 3, url: 'https://banco.test/' })).toHaveBeenCalledWith({});
    gate.setVault(null);
    expect(installed()).toBe(false);
  });

  it('FEAT-119: a lista de perigo confere só páginas e frames', () => {
    const { session, request, installed } = fakeSession();
    const gate = new RequestGate(session);
    const inspect = vi.fn((details: OnBeforeRequestListenerDetails) =>
      details.url.includes('golpe'),
    );
    gate.setDanger(inspect);
    expect(installed()).toBe(true);
    const golpe = { webContentsId: 3, url: 'https://golpe.top/' };
    expect(request({ ...golpe, resourceType: 'mainFrame' })).toHaveBeenCalledWith({ cancel: true });
    expect(request({ ...golpe, resourceType: 'subFrame' })).toHaveBeenCalledWith({ cancel: true });
    expect(request({ ...golpe, resourceType: 'image' })).toHaveBeenCalledWith({});
    expect(inspect).toHaveBeenCalledTimes(2);
    gate.setDanger(null);
    expect(installed()).toBe(false);
  });

  it('FEAT-121: o incorporado só é conferido como quadro', () => {
    const { session, request, installed } = fakeSession();
    const gate = new RequestGate(session);
    const inspect = vi.fn(
      (details: OnBeforeRequestListenerDetails) => details.resourceType === 'subFrame',
    );
    gate.setEmbeds(inspect);
    expect(installed()).toBe(true);
    const video = { webContentsId: 3, url: 'https://www.youtube.com/embed/a' };
    expect(request({ ...video, resourceType: 'subFrame' })).toHaveBeenCalledWith({ cancel: true });
    expect(request({ ...video, resourceType: 'script' })).toHaveBeenCalledWith({});
    expect(inspect).toHaveBeenCalledTimes(1);
    gate.setEmbeds(null);
    expect(installed()).toBe(false);
  });
});
