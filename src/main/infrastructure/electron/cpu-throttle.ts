import { webContents } from 'electron';
import { CPU_THROTTLE_RATE } from '../../domain/resources/cpu-budget';

/** Versão do protocolo do Chromium usada só para o freio de CPU. */
const PROTOCOL_VERSION = '1.3';

/**
 * Freia ou solta uma página pelo protocolo de depuração do Chromium (FEAT-053): o mesmo freio
 * das ferramentas de desenvolvedor, `Emulation.setCPUThrottlingRate`. O depurador só fica
 * ligado enquanto a página está freada. Página fechada ou com DevTools aberto é ignorada.
 */
export async function setCpuThrottled(contentsId: number, throttled: boolean): Promise<void> {
  const contents = webContents.fromId(contentsId);
  if (!contents || contents.isDestroyed()) return;
  const { debugger: protocol } = contents;
  if (throttled) {
    if (!protocol.isAttached()) {
      try {
        protocol.attach(PROTOCOL_VERSION);
      } catch {
        // Outro depurador (DevTools) já está ligado: quem está depurando decide.
        return;
      }
    }
    await protocol.sendCommand('Emulation.setCPUThrottlingRate', { rate: CPU_THROTTLE_RATE });
    return;
  }
  if (!protocol.isAttached()) return;
  await protocol.sendCommand('Emulation.setCPUThrottlingRate', { rate: 1 });
  protocol.detach();
}
