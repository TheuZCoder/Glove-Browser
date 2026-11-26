import type { CommandLine, ProxyConfig, Session } from 'electron';
import { describe, expect, it, vi } from 'vitest';
import { applySessionProxy, defaultProxyConfig } from './session-proxy';

const FALLBACK: ProxyConfig = { mode: 'system' };
const RULES = 'socks5://127.0.0.1:9050';

/** Sessão falsa que registra, em ordem, o que o adaptador pediu a ela. */
function fakeSession() {
  const calls: string[] = [];
  const fake = {
    calls,
    setProxy: vi.fn((config: ProxyConfig) => {
      calls.push(`setProxy:${config.mode ?? ''}`);
      return Promise.resolve();
    }),
    closeAllConnections: vi.fn(() => {
      calls.push('closeAllConnections');
      return Promise.resolve();
    }),
  };
  // Dublê de fronteira: o adaptador só usa estes dois métodos da sessão.
  return { fake, session: fake as unknown as Session };
}

function commandLine(switches: Record<string, string>): CommandLine {
  const fake = {
    hasSwitch: (name: string) => name in switches,
    getSwitchValue: (name: string) => switches[name] ?? '',
  };
  return fake as unknown as CommandLine;
}

describe('defaultProxyConfig', () => {
  it('respeita --no-proxy-server antes de tudo', () => {
    expect(
      defaultProxyConfig(commandLine({ 'no-proxy-server': '', 'proxy-server': 'x:1' })),
    ).toEqual({ mode: 'direct' });
  });

  it('usa o --proxy-server com a lista de exceções', () => {
    expect(
      defaultProxyConfig(
        commandLine({ 'proxy-server': 'http://p.example:8080', 'proxy-bypass-list': '*.lan' }),
      ),
    ).toEqual({
      mode: 'fixed_servers',
      proxyRules: 'http://p.example:8080',
      proxyBypassRules: '*.lan',
    });
  });

  it('sem nada na linha de comando, segue o sistema', () => {
    expect(defaultProxyConfig(commandLine({}))).toEqual({ mode: 'system' });
  });
});

describe('applySessionProxy (FEAT-033)', () => {
  it('põe o proxy sem exceção para localhost e só depois fecha as conexões abertas', async () => {
    const { fake, session } = fakeSession();
    await applySessionProxy(session, RULES, FALLBACK);
    expect(fake.setProxy).toHaveBeenCalledWith({
      mode: 'fixed_servers',
      proxyRules: RULES,
      proxyBypassRules: '<-loopback>',
    });
    // Uma conexão aberta antes do proxy não pode continuar pelo caminho antigo.
    expect(fake.calls).toEqual(['setProxy:fixed_servers', 'closeAllConnections']);
  });

  it('sem regra numa sessão que nunca teve proxy, não mexe em nada', async () => {
    const { fake, session } = fakeSession();
    await applySessionProxy(session, null, FALLBACK);
    expect(fake.calls).toEqual([]);
  });

  it('tirar o proxy volta ao de antes uma vez só', async () => {
    const { fake, session } = fakeSession();
    await applySessionProxy(session, RULES, FALLBACK);
    await applySessionProxy(session, null, FALLBACK);
    expect(fake.setProxy).toHaveBeenLastCalledWith(FALLBACK);
    await applySessionProxy(session, null, FALLBACK);
    expect(fake.calls).toEqual([
      'setProxy:fixed_servers',
      'closeAllConnections',
      'setProxy:system',
      'closeAllConnections',
    ]);
  });

  it('cada sessão guarda o próprio estado', async () => {
    const normal = fakeSession();
    const privateWindow = fakeSession();
    await applySessionProxy(normal.session, RULES, FALLBACK);
    await applySessionProxy(privateWindow.session, null, FALLBACK);
    expect(privateWindow.fake.calls).toEqual([]);
  });

  it('se o Chromium recusa o proxy, a promessa rejeita e as conexões não são fechadas', async () => {
    const { fake, session } = fakeSession();
    fake.setProxy.mockRejectedValueOnce(new Error('regra inválida'));
    await expect(applySessionProxy(session, RULES, FALLBACK)).rejects.toThrow('regra inválida');
    expect(fake.closeAllConnections).not.toHaveBeenCalled();
    // Como o proxy nunca valeu, tirá-lo depois não faz nada.
    await applySessionProxy(session, null, FALLBACK);
    expect(fake.setProxy).toHaveBeenCalledOnce();
  });
});
