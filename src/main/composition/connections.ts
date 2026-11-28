import { session } from 'electron';
import { ConnectionMonitor } from '../application/connection-monitor';
import { dohTemplateOf } from '../domain/secure-dns';
import type { Preferences } from '../domain/preferences';
import {
  observeNodeFetch,
  observeSessionRequests,
} from '../infrastructure/electron/connection-monitor';
import { hardenSession } from '../infrastructure/electron/session-hardening';
import type { IpcHandlers } from '../ipc/router';

/** Partição que o `electron-updater` usa para baixar o feed e o instalador (FEAT-027). */
const UPDATER_PARTITION = 'electron-updater';

/**
 * Monta o painel "O que o Glove enviou" (FEAT-051). Os observadores entram antes de qualquer
 * pedido do navegador: o `fetch` já na partida, as sessões quando o app fica pronto.
 */
export function createConnectionMonitor(preferences: () => Preferences): ConnectionMonitor {
  const monitor = new ConnectionMonitor({
    now: Date.now,
    secureDnsServer: () => dohTemplateOf(preferences().secureDns),
    filterUpdatesEnabled: () => preferences().filterUpdatesEnabled,
    autoUpdateEnabled: () => preferences().autoUpdate,
  });
  observeNodeFetch(globalThis, (url, ok) => {
    monitor.record('node', url, ok);
  });
  return monitor;
}

/**
 * Depois de `whenReady`: as sessões só existem com o app pronto. A do `electron-updater` nasce
 * aqui, então recebe o mesmo endurecimento das outras; sem ele, ela baixaria o dicionário do
 * corretor do Google (FEAT-039).
 */
export function observeBrowserSessions(monitor: ConnectionMonitor, appName: string): void {
  const updaterSession = session.fromPartition(UPDATER_PARTITION, { cache: false });
  hardenSession(updaterSession, { appNames: [appName] });
  observeSessionRequests(updaterSession, (url, ok) => {
    monitor.record('updater', url, ok);
  });
  // A interface vem do esquema `glove:`; qualquer pedido web dela é inesperado.
  observeSessionRequests(session.defaultSession, (url, ok) => {
    monitor.record('node', url, ok);
  });
}

export function connectionHandlers(
  monitor: ConnectionMonitor,
): Pick<IpcHandlers, 'connections:list'> {
  return { 'connections:list': () => monitor.state() };
}
