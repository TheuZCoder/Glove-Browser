import { ipcMain, type WebContents } from 'electron';
import {
  FINGERPRINT_CHANNEL,
  FINGERPRINT_TECHNIQUES,
  type FingerprintSignal,
  type FingerprintTechnique,
} from '../../../contracts/fingerprinting';

/** O que o detector de fingerprinting (FEAT-057) oferece ao adaptador. */
export type FingerprintSignalPort = {
  signal(
    contentsId: number,
    pageUrl: string,
    scriptUrl: string,
    technique: FingerprintTechnique,
  ): Promise<void>;
  forget(contentsId: number): void;
};

/** O que veio da página, conferido; `null` se não tem a forma esperada. */
export function signalOf(input: unknown): FingerprintSignal | null {
  if (typeof input !== 'object' || input === null) return null;
  const { scriptUrl, technique } = input as Record<string, unknown>;
  if (typeof scriptUrl !== 'string' || scriptUrl.length > 2048) return null;
  if (!FINGERPRINT_TECHNIQUES.includes(technique as FingerprintTechnique)) return null;
  return { scriptUrl, technique: technique as FingerprintTechnique };
}

const followed = new WeakSet<WebContents>();

/** Ouve a sonda das páginas. Uma vez por execução. */
export function listenFingerprintSignals(detector: FingerprintSignalPort): void {
  ipcMain.on(FINGERPRINT_CHANNEL, (event, input: unknown) => {
    const signal = signalOf(input);
    const contents = event.sender;
    if (signal === null || event.senderFrame !== contents.mainFrame) return;
    if (!followed.has(contents)) {
      followed.add(contents);
      contents.once('destroyed', () => {
        detector.forget(contents.id);
      });
    }
    void detector.signal(contents.id, contents.getURL(), signal.scriptUrl, signal.technique);
  });
}
