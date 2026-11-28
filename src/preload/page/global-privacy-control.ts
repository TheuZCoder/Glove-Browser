import { contextBridge } from 'electron';

/**
 * Global Privacy Control (FEAT-076): o cabeçalho `Sec-GPC: 1` sai do processo principal; aqui a
 * página também lê o sinal em `navigator.globalPrivacyControl`, como pede a especificação. A função
 * é serializada para o mundo da página, então não usa nada do módulo.
 */
export function exposeGlobalPrivacyControl(): void {
  contextBridge.executeInMainWorld({
    func: () => {
      Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', {
        configurable: true,
        enumerable: true,
        get: () => true,
      });
    },
  });
}
