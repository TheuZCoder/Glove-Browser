import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UpdateStatus } from '../../contracts/settings';
import { UpdateService, type Updater } from './update-service';

const HOUR = 60 * 60 * 1000;

function setup(enabled = true) {
  let emit: (status: UpdateStatus) => void = () => undefined;
  const updater: Updater & { check: ReturnType<typeof vi.fn> } = {
    check: vi.fn(() => Promise.resolve()),
    onStatus: (listener) => {
      emit = listener;
    },
  };
  const state = { enabled, postponed: false };
  const onChange = vi.fn();
  const logger = { warn: vi.fn(), error: vi.fn() };
  const service = new UpdateService({
    updater,
    enabled: () => state.enabled,
    postponed: () => state.postponed,
    onChange,
    logger,
    firstDelayMs: 60_000,
    intervalMs: 24 * HOUR,
  });
  return {
    service,
    updater,
    state,
    onChange,
    logger,
    emit: (status: UpdateStatus) => {
      emit(status);
    },
  };
}

describe('UpdateService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('confere um minuto depois de abrir e depois a cada 24 h (CA-01)', async () => {
    const { service, updater } = setup();
    service.start();
    expect(updater.check).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(updater.check).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(23 * HOUR);
    expect(updater.check).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(HOUR);
    expect(updater.check).toHaveBeenCalledTimes(2);
  });

  it('no modo jogo, a checagem vencida espera e acontece depois da partida (FEAT-151)', async () => {
    const { service, updater, state } = setup();
    state.postponed = true;
    service.start();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(updater.check).not.toHaveBeenCalled();
    expect(service.status).toBe('idle');
    state.postponed = false;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(updater.check).toHaveBeenCalledOnce();
  });

  it('desligado, não confere nada e mostra "off" (CA-02)', async () => {
    const { service, updater, state } = setup(false);
    service.start();
    await vi.advanceTimersByTimeAsync(48 * HOUR);
    expect(updater.check).not.toHaveBeenCalled();
    expect(service.status).toBe('off');

    state.enabled = true;
    service.reschedule();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(updater.check).toHaveBeenCalledOnce();

    state.enabled = false;
    service.reschedule();
    await vi.advanceTimersByTimeAsync(48 * HOUR);
    expect(updater.check).toHaveBeenCalledOnce();
  });

  it('com a versão nova baixada, para de conferir (CA-03)', async () => {
    const { service, updater, emit, onChange } = setup();
    service.start();
    await vi.advanceTimersByTimeAsync(60_000);
    emit('downloading');
    emit('ready');
    expect(service.status).toBe('ready');
    expect(onChange).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(48 * HOUR);
    expect(updater.check).toHaveBeenCalledOnce();
  });

  it('falha de rede vira "error" sem detalhes no log e tenta de novo no dia seguinte', async () => {
    const { service, updater, logger } = setup();
    updater.check.mockRejectedValueOnce(new Error('https://github.com/... 503'));
    service.start();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(service.status).toBe('error');
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain('github');
    await vi.advanceTimersByTimeAsync(24 * HOUR);
    expect(updater.check).toHaveBeenCalledTimes(2);
  });

  it('fora do app instalado, não há atualizador', () => {
    const service = new UpdateService({
      updater: null,
      enabled: () => true,
      onChange: vi.fn(),
      logger: { warn: vi.fn(), error: vi.fn() },
      firstDelayMs: 1,
      intervalMs: 1,
    });
    service.start();
    expect(service.status).toBe('unsupported');
  });

  it('stop cancela a checagem agendada', async () => {
    const { service, updater } = setup();
    service.start();
    service.stop();
    await vi.advanceTimersByTimeAsync(48 * HOUR);
    expect(updater.check).not.toHaveBeenCalled();
  });

  it('desligada durante uma checagem, não agenda a próxima', async () => {
    const { service, updater, state } = setup();
    let finish: () => void = () => undefined;
    updater.check.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    service.start();
    await vi.advanceTimersByTimeAsync(60_000);
    state.enabled = false;
    finish();
    await vi.advanceTimersByTimeAsync(48 * HOUR);
    expect(updater.check).toHaveBeenCalledOnce();
  });

  it('versão baixada durante a checagem para as checagens', async () => {
    const { service, updater, emit } = setup();
    let finish: () => void = () => undefined;
    updater.check.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    service.start();
    await vi.advanceTimersByTimeAsync(60_000);
    emit('ready');
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(service.status).toBe('ready');
    await vi.advanceTimersByTimeAsync(48 * HOUR);
    expect(updater.check).toHaveBeenCalledOnce();
    // Religar a opção também não volta a conferir: falta só reiniciar.
    service.reschedule();
    await vi.advanceTimersByTimeAsync(48 * HOUR);
    expect(updater.check).toHaveBeenCalledOnce();
  });

  it('muitas mudanças na opção não acumulam temporizadores', async () => {
    const { service, updater } = setup();
    service.start();
    for (let index = 0; index < 10; index += 1) service.reschedule();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(updater.check).toHaveBeenCalledOnce();
  });

  it('erro que não é Error vira aviso genérico', async () => {
    const { service, updater, logger } = setup();
    updater.check.mockRejectedValueOnce('texto com /home/usuario/caminho');
    service.start();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(service.status).toBe('error');
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain('usuario');
  });

  it('mesma situação repetida não redesenha a UI', () => {
    const { service, onChange, emit } = setup();
    service.start();
    emit('downloading');
    emit('downloading');
    expect(onChange).toHaveBeenCalledOnce();
  });
});
