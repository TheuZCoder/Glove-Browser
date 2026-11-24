type ContentSecurityPolicyOptions = { development: boolean };

const DEV_SERVER_ORIGIN = 'http://127.0.0.1:5173';
const DEV_SERVER_SOCKET = 'ws://127.0.0.1:5173';

/**
 * CSP da interface do navegador (RNF-SEG-04).
 * Em produção não há `unsafe-inline` em `script-src`. No desenvolvimento, o React Refresh
 * injeta um script inline e o HMR abre um WebSocket local; essas exceções nunca chegam ao build.
 */
export function buildContentSecurityPolicy({ development }: ContentSecurityPolicyOptions): string {
  const scriptSources = development ? ["'self'", "'unsafe-inline'", DEV_SERVER_ORIGIN] : ["'self'"];
  const connectSources = development
    ? ["'self'", DEV_SERVER_ORIGIN, DEV_SERVER_SOCKET]
    : ["'self'"];

  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': scriptSources,
    // Estilos inline ficam permitidos: não executam código e simplificam o CSS do React.
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:'],
    'font-src': ["'self'"],
    'connect-src': connectSources,
    'object-src': ["'none'"],
    'base-uri': ["'none'"],
    'form-action': ["'none'"],
    'frame-ancestors': ["'none'"],
  };

  return Object.entries(directives)
    .map(([directive, sources]) => `${directive} ${sources.join(' ')}`)
    .join('; ');
}
