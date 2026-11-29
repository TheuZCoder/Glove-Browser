import { app } from 'electron';
import type { SecureDnsSettings } from '../../../contracts/secure-dns';
import { hostResolverOptions } from '../../domain/secure-dns';

/**
 * DNS sobre HTTPS (FEAT-040). Vale para o processo inteiro, na hora. Janelas com proxy ou Tor
 * não resolvem nomes localmente: o proxy resolve, então o DoH não entra nelas.
 */
export function applySecureDns(settings: SecureDnsSettings): void {
  app.configureHostResolver(hostResolverOptions(settings));
}
