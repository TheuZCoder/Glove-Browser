import type { Session } from 'electron';
import { withGlobalPrivacyControl } from '../../domain/global-privacy-control';
import { withCrossSiteReferrer } from '../../domain/referrer';
import { toNeutralUserAgent } from '../../domain/user-agent';

export type SessionHardeningOptions = {
  /** Nomes que o Electron coloca no User-Agent (ex.: `app.getName()`). */
  appNames: readonly string[];
};

/**
 * Proteções aplicadas a TODA sessão de navegação, para que nenhuma nasça desprotegida
 * (spec/02-arquitetura.md §5). O bloqueador é ligado à parte, pelo BlockerService.
 */
export function hardenSession(session: Session, { appNames }: SessionHardeningOptions): void {
  // RF-PRV-05: o User-Agent não revela Electron nem Glove.
  session.setUserAgent(toNeutralUserAgent(session.getUserAgent(), appNames));

  // Permissões sensíveis negadas até existir o diálogo de permissões (RF-PRM-01, Fase 2).
  session.setPermissionRequestHandler((_contents, _permission, callback) => {
    callback(false);
  });
  session.setPermissionCheckHandler(() => false);
  // USB, HID e serial: nenhum aparelho é liberado sem diálogo próprio.
  session.setDevicePermissionHandler(() => false);

  // RF-PRV-08: sem download de dicionários do corretor ortográfico. Desligar o corretor não
  // basta: a sessão já nasce com o idioma do sistema e pede o dicionário ao Google
  // (`redirector.gvt1.com`). Sem idiomas, não há o que baixar (FEAT-039).
  session.setSpellCheckerEnabled(false);
  session.setSpellCheckerLanguages([]);

  // RF-PRV-13: para outro site, o Referer leva só a origem, mesmo que a página peça mais
  // (FEAT-043). RF-PRV-23: todo pedido leva o Global Privacy Control, `Sec-GPC: 1` (FEAT-076).
  // O Electron aceita um ouvinte por evento; o `onBeforeRequest` é do `RequestGate` (FEAT-054).
  session.webRequest.onBeforeSendHeaders((details, callback) => {
    const headers = withCrossSiteReferrer(details.requestHeaders, details.url);
    callback({ requestHeaders: withGlobalPrivacyControl(headers) });
  });
}
