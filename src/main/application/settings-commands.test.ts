import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFERENCES, type Preferences } from '../domain/preferences';
import { GloveFailure } from '../domain/glove-failure';
import { BlockerService } from './blocker-service';
import { PermissionService } from './permission-service';
import type { ContentBlocker, Logger, PreferencesRepository } from './ports';
import {
  removeSiteException,
  revokePermission,
  setResourceProfile,
  setRestoreSession,
  setAutoUpdate,
  setSearchEngine,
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
