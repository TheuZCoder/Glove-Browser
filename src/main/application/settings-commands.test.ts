import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFERENCES, type Preferences } from '../domain/preferences';
import { GloveFailure } from '../domain/glove-failure';
import { BlockerService } from './blocker-service';
import { PermissionService } from './permission-service';
import type { ContentBlocker, Logger, PreferencesRepository } from './ports';
import {
  removeSiteException,
  revokePermission,
  setAppearance,
  setBookmarksBar,
  setForceDarkPages,
  setLessMotion,
  setForgetSitesAfter,
  setArchiveIdleTabsAfter,
  setResourceProfile,
  setRestoreSession,
  setAutoUpdate,
  setProxy,
  setSearchEngine,
  setSecureDns,
  setThirdPartyCookies,
} from './settings-commands';

function setup(save: PreferencesRepository['save'] = () => Promise.resolve()) {
  const logger: Logger = { warn: vi.fn(), error: vi.fn() };
  const engine: ContentBlocker = {
    initialize: () => Promise.resolve({ updatedAt: 0 }),
    setEnabled: vi.fn(),
    onRequestBlocked: vi.fn(),
    update: () => Promise.resolve({ updatedAt: 0 }),
    setExemption: vi.fn(),
  };
  const blocker = new BlockerService(engine, logger, vi.fn());
  blocker.start({ enabled: true, exceptions: ['a.com', 'b.com'], filterUpdatesEnabled: false });
  let stored: Preferences = DEFAULT_PREFERENCES;
  const repository: PreferencesRepository = { load: vi.fn(), save: vi.fn(save) };
  const permissionSave = vi.fn(() => Promise.resolve());
  const permissions = new PermissionService({ save: permissionSave, onChange: vi.fn() });
  permissions.start({ 'meet.test': { camera: 'allow', microphone: 'block' } });
  const publish = vi.fn();
  const deps = {
    blocker,
    permissions,
    publish,
    preferences: repository,
    current: () => stored,
    remember: (next: Preferences) => (stored = next),
    logger,
  };
  return { deps, repository, publish, permissionSave, current: () => stored };
}

describe('configurações (FEAT-008)', () => {
  it('grava o buscador escolhido e avisa as janelas', async () => {
    const { deps, repository, publish, current } = setup();
    await setSearchEngine(deps, 'mojeek');
    expect(current().searchEngine).toBe('mojeek');
    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ searchEngine: 'mojeek' }),
    );
    expect(publish).toHaveBeenCalledOnce();
  });

  it('grava o perfil de recursos e a escolha sobre cookies de terceiros', async () => {
    const { deps, current } = setup();
    await setResourceProfile(deps, 'economy');
    await setThirdPartyCookies(deps, false);
    expect(current()).toMatchObject({ resourceProfile: 'economy', blockThirdPartyCookies: false });
  });

  it('restaurar abas: ligar grava as abas, desligar apaga o arquivo (FEAT-024)', async () => {
    const { deps, current, publish } = setup();
    const session = { flush: vi.fn(), forget: vi.fn() };
    await setRestoreSession(deps, true, session);
    expect(current().restoreSession).toBe(true);
    expect(session.flush).toHaveBeenCalledOnce();
    await setRestoreSession(deps, false, session);
    expect(current().restoreSession).toBe(false);
    expect(session.forget).toHaveBeenCalledOnce();
    expect(publish).toHaveBeenCalledTimes(2);
  });

  it('atualização automática: grava e reagenda as checagens (FEAT-027)', async () => {
    const { deps, current } = setup();
    const updates = { reschedule: vi.fn() };
    await setAutoUpdate(deps, false, updates);
    expect(current().autoUpdate).toBe(false);
    expect(updates.reschedule).toHaveBeenCalledOnce();
  });

  it('a mudança vale na sessão mesmo se a gravação falhar', async () => {
    const { deps, publish, current } = setup(() => Promise.reject(new Error('disco cheio')));
    await expect(setSearchEngine(deps, 'brave')).rejects.toBeInstanceOf(GloveFailure);
    expect(current().searchEngine).toBe('brave');
    expect(publish).toHaveBeenCalledOnce();
  });

  it('religa a proteção num site liberado e grava a lista', async () => {
    const { deps, current } = setup();
    await removeSiteException(deps, 'a.com');
    expect(deps.blocker.snapshot().exceptions).toEqual(['b.com']);
    expect(current().protectionExceptions).toEqual(['b.com']);
  });

  it('esquece uma permissão lembrada e grava (RF-PRM-03)', async () => {
    const { deps, permissionSave } = setup();
    await revokePermission(deps, 'meet.test', 'camera');
    expect(deps.permissions.savedDecisions).toEqual({ 'meet.test': { microphone: 'block' } });
    expect(permissionSave).toHaveBeenCalledWith({ 'meet.test': { microphone: 'block' } });

    // Esquecer o que não existe não grava nada.
    permissionSave.mockClear();
    await revokePermission(deps, 'meet.test', 'camera');
    expect(permissionSave).not.toHaveBeenCalled();
  });
});

describe('barra de favoritos (FEAT-162)', () => {
  it('CA-02: grava, desce as páginas de todas as janelas e avisa as janelas', async () => {
    const { deps, current, publish, repository } = setup();
    const pages = { relayout: vi.fn() };
    await setBookmarksBar(deps, true, pages);
    expect(current().bookmarksBar).toBe(true);
    expect(repository.save).toHaveBeenCalledWith(expect.objectContaining({ bookmarksBar: true }));
    expect(pages.relayout).toHaveBeenCalledOnce();
    expect(publish).toHaveBeenCalledOnce();
  });

  it('vale na hora mesmo se a gravação falhar', async () => {
    const { deps, current } = setup(() => Promise.reject(new Error('disco cheio')));
    const pages = { relayout: vi.fn() };
    await expect(setBookmarksBar(deps, true, pages)).rejects.toThrow();
    expect(current().bookmarksBar).toBe(true);
    expect(pages.relayout).toHaveBeenCalledOnce();
  });
});

describe('aparência (FEAT-065)', () => {
  it('CA-01: grava a aparência, aplica na hora e avisa as janelas', async () => {
    const { deps, current, publish } = setup();
    const theme = { apply: vi.fn() };
    await setAppearance(deps, 'light', theme);
    expect(current().appearance).toBe('light');
    expect(theme.apply).toHaveBeenCalledWith('light');
    expect(publish).toHaveBeenCalledOnce();
  });

  it('aplica mesmo se a gravação falhar: a tela mostra o que vale', async () => {
    const { deps, current } = setup(() => Promise.reject(new Error('disco cheio')));
    const theme = { apply: vi.fn() };
    await expect(setAppearance(deps, 'system', theme)).rejects.toThrow();
    expect(current().appearance).toBe('system');
    expect(theme.apply).toHaveBeenCalledWith('system');
  });

  it('CA-05: escurecer sites só grava; a opção do Chromium vale ao reiniciar', async () => {
    const { deps, current, publish } = setup();
    await setForceDarkPages(deps, true);
    expect(current().forceDarkPages).toBe(true);
    expect(publish).toHaveBeenCalledOnce();
  });

  it('FEAT-107: menos animações só grava; vale ao reiniciar', async () => {
    const { deps, current, publish } = setup();
    await setLessMotion(deps, true);
    expect(current().lessMotion).toBe(true);
    expect(publish).toHaveBeenCalledOnce();
  });
});

describe('abas paradas guardadas ao abrir (FEAT-135)', () => {
  it('CA-06: grava o prazo e avisa as janelas', async () => {
    const { deps, current, publish } = setup();
    await setArchiveIdleTabsAfter(deps, 30);
    expect(current().archiveIdleTabsAfter).toBe(30);
    await setArchiveIdleTabsAfter(deps, null);
    expect(current().archiveIdleTabsAfter).toBeNull();
    expect(publish).toHaveBeenCalledTimes(2);
  });
});

describe('faxina de sites esquecidos (FEAT-108)', () => {
  it('grava o prazo e avisa as janelas', async () => {
    const { deps, current, publish } = setup();
    await setForgetSitesAfter(deps, 7);
    expect(current().forgetSitesAfter).toBe(7);
    await setForgetSitesAfter(deps, null);
    expect(current().forgetSitesAfter).toBeNull();
    expect(publish).toHaveBeenCalledTimes(2);
  });
});

describe('proxy (FEAT-033)', () => {
  const server = { kind: 'socks5', host: ' LocalHost ', port: 9050 } as const;

  it('grava o servidor normalizado, aplica nas sessões e avisa as janelas', async () => {
    const { deps, publish, current } = setup();
    const applyProxy = vi.fn(() => Promise.resolve());
    await setProxy(deps, { server, normalWindows: false, privateWindows: true }, { applyProxy });
    expect(current().proxy).toEqual({
      server: { kind: 'socks5', host: 'localhost', port: 9050 },
      normalWindows: false,
      privateWindows: true,
    });
    expect(applyProxy).toHaveBeenCalledOnce();
    expect(publish).toHaveBeenCalledOnce();
  });

  it.each([
    [{ ...server, host: 'socks5://localhost' }, 'Endereço do proxy inválido'],
    [{ ...server, port: 70000 }, 'A porta do proxy vai de 1 a 65535'],
  ])('CA-05: recusa %o sem gravar nem aplicar', async (bad, message) => {
    const { deps, repository, current } = setup();
    const applyProxy = vi.fn(() => Promise.resolve());
    const saving = setProxy(
      deps,
      { server: bad, normalWindows: true, privateWindows: true },
      { applyProxy },
    );
    await expect(saving).rejects.toThrow(message);
    await expect(saving).rejects.toBeInstanceOf(GloveFailure);
    expect(repository.save).not.toHaveBeenCalled();
    expect(applyProxy).not.toHaveBeenCalled();
    expect(current().proxy.server).toBeNull();
  });

  it('CA-07: remover volta a "sem proxy"', async () => {
    const { deps, current } = setup();
    const applyProxy = vi.fn(() => Promise.resolve());
    await setProxy(deps, { server, normalWindows: true, privateWindows: true }, { applyProxy });
    await setProxy(
      deps,
      { server: null, normalWindows: true, privateWindows: true },
      { applyProxy },
    );
    expect(current().proxy.server).toBeNull();
    expect(applyProxy).toHaveBeenCalledTimes(2);
  });
});

describe('DNS sobre HTTPS (FEAT-040)', () => {
  it('CA-02: grava o provedor, aplica na hora e avisa as janelas', async () => {
    const { deps, publish, current } = setup();
    const apply = vi.fn();
    await setSecureDns(deps, { mode: 'provider', provider: 'quad9' }, { apply });
    expect(current().secureDns).toEqual({ mode: 'provider', provider: 'quad9' });
    expect(apply).toHaveBeenCalledWith({ mode: 'provider', provider: 'quad9' });
    expect(publish).toHaveBeenCalledOnce();
  });

  it('CA-03: grava o endereço próprio sem os espaços', async () => {
    const { deps, current } = setup();
    const apply = vi.fn();
    await setSecureDns(
      deps,
      { mode: 'custom', template: ' https://dns.exemplo.net/q ' },
      { apply },
    );
    expect(current().secureDns).toEqual({ mode: 'custom', template: 'https://dns.exemplo.net/q' });
  });

  it('CA-04: recusa endereço sem HTTPS sem gravar nem aplicar', async () => {
    const { deps, repository, current } = setup();
    const apply = vi.fn();
    const saving = setSecureDns(
      deps,
      { mode: 'custom', template: 'http://dns.exemplo.net/q' },
      { apply },
    );
    await expect(saving).rejects.toBeInstanceOf(GloveFailure);
    expect(repository.save).not.toHaveBeenCalled();
    expect(apply).not.toHaveBeenCalled();
    expect(current().secureDns).toEqual({ mode: 'system' });
  });
});
