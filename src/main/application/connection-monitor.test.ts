import { describe, expect, it } from 'vitest';
import { ConnectionMonitor } from './connection-monitor';

function monitor() {
  return new ConnectionMonitor({
    now: () => 1000,
    secureDnsServer: () => 'https://dns.quad9.net/dns-query',
    filterUpdatesEnabled: () => true,
    autoUpdateEnabled: () => false,
  });
}

describe('ConnectionMonitor (FEAT-051)', () => {
  it('registra o pedido com motivo e destino sem consulta (CA-01)', () => {
    const connections = monitor();
    connections.record('node', 'https://raw.githubusercontent.com/a/b.txt?x=1', true);
    expect(connections.state().entries).toEqual([
      {
        id: 1,
        at: 1000,
        purpose: 'filter-lists',
        destination: 'https://raw.githubusercontent.com/a/b.txt',
        outcome: 'ok',
      },
    ]);
  });

  it('reconhece a lista do usuário avisada antes do download', () => {
    const connections = monitor();
    connections.expectCustomList('https://lista.example/r.txt');
    connections.record('node', 'https://lista.example/r.txt', false);
    expect(connections.state().entries[0]).toMatchObject({
      purpose: 'custom-list',
      outcome: 'failed',
    });
  });

  it('marca o tor só quando começa e quando para (CA-05)', () => {
    const connections = monitor();
    connections.torChanged('starting');
    connections.torChanged('ready');
    connections.torChanged('off');
    expect(connections.state().entries.map(({ outcome }) => outcome)).toEqual([
      'stopped',
      'started',
    ]);
  });

  it('mostra o DNS seguro e os interruptores atuais', () => {
    expect(monitor().state()).toMatchObject({
      secureDnsServer: 'https://dns.quad9.net/dns-query',
      filterUpdatesEnabled: true,
      autoUpdateEnabled: false,
    });
  });
});
