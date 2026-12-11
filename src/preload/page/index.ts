/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import { hideCpuCodecs } from './codec-filter';
import { watchBlockedEmbeds } from './embeds';
import { startFingerprintWatch } from './fingerprint';
import { startFormShield } from './form-shield';
import { exposeGlobalPrivacyControl } from './global-privacy-control';
import { watchMiniPlayer } from './mini-player';
import { startVirtualGamepad } from './virtual-gamepad';
import { forgetCrossSiteWindowName } from './window-name';

/**
 * Script das abas (Fase 8): roda em cada documento principal, no mundo isolado, antes dos
 * scripts da página. Escudo de formulário (FEAT-055), detector de fingerprinting (FEAT-057),
 * Global Privacy Control (FEAT-076), `window.name` apagado ao trocar de site (FEAT-114),
 * aviso do modo mini (FEAT-125), incorporados só ao clicar (FEAT-121) e o controle virtual dos
 * sites ligados (FEAT-152). O vídeo pela placa
 * (FEAT-122) vale também nos quadros: o player incorporado do YouTube escolhe o formato dele.
 */
const isWeb = location.protocol === 'https:' || location.protocol === 'http:';
if (isWeb) hideCpuCodecs();

if (window.top === window && isWeb) {
  forgetCrossSiteWindowName();
  startFormShield();
  startFingerprintWatch();
  exposeGlobalPrivacyControl();
  watchMiniPlayer();
  watchBlockedEmbeds();
  startVirtualGamepad();
}
