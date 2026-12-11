import { ipcMain, type IpcMainEvent, type Session } from 'electron';
import {
  VIRTUAL_GAMEPAD_CHANNELS,
  type VirtualGamepadSettings,
} from '../../../contracts/virtual-gamepad';
import { virtualGamepadScript, type VirtualGamepadTexts } from './virtual-gamepad-page';

/** Os textos da página ficam no principal, como os do menu nativo (FEAT-085 §10). */
const TEXTS: VirtualGamepadTexts = {
  notice: 'Clique para jogar com mouse e teclado (Esc solta)',
  dismiss: 'Agora não',
};

export type VirtualGamepadSource = {
  /** A única sessão onde o controle vale: a das janelas normais. */
  session: () => Session;
  /** As configurações da página neste endereço; `null` se o site não tem o controle. */
  settingsFor: (url: string) => VirtualGamepadSettings | null;
};

/**
 * Responde ao script das abas (FEAT-152). A página fica parada até a resposta: todo caminho
 * responde. O site vem do endereço que o próprio Chromium dá ao quadro, não do que a página diz.
 */
export function listenVirtualGamepad(source: VirtualGamepadSource): void {
  ipcMain.on(VIRTUAL_GAMEPAD_CHANNELS.start, (event: IpcMainEvent) => {
    const frame = event.senderFrame;
    const fromMainFrame = frame !== null && frame === event.sender.mainFrame;
    const settings =
      fromMainFrame && event.sender.session === source.session()
        ? source.settingsFor(frame.url)
        : null;
    event.returnValue = settings === null ? null : virtualGamepadScript(settings, TEXTS);
  });
}
