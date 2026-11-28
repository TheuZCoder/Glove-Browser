import type { FiltersEngine } from '@ghostery/adblocker-electron';
import { ipcMain, type IpcMainEvent, type IpcMainInvokeEvent, type WebContents } from 'electron';
import { parse } from 'tldts-experimental';
import {
  COSMETIC_CHANNELS,
  MAX_COSMETIC_FEATURES,
  type CosmeticFeatures,
} from '../../../contracts/cosmetic-filters';
import type { Logger } from '../../application/ports';
import { isSafeWebUrl } from '../../domain/navigation';

/** O que a página recebe no início do documento (BUG-004). */
export type PageStart = { styles: string; scripts: string[] };

/** Só a parte do motor que o script cosmético usa. */
export type CosmeticEngine = Pick<FiltersEngine, 'getCosmeticsFilters'>;

type CosmeticQuery = Parameters<FiltersEngine['getCosmeticsFilters']>[0];

function pageOf(url: string): Pick<CosmeticQuery, 'url' | 'hostname' | 'domain'> {
  // Mesma análise de endereço do Ghostery, para as regras casarem igual ao preload dele.
  const { hostname, domain } = parse(url);
  return { url, hostname: hostname ?? '', domain: domain ?? '' };
}

/**
 * Um scriptlet pronto para rodar no escopo global da página junto com os outros. Alguns declaram
 * `class` ou `const` no nível de cima (o `json-edit-xhr-request` declara `class JSONPath`): soltos,
 * o segundo falha com "already been declared" e quebra o YouTube. Dentro de um bloco, cada um tem
 * o seu escopo, e o erro de um não interrompe a página. É o mesmo envelope que o Ghostery usa.
 */
export function isolateScriptlet(script: string): string {
  return `try{${script}\n}catch(error){}`;
}

/**
 * CSS do site e scriptlets para o início do documento; `null` se uma regra desliga a parte
 * cosmética nesta página (ex.: `@@||site^$elemhide`).
 */
export function pageStart(engine: CosmeticEngine, url: string): PageStart | null {
  const { active, styles, scripts } = engine.getCosmeticsFilters({
    ...pageOf(url),
    getBaseRules: true,
    getInjectionRules: true,
    getExtendedRules: false,
    getRulesFromHostname: true,
    getRulesFromDOM: false,
  });
  return active ? { styles, scripts: scripts.map(isolateScriptlet) } : null;
}

/** CSS a mais para os ids, classes e links que apareceram no DOM; nunca scriptlets. */
export function featureStyles(
  engine: CosmeticEngine,
  url: string,
  features: CosmeticFeatures,
): string {
  const { active, styles } = engine.getCosmeticsFilters({
    ...pageOf(url),
    ...features,
    getBaseRules: false,
    getInjectionRules: false,
    getExtendedRules: false,
    getRulesFromHostname: false,
    getRulesFromDOM: true,
  });
  return active ? styles : '';
}

function isTextList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= MAX_COSMETIC_FEATURES &&
    value.every((item) => typeof item === 'string')
  );
}

/** Endereços maiores que isso não são de uma página de verdade. */
export const MAX_COSMETIC_URL_LENGTH = 8192;

/**
 * O endereço que o script da página mandou, conferido (FEAT-070): texto `http(s)` de tamanho
 * razoável, ou `null`. Um processo de página comprometido manda qualquer coisa por este canal.
 */
export function pageUrlOf(url: unknown): string | null {
  if (typeof url !== 'string' || url.length > MAX_COSMETIC_URL_LENGTH) return null;
  return isSafeWebUrl(url) ? url : null;
}

/** O que veio da página, conferido; `null` se não tem a forma esperada. */
export function featuresOf(input: unknown): CosmeticFeatures | null {
  if (typeof input !== 'object' || input === null) return null;
  const { ids, classes, hrefs } = input as Record<string, unknown>;
  return isTextList(ids) && isTextList(classes) && isTextList(hrefs)
    ? { ids, classes, hrefs }
    : null;
}

/**
 * Motor para a página que mandou a mensagem, ou `null` se ela não tem proteção agora (sessão não
 * protegida, bloqueio desligado ou site em exceção). Quem decide é o bloqueador.
 */
export type CosmeticEngineLookup = (
  event: IpcMainEvent | IpcMainInvokeEvent,
  url: string,
) => CosmeticEngine | null;

function insertStyles(sender: WebContents, styles: string): void {
  if (styles !== '') void sender.insertCSS(styles, { cssOrigin: 'user' });
}

function startReply(engineFor: CosmeticEngineLookup, event: IpcMainEvent, input: unknown) {
  const url = pageUrlOf(input);
  if (url === null) return null;
  const engine = engineFor(event, url);
  const start = engine ? pageStart(engine, url) : null;
  if (!start) return null;
  insertStyles(event.sender, start.styles);
  return start.scripts;
}

function onFeatures(
  engineFor: CosmeticEngineLookup,
  event: IpcMainInvokeEvent,
  address: unknown,
  input: unknown,
): void {
  const url = pageUrlOf(address);
  const features = featuresOf(input);
  if (url === null || !features) return;
  const engine = engineFor(event, url);
  if (engine) insertStyles(event.sender, featureStyles(engine, url, features));
}

let channelsOpen = false;

/**
 * Abre os canais do script cosmético uma vez e para sempre. Ficam abertos com o bloqueio
 * desligado (respondem `null`): fechar um canal síncrono com uma página no meio do pedido
 * deixaria essa página parada.
 */
export function openCosmeticChannels(engineFor: CosmeticEngineLookup, logger: Logger): void {
  if (channelsOpen) return;
  channelsOpen = true;
  ipcMain.on(COSMETIC_CHANNELS.start, (event, url: unknown) => {
    // A página fica parada até a resposta: todo caminho responde, inclusive o de erro.
    let reply: string[] | null = null;
    try {
      reply = startReply(engineFor, event, url);
    } catch (error) {
      logger.warn('Glove: filtros cosméticos não aplicados na página.', error);
    }
    event.returnValue = reply;
  });
  ipcMain.handle(COSMETIC_CHANNELS.features, (event, url: unknown, input: unknown) => {
    onFeatures(engineFor, event, url, input);
  });
}
