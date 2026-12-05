import { isRecord } from '../../../contracts/guards';
import { MAX_ADDRESS_LENGTH } from '../../../contracts/limits';

export const SAVED_SESSION_VERSION = 1;
/** Mais do que isso não volta: um arquivo adulterado não abre centenas de janelas. */
export const MAX_SAVED_WINDOWS = 10;
export const MAX_SAVED_TABS = 30;
const MAX_TITLE_LENGTH = 300;
const DAY_MS = 86_400_000;
/** Dia 1.000.000 é o ano 4707: acima disso o arquivo foi adulterado e a data é ignorada. */
const MAX_DAY = 1_000_000;

/**
 * `pinned` só aparece na aba fixada (FEAT-090). `usedOn` é o dia (desde 1970, UTC) em que a aba
 * esteve na frente pela última vez (FEAT-135); em dias, para a sessão não regravar a cada troca
 * de aba. Arquivos antigos, sem esses campos, continuam valendo.
 */
export type SavedTab = { url: string; title: string; pinned?: true; usedOn?: number };
/** Abas de uma janela normal e qual estava na frente. */
export type SavedWindow = { tabs: SavedTab[]; active: number };
export type SavedSession = { version: typeof SAVED_SESSION_VERSION; windows: SavedWindow[] };

function isWebAddress(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= MAX_ADDRESS_LENGTH &&
    /^https?:\/\//i.test(value) &&
    URL.canParse(value)
  );
}

function parseTab(raw: unknown): SavedTab | null {
  if (!isRecord(raw)) return null;
  const { url, title, pinned, usedOn } = raw;
  if (!isWebAddress(url)) return null;
  const tab: SavedTab = {
    url,
    title: typeof title === 'string' ? title.slice(0, MAX_TITLE_LENGTH) : '',
  };
  if (pinned === true) tab.pinned = true;
  if (isDay(usedOn)) tab.usedOn = usedOn;
  return tab;
}

function isDay(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_DAY;
}

/** O dia (desde 1970, UTC) de um instante em ms. */
export function dayOf(time: number): number {
  return Math.floor(time / DAY_MS);
}

/** O começo do dia gravado, em ms: a aba restaurada volta com a data que tinha. */
export function startOfDay(day: number): number {
  return day * DAY_MS;
}

function parseWindow(raw: unknown): SavedWindow | null {
  if (!isRecord(raw)) return null;
  const { tabs, active } = raw;
  if (!Array.isArray(tabs)) return null;
  const valid = tabs
    .slice(0, MAX_SAVED_TABS)
    .map(parseTab)
    .filter((tab): tab is SavedTab => tab !== null);
  if (valid.length === 0) return null;
  const index = typeof active === 'number' && Number.isInteger(active) ? active : 0;
  return { tabs: valid, active: Math.min(Math.max(index, 0), valid.length - 1) };
}

/**
 * Lê a sessão salva (FEAT-024). Só endereços http(s) voltam; o que estiver estragado é
 * descartado, e um arquivo ilegível vira "nenhuma janela".
 */
export function parseSavedSession(raw: unknown): SavedWindow[] {
  if (!isRecord(raw)) return [];
  const { version, windows } = raw;
  if (version !== SAVED_SESSION_VERSION || !Array.isArray(windows)) return [];
  return windows
    .slice(0, MAX_SAVED_WINDOWS)
    .map(parseWindow)
    .filter((window): window is SavedWindow => window !== null);
}

/** Só as abas com página web; a aba da frente segue a mesma página, ou a mais próxima. */
export function savedWindowOf(
  tabs: readonly {
    url: string;
    title: string;
    isNewTab: boolean;
    active: boolean;
    pinned: boolean;
    /** Quando a aba esteve na frente pela última vez (ms); a da frente passa a hora de agora. */
    usedAt: number;
  }[],
): SavedWindow | null {
  let active = 0;
  const saved: SavedTab[] = [];
  for (const tab of tabs) {
    if (tab.active) active = saved.length;
    if (tab.isNewTab || !isWebAddress(tab.url)) continue;
    const page: SavedTab = { url: tab.url, title: tab.title.slice(0, MAX_TITLE_LENGTH) };
    if (tab.pinned) page.pinned = true;
    page.usedOn = dayOf(tab.usedAt);
    saved.push(page);
  }
  if (saved.length === 0) return null;
  return { tabs: saved.slice(0, MAX_SAVED_TABS), active: Math.min(active, saved.length - 1) };
}
