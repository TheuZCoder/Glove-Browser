import { contextBridge, ipcRenderer } from 'electron';
import { FINGERPRINT_CHANNEL, type FingerprintSignal } from '../../contracts/fingerprinting';
import { fingerprintProbe } from './fingerprint-probe';

/**
 * Detector de fingerprinting (FEAT-057): põe a sonda no mundo da página e repassa ao Glove,
 * uma vez por script e técnica, quem usou o quê. Quem decide é o processo principal.
 */
export function startFingerprintWatch(): void {
  contextBridge.executeInMainWorld({
    func: fingerprintProbe,
    args: [
      (scriptUrl: string, technique: FingerprintSignal['technique']) => {
        ipcRenderer.send(FINGERPRINT_CHANNEL, { scriptUrl, technique } satisfies FingerprintSignal);
      },
    ],
  });
}
