import type { PermissionKind } from '../../contracts/permissions';
import type { ProxySettings } from '../../contracts/proxy';
import type { SecureDnsSettings } from '../../contracts/secure-dns';
import type { ClearOnExitSettings } from '../../contracts/clear-on-exit';
import type { ForgetSitesAfter } from '../../contracts/forgotten-sites';
import type { ArchiveIdleTabsAfter } from '../../contracts/idle-tabs';
import { keepSitesOf } from '../domain/clear-on-exit';
import type { Appearance, ResourceProfile, SearchEngineId } from '../../contracts/settings';
import { GloveFailure } from '../domain/glove-failure';
import { normalizeSearchShortcuts, searchShortcutOf } from '../domain/search-shortcuts';
import { checkProxyServer, type ProxyProblem } from '../domain/proxy';
import { normalizeDohTemplate } from '../domain/secure-dns';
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

/** Economia na bateria (FEAT-080): vale na hora, como trocar de perfil. */
export async function setBatterySaver(
  deps: SettingsDependencies,
  batterySaver: boolean,
): Promise<void> {
  const saving = savePreferences(deps, { batterySaver });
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
 * Aparência (FEAT-065): aplica na hora, na interface e nos sites abertos, mesmo que a gravação
 * falhe. O que a tela mostra é o que vale.
 */
export async function setAppearance(
  deps: SettingsDependencies,
  appearance: Appearance,
  theme: { apply: (appearance: Appearance) => void },
): Promise<void> {
  const saving = savePreferences(deps, { appearance });
  theme.apply(appearance);
  deps.publish();
  await saving;
}

/** Só grava: a opção do Chromium é lida ao abrir o Glove (FEAT-065). */
export async function setForceDarkPages(
  deps: SettingsDependencies,
  forceDarkPages: boolean,
): Promise<void> {
  const saving = savePreferences(deps, { forceDarkPages });
  deps.publish();
  await saving;
}

/** Só grava: a opção do Chromium é lida ao abrir o Glove (FEAT-107). */
export async function setLessMotion(
  deps: SettingsDependencies,
  lessMotion: boolean,
): Promise<void> {
  const saving = savePreferences(deps, { lessMotion });
  deps.publish();
  await saving;
}

/** Vale na próxima troca de aba ou na próxima vez que a janela minimizar (FEAT-125). */
export async function setAutoMiniPlayer(
  deps: SettingsDependencies,
  autoMiniPlayer: boolean,
): Promise<void> {
  const saving = savePreferences(deps, { autoMiniPlayer });
  deps.publish();
  await saving;
}

/**
 * Barra de favoritos (FEAT-162): vale na hora em todas as janelas, mesmo que a gravação falhe.
 * `relayout` desce (ou sobe) as páginas junto com a barra.
 */
export async function setBookmarksBar(
  deps: SettingsDependencies,
  bookmarksBar: boolean,
  pages: { relayout: () => void },
): Promise<void> {
  const saving = savePreferences(deps, { bookmarksBar });
  pages.relayout();
  deps.publish();
  await saving;
}

/** Vale para o próximo link vindo de outro aplicativo (FEAT-058). */
export async function setQuarantineExternalLinks(
  deps: SettingsDependencies,
  quarantineExternalLinks: boolean,
): Promise<void> {
  const saving = savePreferences(deps, { quarantineExternalLinks });
  deps.publish();
  await saving;
}

/** Liga ou desliga o corretor em toda sessão aberta, na hora (FEAT-099). */
export async function setSpellcheck(
  deps: SettingsDependencies,
  spellcheck: boolean,
  { apply }: { apply: () => void },
): Promise<void> {
  const saving = savePreferences(deps, { spellcheck });
  apply();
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

const PROXY_PROBLEMS: Record<ProxyProblem, string> = {
  host: 'Endereço do proxy inválido. Use só o nome ou o IP, sem "http://" e sem a porta.',
  port: 'A porta do proxy vai de 1 a 65535.',
};

/**
 * Proxy das janelas (FEAT-033). Recusa o endereço inválido sem gravar nada. Aplica nas sessões
 * abertas mesmo que a gravação falhe: o que a tela mostra é o que vale.
 */
export async function setProxy(
  deps: SettingsDependencies,
  input: ProxySettings,
  sessions: { applyProxy: () => Promise<void> },
): Promise<void> {
  let server = null;
  if (input.server) {
    const checked = checkProxyServer(input.server);
    if (!checked.ok) throw new GloveFailure('INVALID_INPUT', PROXY_PROBLEMS[checked.problem]);
    server = checked.server;
  }
  const saving = savePreferences(deps, { proxy: { ...input, server } });
  try {
    await sessions.applyProxy();
  } finally {
    deps.publish();
  }
  await saving;
}

/**
 * DNS sobre HTTPS (FEAT-040). Recusa o endereço próprio inválido sem gravar nada. Vale na hora
 * para todas as janelas, mesmo que a gravação falhe.
 */
export async function setSecureDns(
  deps: SettingsDependencies,
  input: SecureDnsSettings,
  resolver: { apply: (settings: SecureDnsSettings) => void },
): Promise<void> {
  let secureDns = input;
  if (input.mode === 'custom') {
    const template = normalizeDohTemplate(input.template);
    if (template === null) {
      throw new GloveFailure(
        'INVALID_INPUT',
        'Endereço do servidor inválido. Use um endereço https://, sem usuário nem senha.',
      );
    }
    secureDns = { mode: 'custom', template };
  }
  const saving = savePreferences(deps, { secureDns });
  try {
    resolver.apply(secureDns);
  } finally {
    deps.publish();
  }
  await saving;
}

/**
 * Limpar ao sair (FEAT-046, D-20). Recusa a lista com algo que não é site, sem gravar nada. A
 * limpeza em si acontece ao fechar o Glove.
 */
export async function setClearOnExit(
  deps: SettingsDependencies,
  input: ClearOnExitSettings,
): Promise<void> {
  const keepSites = keepSitesOf(input.keepSites);
  if (keepSites === null) {
    throw new GloveFailure('INVALID_INPUT', 'Algum site da lista não é um endereço válido.');
  }
  const saving = savePreferences(deps, { clearOnExit: { enabled: input.enabled, keepSites } });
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

/** A faxina lê o prazo a cada volta, uma vez por dia (FEAT-108). */
export async function setForgetSitesAfter(
  deps: SettingsDependencies,
  forgetSitesAfter: ForgetSitesAfter,
): Promise<void> {
  const saving = savePreferences(deps, { forgetSitesAfter });
  deps.publish();
  await saving;
}

/** O prazo só vale na próxima abertura do Glove: é quando as abas restauradas são conferidas (FEAT-135). */
export async function setArchiveIdleTabsAfter(
  deps: SettingsDependencies,
  archiveIdleTabsAfter: ArchiveIdleTabsAfter,
): Promise<void> {
  const saving = savePreferences(deps, { archiveIdleTabsAfter });
  deps.publish();
  await saving;
}

/**
 * Atalhos de busca do usuário (FEAT-117): a lista inteira de uma vez. Um atalho inválido ou uma
 * palavra repetida recusa tudo, com a mensagem para a UI.
 */
export async function setSearchShortcuts(
  deps: SettingsDependencies,
  shortcuts: readonly unknown[],
): Promise<void> {
  const checked = shortcuts.map(searchShortcutOf);
  if (checked.some((shortcut) => shortcut === null)) {
    throw new GloveFailure(
      'INVALID_INPUT',
      'O atalho precisa de uma palavra (letras e números), um nome e um endereço http(s) com %s.',
    );
  }
  const searchShortcuts = normalizeSearchShortcuts(checked);
  if (searchShortcuts.length !== checked.length) {
    throw new GloveFailure('INVALID_INPUT', 'Já existe um atalho com essa palavra.');
  }
  const saving = savePreferences(deps, { searchShortcuts });
  deps.publish();
  await saving;
}
