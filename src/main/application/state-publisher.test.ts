import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StatePublisher } from './state-publisher';

const DELAYS = { interaction: 16, background: 250 };

describe('StatePublisher', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function create<T>(snapshot: () => T) {
    const send = vi.fn();
    return { send, publisher: new StatePublisher(snapshot, send, DELAYS, () => Date.now()) };
  }

  it('agrupa várias mudanças em um único envio com o estado mais recente', () => {
    let counter = 0;
    const { publisher, send } = create(() => counter);
    for (let i = 0; i < 5; i++) {
      counter++;
      publisher.schedule();
    }
    expect(send).not.toHaveBeenCalled();
    vi.advanceTimersByTime(16);
    expect(send).toHaveBeenCalledExactlyOnceWith(5);
  });

  it('CA-07: rajada de bloqueios gera no máximo 4 envios por segundo', () => {
    const { publisher, send } = create(() => 'estado');
    for (let ms = 0; ms < 1000; ms += 2) {
      publisher.schedule('background');
      vi.advanceTimersByTime(2);
    }
    expect(send.mock.calls.length).toBeLessThanOrEqual(4);
    expect(send.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it('uma interação antecipa um envio de segundo plano já agendado', () => {
    const { publisher, send } = create(() => 'estado');
    publisher.schedule('background');
    publisher.schedule('interaction');
    vi.advanceTimersByTime(16);
    expect(send).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(300);
    expect(send).toHaveBeenCalledOnce();
  });

  it('flush envia imediatamente e cancela o envio agendado', () => {
    const { publisher, send } = create(() => 'estado');
    publisher.schedule();
    publisher.flush();
    vi.advanceTimersByTime(50);
    expect(send).toHaveBeenCalledOnce();
  });

  it('dispose cancela o envio pendente', () => {
    const { publisher, send } = create(() => 1);
    publisher.schedule();
    publisher.dispose();
    vi.advanceTimersByTime(50);
    expect(send).not.toHaveBeenCalled();
  });

  it('FEAT-131: com os prazos de fábrica, rajada de bloqueios gera no máximo 1 envio por segundo', () => {
    const send = vi.fn();
    const publisher = new StatePublisher(() => 'estado', send);
    for (let ms = 0; ms < 3000; ms += 2) {
      publisher.schedule('background');
      vi.advanceTimersByTime(2);
    }
    expect(send.mock.calls.length).toBeLessThanOrEqual(3);
    expect(send.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('FEAT-131: com os prazos de fábrica, uma interação ainda chega em um quadro', () => {
    const send = vi.fn();
    const publisher = new StatePublisher(() => 'estado', send);
    publisher.schedule('background');
    publisher.schedule('interaction');
    vi.advanceTimersByTime(16);
    expect(send).toHaveBeenCalledOnce();
  });
});
