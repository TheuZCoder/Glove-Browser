import { DEFAULT_VIRTUAL_GAMEPAD } from '../../contracts/virtual-gamepad';
import { describe, expect, it, vi } from 'vitest';
import type { BrowserState } from '../../contracts/browser-state';
import { InvokeChannel } from '../../contracts/channels';
import type { Logger } from '../application/ports';
import { GloveFailure } from '../domain/glove-failure';
import {
  isMainFrame,
  registerIpcRouter,
  type IpcHandlers,
  type IpcInvokeEvent,
  type IpcRegistrar,
} from './router';

const UI_FRAME = { processId: 4, routingId: 1 };
const TRUSTED = { sender: { id: 1 }, senderFrame: UI_FRAME };
const UNTRUSTED = { sender: { id: 99 }, senderFrame: UI_FRAME };
/** Um iframe dentro da UI: mesmo remetente, outro quadro. */
const SUBFRAME = { sender: { id: 1 }, senderFrame: { processId: 4, routingId: 7 } };
const GONE_FRAME = { sender: { id: 1 }, senderFrame: null };
const STATE: BrowserState = {
  tabs: [],
  activeTabId: null,
  isPrivate: false,
  blocker: {
    enabled: true,
    ready: true,
    error: null,
    sessionBlocked: { ads: 0, trackers: 0 },
    exceptions: [],
    filters: { updatedAt: null, updatesEnabled: true, updateFailed: false },
  },
  permissionPrompt: null,
  screenSharePrompt: null,
  externalProtocolPrompt: null,
  downloads: [],
  proxied: false,
  tor: null,
  presenting: false,
  gameMode: false,
  split: null,
  bookmarksRevision: 0,
  settings: {
    searchEngine: null,
    resourceProfile: 'balanced',
    blockThirdPartyCookies: true,
    thirdPartyCookiesBlockedNow: true,
    sitePermissions: [],
    askDownloadLocation: true,
    restoreSession: false,
    autoUpdate: true,
    updateStatus: 'unsupported',
    proxy: { server: null, normalWindows: true, privateWindows: true },
    secureDns: { mode: 'system' },
    clearOnExit: { enabled: false, keepSites: [] },
    forgetSitesAfter: 90,
    archiveIdleTabsAfter: null,
    searchShortcuts: [],
    cpuUnlimitedSites: [],
    learnedFingerprinters: [],
    quarantineExternalLinks: true,
    vaultSites: [],
    scriptsOffSites: [],
    virtualGamepadSites: [],
    udpSites: [],
    virtualGamepad: DEFAULT_VIRTUAL_GAMEPAD,
    spellcheck: false,
    spellcheckAvailable: false,
    appearance: 'dark',
    forceDarkPages: false,
    forceDarkPagesNow: false,
    lessMotion: false,
    lessMotionNow: false,
    autoMiniPlayer: true,
    bookmarksBar: false,
    batterySaver: true,
    batterySavingNow: false,
  },
};

function setup(overrides: Partial<IpcHandlers> = {}) {
  const listeners = new Map<string, (event: IpcInvokeEvent, payload: unknown) => unknown>();
  const registrar: IpcRegistrar = {
    handle: (channel, listener) => listeners.set(channel, listener),
  };
  const noop = () => undefined;
  const handlers: IpcHandlers = {
    'browser:get-state': () => STATE,
    'browser:toggle-presenting': noop,
    'browser:toggle-game-mode': noop,
    'tabs:open': vi.fn(noop),
    'tabs:open-in-background': vi.fn(noop),
    'settings:set-bookmarks-bar': noop,
    'bookmarks:bar': () => [],
    'bookmarks:show-folder-menu': noop,
    'address:show-menu': noop,
    'tabs:activate': vi.fn(noop),
    'tabs:close': vi.fn(noop),
    'tabs:move': noop,
    'settings:set-ask-download-location': noop,
    'settings:set-quarantine-external-links': noop,
    'settings:set-spellcheck': noop,
    'settings:set-restore-session': noop,
    'settings:set-auto-update': noop,
    'settings:set-proxy': noop,
    'settings:set-secure-dns': noop,
    'settings:set-clear-on-exit': noop,
    'settings:set-forget-sites-after': noop,
    'settings:set-archive-idle-tabs-after': noop,
    'settings:set-search-shortcuts': noop,
    'settings:forgotten-sites': () => ({ cleanedThisMonth: 0 }),
    'settings:set-appearance': noop,
    'settings:set-force-dark-pages': noop,
    'settings:set-less-motion': noop,
    'settings:set-auto-mini-player': noop,
    'tabs:toggle-mini-player': noop,
    'downloads:pause': noop,
    'downloads:resume': noop,
    'downloads:cancel': noop,
    'downloads:retry': noop,
    'downloads:show-in-folder': noop,
    'downloads:clear': noop,
    'tabs:navigate': vi.fn(() => Promise.resolve(undefined)),
    'tabs:back': noop,
    'tabs:forward': noop,
    'tabs:reload': noop,
    'tabs:stop': noop,
    'tabs:reset-zoom': noop,
    'tabs:continue-insecure': vi.fn(noop),
    'tabs:find': vi.fn(noop),
    'tabs:stop-find': vi.fn(noop),
    'tabs:open-blocked-popup': vi.fn(noop),
    'blocker:toggle': vi.fn(() => Promise.resolve(undefined)),
    'blocker:toggle-site': vi.fn(() => Promise.resolve(undefined)),
    'blocker:set-filter-updates': vi.fn(() => Promise.resolve(undefined)),
    'ui:set-overlay': () => ({ snapshot: null }),
    'window:open-private': vi.fn(noop),
    'window:open-tor': vi.fn(noop),
    'tor:retry': vi.fn(noop),
    'tor:new-identity': vi.fn(noop),
    'permissions:answer': vi.fn(() => Promise.resolve(undefined)),
    'permissions:revoke': vi.fn(() => Promise.resolve(undefined)),
    'protocols:answer': vi.fn(noop),
    'screen-share:sources': () => [],
    'screen-share:answer': vi.fn(noop),
    'blocker:remove-exception': vi.fn(() => Promise.resolve(undefined)),
    'settings:set-search-engine': vi.fn(() => Promise.resolve(undefined)),
    'settings:set-resource-profile': vi.fn(() => Promise.resolve(undefined)),
    'settings:set-third-party-cookies': vi.fn(() => Promise.resolve(undefined)),
    'history:search': vi.fn(() => ({ entries: [], hasMore: false })),
    'history:remove': vi.fn(),
    'history:clear': vi.fn(),
    'history:top-sites': () => [],
    'history:hide-top-site': vi.fn(),
    'data:clear': vi.fn(),
    'bookmarks:list': vi.fn(() => []),
    'suggestions:query': vi.fn(() => []),
    'app:about': vi.fn(() => ({ version: '0.1.0', notices: '' })),
    'filters:get-custom': vi.fn(() => ({ rules: '', ruleCount: 0, lists: [] })),
    'filters:set-rules': vi.fn(() => ({ rules: '', ruleCount: 0, lists: [] })),
    'filters:add-list': vi.fn(() => ({ rules: '', ruleCount: 0, lists: [] })),
    'filters:remove-list': vi.fn(() => ({ rules: '', ruleCount: 0, lists: [] })),
    'tasks:list': vi.fn(() => ({
      tabs: [],
      browser: { memoryKb: 0, cpuPercent: 0 },
      total: { memoryKb: 0, cpuPercent: 0 },
    })),
    'tasks:suspend': vi.fn(),
    'tasks:close': vi.fn(),
    'tasks:tab-memory': () => null,
    'saved-tabs:save-window': () => ({ saved: 0 }),
    'saved-tabs:list': () => [],
    'saved-tabs:open': vi.fn(),
    'saved-tabs:remove': vi.fn(),
    'tabs:fossil': () => null,
    'tabs:open-reader': () => false,
    'tabs:release-cpu': noop,
    'tabs:toggle-network-cut': noop,
    'tabs:toggle-mute': noop,
    'tabs:show-menu': noop,
    'tabs:show-history-menu': noop,
    'links:show-menu': noop,
    'tabs:split': noop,
    'tabs:unsplit': noop,
    'tabs:drag-split': noop,
    'tabs:end-split-drag': noop,
    'tabs:set-split-ratio': noop,
    'settings:set-battery-saver': noop,
    'tabs:open-normally': noop,
    'tabs:release-diet': noop,
    'blocker:toggle-vault': noop,
    'settings:remove-vault-site': noop,
    'blocker:toggle-scripts': noop,
    'settings:remove-scripts-off-site': noop,
    'blocker:toggle-virtual-gamepad': noop,
    'blocker:toggle-udp': noop,
    'settings:remove-udp-site': noop,
    'settings:remove-virtual-gamepad-site': noop,
    'settings:set-virtual-gamepad': noop,
    'insights:trackers': () => ({ since: 0, trackers: [] }),
    'insights:permission-diary': () => ({ since: 0, uses: [] }),
    'settings:remove-cpu-exception': noop,
    'settings:forget-fingerprinter': noop,
    'connections:list': () => ({
      entries: [],
      secureDnsServer: null,
      filterUpdatesEnabled: true,
      autoUpdateEnabled: true,
    }),
    'bookmarks:toggle': vi.fn(),
    'bookmarks:create-folder': vi.fn(),
    'bookmarks:rename': vi.fn(),
    'bookmarks:move': vi.fn(),
    'bookmarks:remove': vi.fn(),
    'bookmarks:import': vi.fn(() => ({ imported: null })),
    'bookmarks:export': vi.fn(() => ({ exported: false })),
    'backup:export': vi.fn(() => ({ exported: false })),
    'backup:import': vi.fn(() => ({ restored: null })),
    'sync:status': vi.fn(() => ({ folder: null, lastSyncAt: null, problem: null })),
    'sync:enable': vi.fn(() => ({ folder: null, lastSyncAt: null, problem: null })),
    'sync:disable': vi.fn(() => ({ folder: null, lastSyncAt: null, problem: null })),
    'sync:now': vi.fn(() => ({ folder: null, lastSyncAt: null, problem: null })),
    'bookmarks:sources': vi.fn(() => []),
    'bookmarks:import-from': vi.fn(() => ({ imported: 0 })),
    ...overrides,
  };
  const logger: Logger = { warn: vi.fn(), error: vi.fn() };
  registerIpcRouter({
    registrar,
    handlers,
    logger,
    isTrustedSender: (s, frame) => s.id === 1 && isMainFrame(frame, UI_FRAME),
  });

  const invoke = (channel: string, event: IpcInvokeEvent, payload?: unknown) => {
    const listener = listeners.get(channel);
    if (!listener) throw new Error(`Canal não registrado: ${channel}`);
    return listener(event, payload);
  };
  return { invoke, handlers, logger, listeners };
}

describe('registerIpcRouter', () => {
  it('registra um handler para cada canal do contrato', () => {
    const { listeners } = setup();
    expect([...listeners.keys()].sort()).toEqual(Object.values(InvokeChannel).sort());
  });

  it('devolve o valor do caso de uso envolvido em Result', async () => {
    const { invoke } = setup();
    await expect(invoke('browser:get-state', TRUSTED)).resolves.toEqual({ ok: true, value: STATE });
  });

  it('recusa remetente não autorizado sem chamar o caso de uso', async () => {
    const { invoke, handlers, logger } = setup();
    await expect(invoke('tabs:close', UNTRUSTED, 1)).resolves.toMatchObject({
      ok: false,
      error: { code: 'UNAUTHORIZED_SENDER' },
    });
    expect(handlers['tabs:close']).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it.each([
    ['um iframe dentro da UI', SUBFRAME],
    ['um quadro que já saiu da página', GONE_FRAME],
  ])('recusa %s, mesmo vindo da janela da UI', async (_name, event) => {
    const { invoke, handlers } = setup();
    await expect(invoke('tabs:close', event, 1)).resolves.toMatchObject({
      ok: false,
      error: { code: 'UNAUTHORIZED_SENDER' },
    });
    expect(handlers['tabs:close']).not.toHaveBeenCalled();
  });

  it('recusa payload inválido sem chamar o caso de uso', async () => {
    const { invoke, handlers } = setup();
    await expect(invoke('tabs:activate', TRUSTED, '1; DROP')).resolves.toMatchObject({
      ok: false,
      error: { code: 'INVALID_INPUT' },
    });
    expect(handlers['tabs:activate']).not.toHaveBeenCalled();
  });

  it('limita a busca no histórico (FEAT-019)', async () => {
    const { invoke, handlers } = setup();
    for (const payload of [
      { query: 'x'.repeat(201), before: null },
      { query: 'gatos', before: -1 },
      { query: 'gatos' },
      { query: 'gatos', before: null, limit: 5000 },
      // FEAT-156: o site vai como o principal guarda, minúsculo e sem esquema.
      { query: '', before: null, site: 'https://a.test/' },
      { query: '', before: null, site: 'A.test' },
      { query: '', before: null, site: 'a'.repeat(254) },
      { query: '', before: null, site: 5 },
    ]) {
      await expect(invoke('history:search', TRUSTED, payload)).resolves.toMatchObject({
        ok: false,
        error: { code: 'INVALID_INPUT' },
      });
    }
    expect(handlers['history:search']).not.toHaveBeenCalled();
    await expect(
      invoke('history:search', TRUSTED, { query: 'gatos', before: null }),
    ).resolves.toMatchObject({
      ok: true,
    });
    await expect(
      invoke('history:search', TRUSTED, { query: '', before: null, site: 'a.test' }),
    ).resolves.toMatchObject({ ok: true });
    await expect(
      invoke('history:search', TRUSTED, { query: '', before: null, site: null }),
    ).resolves.toMatchObject({ ok: true });
  });

  it('valida os pedidos dos favoritos (FEAT-020)', async () => {
    const { invoke, handlers } = setup();
    for (const [channel, payload] of [
      ['bookmarks:create-folder', { parentId: 0, title: 'x' }],
      ['bookmarks:create-folder', { parentId: null, title: 'x'.repeat(301) }],
      ['bookmarks:rename', { id: 1 }],
      ['bookmarks:move', { id: 1, parentId: 2, index: 0 }],
      ['bookmarks:remove', 1.5],
    ] as const) {
      await expect(invoke(channel, TRUSTED, payload)).resolves.toMatchObject({
        ok: false,
        error: { code: 'INVALID_INPUT' },
      });
      expect(handlers[channel]).not.toHaveBeenCalled();
    }
  });

  it('repassa a entrada validada ao caso de uso', async () => {
    const { invoke, handlers } = setup();
    await invoke('tabs:navigate', TRUSTED, 'example.com');
    expect(handlers['tabs:navigate']).toHaveBeenCalledWith('example.com', TRUSTED.sender);
  });

  it('converte GloveFailure no mesmo código de erro', async () => {
    const { invoke } = setup({
      'tabs:open': () => {
        throw new GloveFailure('TAB_LIMIT_REACHED', 'limite');
      },
    });
    await expect(invoke('tabs:open', TRUSTED)).resolves.toEqual({
      ok: false,
      error: { code: 'TAB_LIMIT_REACHED', message: 'limite' },
    });
  });

  it('esconde detalhes de erros inesperados e registra no log', async () => {
    const { invoke, logger } = setup({
      'blocker:toggle': () => Promise.reject(new Error('detalhe interno')),
    });
    const result = await invoke('blocker:toggle', TRUSTED);
    expect(result).toEqual({
      ok: false,
      error: { code: 'INTERNAL', message: 'Erro interno do navegador.' },
    });
    expect(logger.error).toHaveBeenCalledOnce();
  });
});
