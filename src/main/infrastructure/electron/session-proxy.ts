import type { CommandLine, ProxyConfig, Session } from 'electron';

/** Sessões em que o Glove pôs o proxy dele; as outras seguem o padrão do Chromium. */
const withGloveProxy = new WeakSet<Session>();

/**
 * O proxy de antes do Glove: o da linha de comando (`--no-proxy-server`, `--proxy-server`) ou o
 * do sistema. É para onde a sessão volta quando o usuário remove o proxy.
 */
export function defaultProxyConfig(commandLine: CommandLine): ProxyConfig {
  if (commandLine.hasSwitch('no-proxy-server')) return { mode: 'direct' };
  const server = commandLine.getSwitchValue('proxy-server');
  if (server) {
    return {
      mode: 'fixed_servers',
      proxyRules: server,
      proxyBypassRules: commandLine.getSwitchValue('proxy-bypass-list'),
    };
  }
  return { mode: 'system' };
}

/**
 * Aplica o proxy do Glove numa sessão de navegação (FEAT-033, ADR-0006). Com `rules`, todo
 * pedido sai pelo proxy, inclusive para `localhost` (`<-loopback>` tira a exceção implícita do
 * Chromium), e os nomes são resolvidos por ele. Sem `rules`, uma sessão que nunca teve o proxy
 * fica como está; a que teve volta a `fallback`. As conexões abertas são fechadas para que nada
 * continue pelo caminho anterior.
 */
export async function applySessionProxy(
  session: Session,
  rules: string | null,
  fallback: ProxyConfig,
): Promise<void> {
  if (rules === null) {
    if (!withGloveProxy.has(session)) return;
    await session.setProxy(fallback);
    withGloveProxy.delete(session);
  } else {
    await session.setProxy({
      mode: 'fixed_servers',
      proxyRules: rules,
      proxyBypassRules: '<-loopback>',
    });
    withGloveProxy.add(session);
  }
  await session.closeAllConnections();
}
