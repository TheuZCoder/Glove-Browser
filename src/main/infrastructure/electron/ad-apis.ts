import type { CommandLine } from 'electron';

/**
 * FEAT-113 (RF-PRV-29): as APIs de anúncio do Chromium (Topics, Protected Audience e os quadros
 * cercados que mostram o anúncio vencedor). Conferido no Electron 45.5: sem estas opções,
 * `document.browsingTopics`, `navigator.joinAdInterestGroup`, `runAdAuction` e
 * `HTMLFencedFrameElement` existem nas páginas, e `joinAdInterestGroup` aceita o pedido. Só a
 * combinação inteira tira todas: `InterestGroupStorage` sem `AdInterestGroupAPI` e `Fledge`
 * deixa parte do Protected Audience. O FedCM (`IdentityCredential`) fica: logins usam.
 */
export const AD_API_FEATURES = [
  'BrowsingTopics',
  'InterestGroupStorage',
  'AdInterestGroupAPI',
  'Fledge',
  'FencedFrames',
] as const;

/**
 * Tem de rodar **no primeiro ciclo** do script principal, antes de qualquer `await`: o Electron
 * monta a lista de funções do Chromium logo depois, e uma `--disable-features` posta mais tarde
 * é ignorada sem aviso (conferido: depois de um `setTimeout` de 50 ms, as APIs voltam). O
 * Chromium também guarda só a última `--disable-features`: toda função desligada vai aqui.
 */
export function disableAdApis(commandLine: Pick<CommandLine, 'appendSwitch'>): void {
  commandLine.appendSwitch('disable-features', AD_API_FEATURES.join(','));
}
