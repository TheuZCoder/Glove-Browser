import type { Session, WebContents } from 'electron';
import type { PermissionKind } from '../../../contracts/permissions';
import type { PermissionService } from '../../application/permission-service';
import type { ProtectionScope } from '../../application/ports';
import { markPointerLockUsed } from './pointer-lock-use';

/**
 * O que o Glove faz com uma permissão do Chromium: perguntar por estas, liberar, liberar só ao
 * documento principal da aba ou negar.
 */
export type PermissionPolicy = PermissionKind[] | 'allow' | 'main-frame' | 'deny';

/**
 * Traduz o nome de permissão do Electron para as permissões do Glove (RF-PRM-01).
 * - Câmera e microfone chegam juntos como `media`, com os tipos pedidos à parte.
 * - Copiar texto com um gesto do usuário (`clipboard-sanitized-write`) é liberado sem pergunta,
 *   como nos outros navegadores: é o botão "copiar" dos sites.
 * - Tela cheia é liberada sem pergunta, como nos outros navegadores (BUG-006): o Chromium já
 *   exige um gesto do usuário e, num iframe, o atributo `allowfullscreen`; Esc sempre sai.
 * - Prender o mouse (`pointerLock`) e as teclas (`keyboardLock`) também, para jogos no navegador
 *   e na nuvem (FEAT-149). O Chromium exige um gesto do usuário, só prende as teclas em tela
 *   cheia, e Esc sempre solta o mouse e sai da tela cheia. Vale em iframe, porque os sites de
 *   jogos põem o jogo num iframe; um iframe `sandbox` ainda precisa de `allow-pointer-lock`.
 * - Compartilhar a tela (`display-capture`) passa só para o documento principal da aba: quem
 *   pergunta, sempre, é o diálogo de compartilhar a tela (FEAT-160), que também nega no Tor.
 * - Todo o resto é negado, inclusive o que ainda não tem diálogo (USB, HID, serial). Uma
 *   permissão nova do Chromium nasce negada.
 */
export function permissionPolicy(
  permission: string,
  mediaTypes: readonly string[],
): PermissionPolicy {
  if (permission === 'media') return mediaPolicy(mediaTypes);
  if (ALLOWED_WITHOUT_ASKING.has(permission)) return 'allow';
  if (permission === 'display-capture') return 'main-frame';
  const asked = ASKED_PERMISSIONS.get(permission);
  return asked ? [...asked] : 'deny';
}

const ALLOWED_WITHOUT_ASKING: ReadonlySet<string> = new Set([
  'clipboard-sanitized-write',
  'fullscreen',
  'pointerLock',
  'keyboardLock',
]);

const ASKED_PERMISSIONS: ReadonlyMap<string, readonly PermissionKind[]> = new Map([
  ['geolocation', ['geolocation']],
  ['notifications', ['notifications']],
  ['clipboard-read', ['clipboard-read']],
  ['midi', ['midi']],
  ['midiSysex', ['midi']],
]);

function mediaPolicy(mediaTypes: readonly string[]): PermissionPolicy {
  const kinds: PermissionKind[] = [];
  if (mediaTypes.includes('video')) kinds.push('camera');
  if (mediaTypes.includes('audio')) kinds.push('microphone');
  return kinds.length > 0 ? kinds : 'deny';
}

/**
 * Liga os pedidos de permissão de uma sessão de navegação ao `PermissionService`. Só o
 * documento principal da aba pode pedir: um iframe (anúncio, widget) é sempre negado, para o
 * diálogo nunca mostrar um site diferente do que está na barra de endereço.
 */
export function installPermissionGate(
  session: Session,
  scope: ProtectionScope,
  permissions: PermissionService,
): void {
  const watched = new WeakSet<WebContents>();
  /** Quando a aba troca de página ou fecha, os pedidos e as permissões "desta vez" acabam. */
  const watch = (contents: WebContents) => {
    if (watched.has(contents)) return;
    watched.add(contents);
    const { id } = contents;
    contents.on('did-start-navigation', (details) => {
      if (details.isMainFrame && !details.isSameDocument) permissions.resetTab(id);
    });
    contents.once('destroyed', () => {
      permissions.resetTab(id);
    });
  };

  session.setPermissionRequestHandler((contents, permission, callback, details) => {
    const mediaTypes = 'mediaTypes' in details ? (details.mediaTypes ?? []) : [];
    const policy = permissionPolicy(permission, mediaTypes);
    // O mouse preso conta como jogo para o orçamento de CPU (FEAT-159).
    if (permission === 'pointerLock') markPointerLockUsed(contents);
    if (policy === 'main-frame') {
      callback(details.isMainFrame);
      return;
    }
    if (policy === 'allow' || policy === 'deny' || !details.isMainFrame) {
      callback(policy === 'allow');
      return;
    }
    watch(contents);
    permissions
      .request({ contentsId: contents.id, url: details.requestingUrl, kinds: policy, scope })
      .then(callback, () => {
        callback(false);
      });
  });

  session.setPermissionCheckHandler((contents, permission, requestingOrigin, details) => {
    const mediaTypes = details.mediaType === undefined ? [] : [details.mediaType];
    const policy = permissionPolicy(permission, mediaTypes);
    if (policy === 'allow') return true;
    if (policy === 'main-frame') return details.isMainFrame;
    if (policy === 'deny' || !contents || !details.isMainFrame) return false;
    return permissions.isGranted({
      contentsId: contents.id,
      url: details.requestingUrl ?? requestingOrigin,
      kinds: policy,
      scope,
    });
  });
}
