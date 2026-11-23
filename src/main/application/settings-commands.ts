import type { PermissionKind } from '../../contracts/permissions';
import type { ResourceProfile, SearchEngineId } from '../../contracts/settings';
import type { BlockerService } from './blocker-service';
import type { PermissionService } from './permission-service';
import type { SessionSaver } from './session-saver';
import type { UpdateService } from './update-service';
import { savePreferences, type PreferencesStore } from './save-preferences';

/**
 * Casos de uso da página de configurações (FEAT-008). Cada um aplica a mudança na hora e grava
 * em disco; se a gravação falhar, a mudança vale nesta sessão e a UI recebe o erro.
 */
export type SettingsDependencies = PreferencesStore & {
  blocker: BlockerService;
  permissions: PermissionService;
  /** Avisa as janelas de que o estado mudou. */
  publish: () => void;
};

export async function setSearchEngine(
  deps: SettingsDependencies,
  searchEngine: SearchEngineId,
): Promise<void> {
  const saving = savePreferences(deps, { searchEngine });
  deps.publish();
  await saving;
}

/** O novo limite vale na próxima conferência de abas (a cada minuto). */
export async function setResourceProfile(
  deps: SettingsDependencies,
  resourceProfile: ResourceProfile,
): Promise<void> {
  const saving = savePreferences(deps, { resourceProfile });
  deps.publish();
  await saving;
}

/** Só grava: a opção do Chromium é lida ao abrir o Glove (ADR-0011). */
export async function setThirdPartyCookies(
  deps: SettingsDependencies,
  blockThirdPartyCookies: boolean,
): Promise<void> {
  const saving = savePreferences(deps, { blockThirdPartyCookies });
  deps.publish();
  await saving;
}

/** Vale para o próximo download. */
export async function setAskDownloadLocation(
  deps: SettingsDependencies,
  askDownloadLocation: boolean,
): Promise<void> {
  const saving = savePreferences(deps, { askDownloadLocation });
  deps.publish();
  await saving;
}

/**
 * Restaurar abas ao iniciar (FEAT-024). Ligar grava as abas de agora; desligar apaga o arquivo
 * na hora, para não ficar lista de sites no disco.
 */
export async function setRestoreSession(
  deps: SettingsDependencies,
  restoreSession: boolean,
  session: Pick<SessionSaver, 'flush' | 'forget'>,
): Promise<void> {
  const saving = savePreferences(deps, { restoreSession });
  if (restoreSession) session.flush();
  else session.forget();
  deps.publish();
  await saving;
}

/** Atualização automática (FEAT-027): desligar para as checagens na hora. */
export async function setAutoUpdate(
  deps: SettingsDependencies,
  autoUpdate: boolean,
  updates: Pick<UpdateService, 'reschedule'>,
): Promise<void> {
  const saving = savePreferences(deps, { autoUpdate });
  updates.reschedule();
  deps.publish();
  await saving;
}

export async function removeSiteException(deps: SettingsDependencies, site: string): Promise<void> {
  const exceptions = deps.blocker.removeException(site);
  await savePreferences(deps, { protectionExceptions: exceptions });
}

export async function revokePermission(
  deps: SettingsDependencies,
  site: string,
  kind: PermissionKind,
): Promise<void> {
  await deps.permissions.revoke(site, kind);
}
