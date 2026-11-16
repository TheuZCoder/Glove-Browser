import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StatePublisher } from './state-publisher';

describe('StatePublisher', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('agrupa várias mudanças em um único envio com o estado mais recente', () => {
    let counter = 0;
    const send = vi.fn();
    const publisher = new StatePublisher(() => counter, send, 16);
    for (let i = 0; i < 5; i++) {
      counter++;
      publisher.schedule();
    }
    expect(send).not.toHaveBeenCalled();
    vi.advanceTimersByTime(16);
    expect(send).toHaveBeenCalledExactlyOnceWith(5);
  });

  it('flush envia imediatamente e cancela o envio agendado', () => {
    const send = vi.fn();
    const publisher = new StatePublisher(() => 'estado', send, 16);
    publisher.schedule();
    publisher.flush();
    vi.advanceTimersByTime(50);
    expect(send).toHaveBeenCalledOnce();
  });

  it('dispose cancela o envio pendente', () => {
    const send = vi.fn();
    const publisher = new StatePublisher(() => 1, send, 16);
    publisher.schedule();
    publisher.dispose();
    vi.advanceTimersByTime(50);
    expect(send).not.toHaveBeenCalled();
  });
});
