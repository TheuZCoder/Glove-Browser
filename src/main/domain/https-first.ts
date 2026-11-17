/**
 * HTTPS por padrão (FEAT-011, RF-PRV-06): regras puras de quando trocar `http://` por
 * `https://` antes de navegar.
 */

/**
 * Domínios que não existem na internet pública: não há certificado possível para eles, então
 * tentar HTTPS só atrasaria. Inclui os reservados pela RFC 2606/6761 e os de rede local.
 */
const NON_PUBLIC_SUFFIXES = [
  '.localhost',
  '.local',
  '.test',
  '.example',
  '.invalid',
  '.internal',
  '.lan',
  '.home.arpa',
];

const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;

/** Endereço que fica fora do HTTPS por padrão: IP, `localhost`, nome sem ponto ou domínio local. */
export function isExemptFromHttpsUpgrade(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (host === 'localhost' || !host.includes('.')) return true;
  if (IPV4.test(host) || host.startsWith('[')) return true;
  return NON_PUBLIC_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

/**
 * Endereço HTTPS a tentar no lugar de `url`, ou `null` se `url` não é HTTP, é de um endereço
 * local ou o usuário já aceitou HTTP para aquele host (`isHttpAllowed`). A porta é mantida.
 */
export function httpsUpgradeOf(
  url: string,
  isHttpAllowed: (host: string) => boolean,
): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:') return null;
  if (isExemptFromHttpsUpgrade(parsed.hostname) || isHttpAllowed(parsed.hostname)) return null;
  parsed.protocol = 'https:';
  return parsed.toString();
}

/** Hosts em que o usuário aceitou HTTP, só na memória e por janela normal ou privada. */
export class HttpExceptions {
  private readonly hosts = new Set<string>();

  allow(host: string): void {
    this.hosts.add(host.toLowerCase());
  }

  isAllowed(host: string): boolean {
    return this.hosts.has(host.toLowerCase());
  }
}
