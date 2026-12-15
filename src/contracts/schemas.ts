import * as v from 'valibot';
import { MAX_CUSTOM_RULES_LENGTH, MAX_LIST_URL_LENGTH } from './custom-filters';
import { BOOKMARK_SOURCE_IDS, MAX_BOOKMARK_TITLE_LENGTH } from './bookmarks';
import { CLEAR_DATA_PERIODS, MAX_CLEAR_SITE_LENGTH } from './clear-data';
import { MAX_KEEP_SITE_INPUT_LENGTH, MAX_KEEP_SITES } from './clear-on-exit';
import { MAX_HISTORY_QUERY_LENGTH } from './history';
import { MAX_BACKUP_PASSWORD_LENGTH, MIN_BACKUP_PASSWORD_LENGTH } from './backup';
import { FORGET_SITES_CHOICES } from './forgotten-sites';
import { ARCHIVE_IDLE_TABS_CHOICES } from './idle-tabs';
import { MAX_SUGGESTION_QUERY_LENGTH } from './suggestions';
import {
  MAX_SEARCH_SHORTCUT_NAME,
  MAX_SEARCH_SHORTCUT_URL,
  MAX_SEARCH_SHORTCUTS,
} from './search-shortcuts';
import { MAX_ADDRESS_LENGTH, MAX_FIND_TEXT_LENGTH } from './limits';
import type { InvokeChannelName, InvokeInput } from './channels';
import { PERMISSION_ANSWERS, PERMISSION_KINDS } from './permissions';
import { MAX_PROXY_HOST_LENGTH, PROXY_KINDS } from './proxy';
import { MAX_DOH_TEMPLATE_LENGTH, SECURE_DNS_PROVIDER_IDS } from './secure-dns';
import { APPEARANCES, RESOURCE_PROFILES, SEARCH_ENGINE_IDS } from './settings';
import {
  GAMEPAD_CONTROLS,
  GAMEPAD_INPUT_PATTERN,
  MAX_SENSITIVITY,
  MIN_SENSITIVITY,
  type GamepadControl,
} from './virtual-gamepad';

const noInput = v.undefined();
const tabId = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(Number.MAX_SAFE_INTEGER));
/** Uma janela não passa de algumas centenas de abas; a lista inteira cabe com folga. */
const MAX_SAVED_TAB_IDS = 5000;
/** Domínio registrável, como o principal guarda (ver `domain/blocker/site.ts`). */
const site = v.pipe(v.string(), v.maxLength(253), v.regex(/^[a-z0-9.:-]+$/));
const downloadId = tabId;
const bookmarkId = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(1),
  v.maxValue(Number.MAX_SAFE_INTEGER),
);
const bookmarkFolder = v.nullable(bookmarkId);
const bookmarkTitle = v.pipe(v.string(), v.maxLength(MAX_BOOKMARK_TITLE_LENGTH));
/** Ponto da janela onde um menu abre; nenhuma tela passa disto. */
const menuCoordinate = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100_000));
const addressInput = v.pipe(v.string(), v.maxLength(MAX_ADDRESS_LENGTH));
/** Tecla ou botão do mouse; Esc nunca (é a saída do mouse preso). */
const gamepadInput = v.nullable(v.pipe(v.string(), v.regex(GAMEPAD_INPUT_PATTERN)));
/** Teclas repetidas não barram aqui: o principal deixa a repetida só no primeiro controle. */
const virtualGamepadSettings = v.strictObject({
  bindings: v.strictObject(
    Object.fromEntries(GAMEPAD_CONTROLS.map((control) => [control, gamepadInput])) as Record<
      GamepadControl,
      typeof gamepadInput
    >,
  ),
  sensitivity: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(MIN_SENSITIVITY),
    v.maxValue(MAX_SENSITIVITY),
  ),
  invertY: v.boolean(),
});

type InputSchemas = {
  [C in InvokeChannelName]: v.GenericSchema<unknown, InvokeInput<C>>;
};

/** Esquema de entrada de cada canal. O roteador IPC rejeita qualquer payload que não passe aqui. */
export const invokeInputSchemas = {
  'browser:get-state': noInput,
  'browser:toggle-presenting': noInput,
  'browser:toggle-game-mode': noInput,
  'tabs:open': v.optional(addressInput),
  'tabs:open-in-background': addressInput,
  'tabs:activate': tabId,
  'tabs:close': tabId,
  'tabs:move': v.strictObject({
    tabId,
    toIndex: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(Number.MAX_SAFE_INTEGER)),
  }),
  'tabs:navigate': addressInput,
  'tabs:back': noInput,
  'tabs:forward': noInput,
  'tabs:reload': noInput,
  'tabs:stop': noInput,
  'tabs:reset-zoom': noInput,
  'tabs:continue-insecure': noInput,
  'tabs:find': v.strictObject({
    text: v.pipe(v.string(), v.maxLength(MAX_FIND_TEXT_LENGTH)),
    forward: v.boolean(),
  }),
  'tabs:stop-find': noInput,
  'tabs:open-blocked-popup': v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(99)),
  'blocker:toggle': noInput,
  'blocker:toggle-site': noInput,
  'blocker:set-filter-updates': v.boolean(),
  'ui:set-overlay': v.strictObject({ cover: v.boolean(), beside: v.boolean() }),
  'window:open-private': noInput,
  'window:open-tor': noInput,
  'tor:retry': noInput,
  'tor:new-identity': noInput,
  'permissions:answer': v.strictObject({
    promptId: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(Number.MAX_SAFE_INTEGER)),
    answer: v.picklist(PERMISSION_ANSWERS),
  }),
  'protocols:answer': v.strictObject({
    promptId: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(Number.MAX_SAFE_INTEGER)),
    open: v.boolean(),
  }),
  'screen-share:sources': v.pipe(
    v.number(),
    v.integer(),
    v.minValue(1),
    v.maxValue(Number.MAX_SAFE_INTEGER),
  ),
  'screen-share:answer': v.strictObject({
    promptId: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(Number.MAX_SAFE_INTEGER)),
    // O processo principal ainda confere que o id está na lista que ele mesmo mostrou.
    sourceId: v.nullable(v.pipe(v.string(), v.regex(/^(?:screen|window):[\d:-]{1,60}$/))),
    audio: v.boolean(),
  }),
  'permissions:revoke': v.strictObject({ site, kind: v.picklist(PERMISSION_KINDS) }),
  'blocker:remove-exception': site,
  'settings:set-search-engine': v.picklist(SEARCH_ENGINE_IDS),
  'settings:set-resource-profile': v.picklist(RESOURCE_PROFILES),
  'settings:set-third-party-cookies': v.boolean(),
  'settings:set-ask-download-location': v.boolean(),
  'settings:set-quarantine-external-links': v.boolean(),
  'settings:set-spellcheck': v.boolean(),
  'settings:set-battery-saver': v.boolean(),
  'settings:set-restore-session': v.boolean(),
  'settings:set-auto-update': v.boolean(),
  // O domínio confere o endereço; aqui só tipo e tamanho (FEAT-033).
  'settings:set-proxy': v.strictObject({
    server: v.nullable(
      v.strictObject({
        kind: v.picklist(PROXY_KINDS),
        host: v.pipe(v.string(), v.maxLength(MAX_PROXY_HOST_LENGTH + 2)),
        port: v.pipe(v.number(), v.integer()),
      }),
    ),
    normalWindows: v.boolean(),
    privateWindows: v.boolean(),
  }),
  // O domínio confere o endereço próprio; aqui só tipo e tamanho (FEAT-040).
  'settings:set-secure-dns': v.variant('mode', [
    v.strictObject({ mode: v.literal('system') }),
    v.strictObject({ mode: v.literal('provider'), provider: v.picklist(SECURE_DNS_PROVIDER_IDS) }),
    v.strictObject({
      mode: v.literal('custom'),
      template: v.pipe(v.string(), v.maxLength(MAX_DOH_TEMPLATE_LENGTH + 16)),
    }),
  ]),
  // O domínio confere cada site (FEAT-046); aqui só tipo, tamanho e quantidade.
  'settings:set-appearance': v.picklist(APPEARANCES),
  'settings:set-force-dark-pages': v.boolean(),
  'settings:set-less-motion': v.boolean(),
  'settings:set-auto-mini-player': v.boolean(),
  'settings:set-bookmarks-bar': v.boolean(),
  'settings:set-forget-sites-after': v.nullable(v.picklist(FORGET_SITES_CHOICES)),
  'settings:set-archive-idle-tabs-after': v.nullable(v.picklist(ARCHIVE_IDLE_TABS_CHOICES)),
  // O domínio confere cada atalho (FEAT-117); aqui só forma, tamanho e quantidade.
  'settings:set-search-shortcuts': v.pipe(
    v.array(
      v.strictObject({
        keyword: v.pipe(v.string(), v.maxLength(64)),
        name: v.pipe(v.string(), v.maxLength(MAX_SEARCH_SHORTCUT_NAME + 64)),
        url: v.pipe(v.string(), v.maxLength(MAX_SEARCH_SHORTCUT_URL + 64)),
      }),
    ),
    v.maxLength(MAX_SEARCH_SHORTCUTS),
  ),
  'settings:forgotten-sites': noInput,
  'settings:set-clear-on-exit': v.strictObject({
    enabled: v.boolean(),
    keepSites: v.pipe(
      v.array(v.pipe(v.string(), v.maxLength(MAX_KEEP_SITE_INPUT_LENGTH))),
      v.maxLength(MAX_KEEP_SITES),
    ),
  }),
  'downloads:pause': downloadId,
  'downloads:resume': downloadId,
  'downloads:cancel': downloadId,
  'downloads:retry': downloadId,
  'downloads:show-in-folder': downloadId,
  'downloads:clear': noInput,
  'history:search': v.strictObject({
    query: v.pipe(v.string(), v.maxLength(MAX_HISTORY_QUERY_LENGTH)),
    before: v.nullable(
      v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(Number.MAX_SAFE_INTEGER)),
    ),
    site: v.optional(v.nullable(site)),
  }),
  'history:remove': v.pipe(
    v.number(),
    v.integer(),
    v.minValue(1),
    v.maxValue(Number.MAX_SAFE_INTEGER),
  ),
  'history:clear': noInput,
  'history:top-sites': noInput,
  'history:hide-top-site': site,
  'data:clear': v.strictObject({
    period: v.picklist(CLEAR_DATA_PERIODS),
    site: v.nullable(v.pipe(v.string(), v.maxLength(MAX_CLEAR_SITE_LENGTH))),
    history: v.boolean(),
    siteData: v.boolean(),
    cache: v.boolean(),
    permissions: v.boolean(),
  }),
  'bookmarks:list': noInput,
  'bookmarks:bar': noInput,
  'bookmarks:show-folder-menu': v.strictObject({
    id: bookmarkFolder,
    x: menuCoordinate,
    y: menuCoordinate,
  }),
  'bookmarks:toggle': noInput,
  'bookmarks:create-folder': v.strictObject({ parentId: bookmarkFolder, title: bookmarkTitle }),
  'bookmarks:rename': v.strictObject({ id: bookmarkId, title: bookmarkTitle }),
  'bookmarks:move': v.strictObject({ id: bookmarkId, parentId: bookmarkFolder }),
  'bookmarks:remove': bookmarkId,
  'bookmarks:import': noInput,
  'bookmarks:export': noInput,
  // O tamanho mínimo é da UI; aqui só o limite que protege o scrypt (FEAT-111).
  'backup:export': v.strictObject({
    password: v.pipe(
      v.string(),
      v.minLength(MIN_BACKUP_PASSWORD_LENGTH),
      v.maxLength(MAX_BACKUP_PASSWORD_LENGTH),
    ),
  }),
  'sync:status': noInput,
  'sync:enable': v.strictObject({
    password: v.pipe(
      v.string(),
      v.minLength(MIN_BACKUP_PASSWORD_LENGTH),
      v.maxLength(MAX_BACKUP_PASSWORD_LENGTH),
    ),
  }),
  'sync:disable': noInput,
  'sync:now': noInput,
  'backup:import': v.strictObject({
    password: v.pipe(v.string(), v.minLength(1), v.maxLength(MAX_BACKUP_PASSWORD_LENGTH)),
  }),
  'bookmarks:sources': noInput,
  'bookmarks:import-from': v.picklist(BOOKMARK_SOURCE_IDS),
  'suggestions:query': v.pipe(v.string(), v.maxLength(MAX_SUGGESTION_QUERY_LENGTH)),
  'app:about': noInput,
  'filters:get-custom': noInput,
  'filters:set-rules': v.pipe(v.string(), v.maxLength(MAX_CUSTOM_RULES_LENGTH)),
  'filters:add-list': v.pipe(v.string(), v.maxLength(MAX_LIST_URL_LENGTH)),
  'filters:remove-list': v.pipe(v.string(), v.maxLength(MAX_LIST_URL_LENGTH)),
  'tasks:list': noInput,
  'tasks:suspend': v.strictObject({ windowId: tabId, tabId }),
  'tasks:close': v.strictObject({ windowId: tabId, tabId }),
  'tasks:tab-memory': tabId,
  'saved-tabs:save-window': noInput,
  'saved-tabs:list': noInput,
  'saved-tabs:open': v.pipe(v.array(tabId), v.maxLength(MAX_SAVED_TAB_IDS)),
  'saved-tabs:remove': v.pipe(v.array(tabId), v.maxLength(MAX_SAVED_TAB_IDS)),
  'connections:list': noInput,
  'tabs:fossil': noInput,
  'tabs:open-reader': noInput,
  'tabs:release-cpu': noInput,
  'tabs:toggle-network-cut': noInput,
  'tabs:toggle-mute': tabId,
  'tabs:toggle-mini-player': noInput,
  'tabs:show-menu': tabId,
  'links:show-menu': addressInput,
  'address:show-menu': v.strictObject({ hasSelection: v.boolean(), hasText: v.boolean() }),
  'tabs:show-history-menu': v.picklist(['back', 'forward']),
  'tabs:split': tabId,
  'tabs:unsplit': noInput,
  'tabs:drag-split': v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(100_000)),
  'tabs:end-split-drag': noInput,
  'tabs:set-split-ratio': v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(1)),
  'tabs:open-normally': noInput,
  'tabs:release-diet': noInput,
  'blocker:toggle-vault': noInput,
  'settings:remove-vault-site': site,
  'blocker:toggle-scripts': noInput,
  'settings:remove-scripts-off-site': site,
  'blocker:toggle-virtual-gamepad': noInput,
  'blocker:toggle-udp': noInput,
  'settings:remove-udp-site': site,
  'settings:remove-virtual-gamepad-site': site,
  'settings:set-virtual-gamepad': virtualGamepadSettings,
  'insights:trackers': noInput,
  'insights:permission-diary': noInput,
  'settings:remove-cpu-exception': site,
  'settings:forget-fingerprinter': site,
} satisfies InputSchemas;
