/** Tipos de proxy aceitos (FEAT-033, ADR-0006). */
export const PROXY_KINDS = ['socks5', 'http'] as const;
export type ProxyKind = (typeof PROXY_KINDS)[number];

/** Nome de host mais longo que o DNS aceita. */
export const MAX_PROXY_HOST_LENGTH = 253;

export type ProxyServer = { kind: ProxyKind; host: string; port: number };

/**
 * Proxy das janelas (FEAT-033). As janelas normais compartilham uma sessão; cada janela
 * privada tem a sua, e todas seguem `privateWindows`.
 */
export type ProxySettings = {
  /** `null`: sem proxy do Glove; as sessões usam o proxy do sistema. */
  server: ProxyServer | null;
  normalWindows: boolean;
  privateWindows: boolean;
};

export const NO_PROXY: ProxySettings = { server: null, normalWindows: true, privateWindows: true };
