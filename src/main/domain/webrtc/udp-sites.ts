/**
 * Chamadas e jogos na nuvem por UDP (FEAT-163, RF-PRV-04). Por padrão o WebRTC só usa UDP por
 * um proxy, o que na prática deixa voz, vídeo e jogo na nuvem em TCP: mais atraso e travadas.
 * Nos sites que o usuário põe na lista, numa janela normal sem proxy, o WebRTC usa UDP pela
 * interface pública: o IP local continua escondido, e o site vê o IP público, como já vê em
 * qualquer pedido HTTP sem proxy.
 */

export type WebRtcPolicy = 'disable_non_proxied_udp' | 'default_public_interface_only';

export const STRICT_WEBRTC_POLICY: WebRtcPolicy = 'disable_non_proxied_udp';

export type WebRtcContext = {
  /** Domínio registrável da página; `null` sem site. */
  site: string | null;
  udpSites: readonly string[];
  /** A sessão das janelas normais: privada e Tor nunca liberam. */
  normalWindow: boolean;
  /** As janelas normais saem por um proxy das configurações (FEAT-033). */
  proxied: boolean;
};

export function webRtcPolicyFor({
  site,
  udpSites,
  normalWindow,
  proxied,
}: WebRtcContext): WebRtcPolicy {
  if (!normalWindow || proxied || site === null) return STRICT_WEBRTC_POLICY;
  return udpSites.includes(site) ? 'default_public_interface_only' : STRICT_WEBRTC_POLICY;
}
