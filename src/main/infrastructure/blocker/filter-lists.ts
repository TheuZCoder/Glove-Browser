import { adsAndTrackingLists, fullLists } from '@ghostery/adblocker-electron';

/**
 * Avisos de cookies (RF-ADB-09, FEAT-079): a lista "annoyances-cookies" do uBlock Origin esconde
 * o banner e destrava a rolagem da página, sem clicar em "aceitar". Sem resposta, o site fica sem
 * consentimento. Só ela, e não a "EasyList Cookie": medida em 2026-11-28, o motor cresce 0,33 MB
 * com a do uBlock e mais 1,5 MB com a EasyList, que repete boa parte das mesmas regras.
 */
const COOKIE_NOTICES_LIST = fullLists.find((url) => url.endsWith('/annoyances-cookies.txt'));

if (COOKIE_NOTICES_LIST === undefined) {
  throw new Error('A versão do Ghostery não traz mais a lista de avisos de cookies.');
}

/**
 * As listas do motor principal: anúncios, rastreadores e avisos de cookies.
 * `scripts/build-filter-engines.mjs` monta as mesmas para o instalador.
 */
export const MAIN_FILTER_LISTS: readonly string[] = [...adsAndTrackingLists, COOKIE_NOTICES_LIST];
