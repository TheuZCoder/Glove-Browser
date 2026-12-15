import type { ProxyConfig, Session } from 'electron';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PermissionService } from '../application/permission-service';
import type { ProtectionScope } from '../application/ports';
import {
  BROWSING_PARTITION,
  BrowsingSessions,
  type BrowsingSessionsOptions,
} from './browsing-sessions';

/** Uma sessão falsa do Electron com o que o endurecimento, o portão e o proxy usam. */
function fakeSession(partition: string) {
  return {
    partition,
    getUserAgent: () => 'Mozilla/5.0 Chrome/140.0.1.2 Electron/45.4.1',
    setUserAgent: vi.fn(),
    setPermissionRequestHandler: vi.fn(),
    setPermissionCheckHandler: vi.fn(),
    setDevicePermissionHandler: vi.fn(),
    setSpellCheckerEnabled: vi.fn(),
    setSpellCheckerLanguages: vi.fn(),
    registerPreloadScript: vi.fn(() => 'escudo'),
    webRequest: { onBeforeSendHeaders: vi.fn() },
    setProxy: vi.fn<(config: ProxyConfig) => Promise<void>>(() => Promise.resolve()),
    closeAllConnections: vi.fn(() => Promise.resolve()),
    on: vi.fn(),
    clearStorageData: vi.fn(() => Promise.resolve()),
    clearCache: vi.fn(() => Promise.resolve()),
    clearAuthCache: vi.fn(() => Promise.resolve()),
    clearHostResolverCache: vi.fn(() => Promise.resolve()),
  };
}
type FakeSession = ReturnType<typeof fakeSession>;

const sessions = new Map<string, FakeSession>();

vi.mock('electron', () => ({
  session: {
    fromPartition: (partition: string) => {
      let existing = sessions.get(partition);
      if (!existing) {
        existing = fakeSession(partition);
        sessions.set(partition, existing);
      }
      return existing;
    },
  },
  shell: {},
  ipcMain: { on: vi.fn() },
  webContents: { fromId: vi.fn(), getAllWebContents: () => [] },
}));

const asFake = (target: Session) => target as unknown as FakeSession;

async function flush(): Promise<void> {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
}

function setup(overrides: Partial<BrowsingSessionsOptions> = {}) {
  const contentBlocker = { addSession: vi.fn(), removeSession: vi.fn() };
  const logger = { warn: vi.fn(), error: vi.fn() };
  const torService = { acquire: vi.fn(() => Promise.resolve(9150)) };
  const rules: Record<ProtectionScope, string | null> = { normal: null, private: null };
  const browsing = new BrowsingSessions({
    appName: 'glove-browser',
    contentBlocker,
    // O portão só guarda a referência; nenhum pedido de permissão acontece aqui.
    permissions: {} as unknown as PermissionService,
    torService,
    proxyRules: (scope) => rules[scope],
    fallbackProxy: () => ({ mode: 'system' }),
    logger,
    downloads: {
      publish: vi.fn(),
      askWhereToSave: () => false,
      downloadsDirectory: () => '/tmp',
      onDownloadFromPage: vi.fn(),
    },
    ...overrides,
  });
  return { browsing, contentBlocker, logger, torService, rules };
}

describe('BrowsingSessions', () => {
  beforeEach(() => {
    sessions.clear();
  });

  it('as janelas normais dividem uma sessão persistente', () => {
    const { browsing } = setup();
    const first = browsing.prepare('normal', false);
    const second = browsing.prepare('normal', false);
    expect(first.partition).toBe(BROWSING_PARTITION);
    expect(first.target).toBe(second.target);
    // A mesma lista de downloads, ligada ao Electron uma vez só.
    expect(first.downloads).toBe(second.downloads);
    expect(asFake(first.target).on).toHaveBeenCalledOnce();
  });

  it('RF-PRV-02: cada janela privada tem a própria sessão, só em memória', () => {
    const { browsing } = setup();
    const first = browsing.prepare('private', false);
    const second = browsing.prepare('private', false);
    expect(first.partition).not.toBe(second.partition);
    expect(first.target).not.toBe(second.target);
    for (const { partition } of [first, second]) {
      // Sem `persist:`, o Electron não grava a partição no disco.
      expect(partition.startsWith('persist:')).toBe(false);
    }
  });

  it('toda sessão nasce endurecida, com bloqueador e portão antes da primeira página', () => {
    const { browsing, contentBlocker } = setup();
    const { target } = browsing.prepare('private', false);
    const fake = asFake(target);
    expect(fake.setUserAgent).toHaveBeenCalledWith(expect.not.stringMatching(/electron/i));
    expect(fake.setSpellCheckerLanguages).toHaveBeenCalledWith([]);
    expect(contentBlocker.addSession).toHaveBeenCalledWith(target, 'private');
    // Endurecimento (nega tudo) e depois o portão de permissões.
    expect(fake.setPermissionRequestHandler).toHaveBeenCalledTimes(2);
    // Escudo de formulário (FEAT-055) em toda página da sessão.
    const [preload] = fake.registerPreloadScript.mock.calls[0] as unknown as [
      { type: string; filePath: string },
    ];
    expect(preload.type).toBe('frame');
    expect(preload.filePath).toMatch(/page\.js$/);
  });

  it('a navegação espera o proxy do escopo', async () => {
    const { browsing, rules } = setup();
    rules.private = 'socks5://127.0.0.1:1080';
    const { target } = browsing.prepare('private', false);
    await expect(browsing.proxyReady(target)).resolves.toBeUndefined();
    expect(asFake(target).setProxy).toHaveBeenCalledWith(
      expect.objectContaining({ proxyRules: 'socks5://127.0.0.1:1080' }),
    );
  });

  it('proxy que falha deixa a navegação presa e registra sem o endereço', async () => {
    const { browsing, rules, logger } = setup();
    rules.normal = 'http://proxy.secreto.example:3128';
    sessions.set(BROWSING_PARTITION, fakeSession(BROWSING_PARTITION));
    sessions
      .get(BROWSING_PARTITION)
      ?.setProxy.mockRejectedValueOnce(new Error('proxy.secreto.example recusou'));
    const { target } = browsing.prepare('normal', false);
    await expect(browsing.proxyReady(target)).rejects.toThrow();
    expect(logger.error).toHaveBeenCalledOnce();
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain('secreto');
  });

  describe('janela Tor (FEAT-035)', () => {
    it('aponta a sessão para o SOCKS local do tor', async () => {
      const { browsing } = setup();
      const { target, partition } = browsing.prepare('private', true);
      expect(partition.startsWith('persist:')).toBe(false);
      await browsing.proxyReady(target);
      expect(asFake(target).setProxy).toHaveBeenCalledWith({
        mode: 'fixed_servers',
        proxyRules: 'socks5://127.0.0.1:9150',
        proxyBypassRules: '<-loopback>',
      });
    });

    it('sem o tor, nenhuma página sai da janela', async () => {
      const { browsing, torService, logger } = setup();
      torService.acquire.mockRejectedValueOnce(new Error('sem porta'));
      const { target } = browsing.prepare('private', true);
      await expect(browsing.proxyReady(target)).rejects.toThrow('sem porta');
      expect(asFake(target).setProxy).not.toHaveBeenCalled();
      expect(logger.error).toHaveBeenCalledOnce();
    });

    it('não segue o proxy das configurações quando ele muda', async () => {
      const { browsing, rules } = setup();
      const tor = browsing.prepare('private', true);
      const normal = browsing.prepare('normal', false);
      await flush();
      rules.normal = 'http://127.0.0.1:8080';
      rules.private = 'http://127.0.0.1:8080';
      await browsing.reapplyProxy();
      expect(asFake(tor.target).setProxy).toHaveBeenCalledOnce();
      expect(asFake(normal.target).setProxy).toHaveBeenCalledWith(
        expect.objectContaining({ proxyRules: 'http://127.0.0.1:8080' }),
      );
    });
  });

  describe('fechar a janela privada (RF-PRV-02)', () => {
    it('apaga dados, cache, logins e DNS e solta a sessão do bloqueador', async () => {
      const { browsing, contentBlocker } = setup();
      const { target } = browsing.prepare('private', false);
      browsing.discardPrivate(target);
      await flush();
      const fake = asFake(target);
      expect(fake.clearStorageData).toHaveBeenCalledOnce();
      expect(fake.clearCache).toHaveBeenCalledOnce();
      expect(fake.clearAuthCache).toHaveBeenCalledOnce();
      expect(fake.clearHostResolverCache).toHaveBeenCalledOnce();
      expect(contentBlocker.removeSession).toHaveBeenCalledWith(target);
      expect(browsing.proxyReady(target)).toBeUndefined();
    });

    it('uma falha ao limpar é registrada, sem exceção solta', async () => {
      const { browsing, logger } = setup();
      const { target } = browsing.prepare('private', false);
      asFake(target).clearCache.mockRejectedValueOnce(new Error('ocupado'));
      browsing.discardPrivate(target);
      await flush();
      expect(logger.error).toHaveBeenCalledWith(
        'Glove: falha ao limpar a sessão privada.',
        expect.any(Error),
      );
    });

    it('a próxima janela privada não reaproveita a sessão fechada', () => {
      const { browsing } = setup();
      const closed = browsing.prepare('private', false);
      browsing.discardPrivate(closed.target);
      const reopened = browsing.prepare('private', false);
      expect(reopened.partition).not.toBe(closed.partition);
      expect(reopened.downloads).not.toBe(closed.downloads);
    });
  });
});
