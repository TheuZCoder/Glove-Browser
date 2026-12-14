import { EventEmitter } from 'node:events';
import type { Session } from 'electron';
import { describe, expect, it, vi } from 'vitest';
import type { PermissionService } from '../../application/permission-service';
import { installPermissionGate, permissionPolicy } from './permission-gate';

describe('permissionPolicy', () => {
  it.each([
    ['media', ['video'], ['camera']],
    ['media', ['audio'], ['microphone']],
    ['media', ['video', 'audio'], ['camera', 'microphone']],
    ['geolocation', [], ['geolocation']],
    ['notifications', [], ['notifications']],
    ['clipboard-read', [], ['clipboard-read']],
    ['midi', [], ['midi']],
    ['midiSysex', [], ['midi']],
  ])('pergunta por %s %o', (permission, mediaTypes, kinds) => {
    expect(permissionPolicy(permission, mediaTypes)).toEqual(kinds);
  });

  it('libera sem pergunta a cópia com gesto, a tela cheia e o mouse e as teclas presos', () => {
    expect(permissionPolicy('clipboard-sanitized-write', [])).toBe('allow');
    expect(permissionPolicy('fullscreen', [])).toBe('allow');
    expect(permissionPolicy('pointerLock', [])).toBe('allow');
    expect(permissionPolicy('keyboardLock', [])).toBe('allow');
  });

  it('passa compartilhar a tela ao diálogo próprio, só para o documento principal (FEAT-160)', () => {
    expect(permissionPolicy('display-capture', [])).toBe('main-frame');
  });

  it.each(['usb', 'hid', 'serial', 'openExternal', 'nova'])(
    'nega %s, que não tem diálogo',
    (permission) => {
      expect(permissionPolicy(permission, [])).toBe('deny');
    },
  );

  it('nega mídia sem tipo conhecido', () => {
    expect(permissionPolicy('media', [])).toBe('deny');
    expect(permissionPolicy('media', ['unknown'])).toBe('deny');
  });
});

type RequestHandler = (
  contents: FakeContents,
  permission: string,
  callback: (granted: boolean) => void,
  details: { isMainFrame: boolean; requestingUrl: string; mediaTypes?: string[] },
) => void;
type CheckHandler = (
  contents: FakeContents | null,
  permission: string,
  requestingOrigin: string,
  details: { isMainFrame: boolean; requestingUrl?: string; mediaType?: string },
) => boolean;

/** Um `WebContents` falso: só o id e os eventos que o portão escuta. */
class FakeContents extends EventEmitter {
  constructor(readonly id: number) {
    super();
  }
}

function gate() {
  let onRequest: RequestHandler = () => undefined;
  let onCheck: CheckHandler = () => false;
  const session = {
    setPermissionRequestHandler: (handler: RequestHandler) => {
      onRequest = handler;
    },
    setPermissionCheckHandler: (handler: CheckHandler) => {
      onCheck = handler;
    },
  };
  const permissions = {
    request: vi.fn<PermissionService['request']>(() => Promise.resolve(true)),
    isGranted: vi.fn<PermissionService['isGranted']>(() => true),
    resetTab: vi.fn<PermissionService['resetTab']>(),
  };
  // Dublês de fronteira: o portão só usa estes métodos da sessão e do serviço.
  installPermissionGate(
    session as unknown as Session,
    'private',
    permissions as unknown as PermissionService,
  );
  const request = (
    contents: FakeContents,
    permission: string,
    details: Parameters<RequestHandler>[3],
  ) =>
    new Promise<boolean>((resolve) => {
      onRequest(contents, permission, resolve, details);
    });
  return { request, check: onCheck, permissions };
}

const PAGE = 'https://site.example/';

describe('installPermissionGate', () => {
  it('pergunta ao serviço pelo documento principal, com o escopo da sessão', async () => {
    const { request, permissions } = gate();
    const contents = new FakeContents(7);
    await expect(
      request(contents, 'media', { isMainFrame: true, requestingUrl: PAGE, mediaTypes: ['video'] }),
    ).resolves.toBe(true);
    expect(permissions.request).toHaveBeenCalledWith({
      contentsId: 7,
      url: PAGE,
      kinds: ['camera'],
      scope: 'private',
    });
  });

  it('nega o pedido de um iframe sem mostrar diálogo', async () => {
    const { request, permissions } = gate();
    await expect(
      request(new FakeContents(7), 'geolocation', { isMainFrame: false, requestingUrl: PAGE }),
    ).resolves.toBe(false);
    expect(permissions.request).not.toHaveBeenCalled();
  });

  it('libera a cópia com gesto até num iframe e nega o resto sem perguntar', async () => {
    const { request, permissions } = gate();
    const contents = new FakeContents(7);
    await expect(
      request(contents, 'clipboard-sanitized-write', { isMainFrame: false, requestingUrl: PAGE }),
    ).resolves.toBe(true);
    await expect(
      request(contents, 'usb', { isMainFrame: true, requestingUrl: PAGE }),
    ).resolves.toBe(false);
    expect(permissions.request).not.toHaveBeenCalled();
  });

  it('o jogo num iframe prende o mouse sem diálogo (FEAT-149)', async () => {
    const { request, permissions } = gate();
    await expect(
      request(new FakeContents(7), 'pointerLock', { isMainFrame: false, requestingUrl: PAGE }),
    ).resolves.toBe(true);
    expect(permissions.request).not.toHaveBeenCalled();
  });

  it('se o serviço falhar, nega em vez de deixar o pedido pendurado', async () => {
    const { request, permissions } = gate();
    permissions.request.mockRejectedValueOnce(new Error('diálogo fechado'));
    await expect(
      request(new FakeContents(7), 'notifications', { isMainFrame: true, requestingUrl: PAGE }),
    ).resolves.toBe(false);
  });

  it('esquece as permissões "desta vez" ao trocar de página ou fechar a aba', async () => {
    const { request, permissions } = gate();
    const contents = new FakeContents(7);
    await request(contents, 'geolocation', { isMainFrame: true, requestingUrl: PAGE });
    await request(contents, 'notifications', { isMainFrame: true, requestingUrl: PAGE });
    // Escuta uma vez só, mesmo com vários pedidos.
    expect(contents.listenerCount('did-start-navigation')).toBe(1);

    contents.emit('did-start-navigation', { isMainFrame: true, isSameDocument: true });
    contents.emit('did-start-navigation', { isMainFrame: false, isSameDocument: false });
    expect(permissions.resetTab).not.toHaveBeenCalled();
    contents.emit('did-start-navigation', { isMainFrame: true, isSameDocument: false });
    expect(permissions.resetTab).toHaveBeenCalledWith(7);
    contents.emit('destroyed');
    expect(permissions.resetTab).toHaveBeenCalledTimes(2);
  });

  describe('checagem síncrona', () => {
    it('responde pelo serviço só no documento principal', () => {
      const { check, permissions } = gate();
      const contents = new FakeContents(7);
      expect(check(contents, 'geolocation', PAGE, { isMainFrame: true })).toBe(true);
      expect(permissions.isGranted).toHaveBeenCalledWith({
        contentsId: 7,
        url: PAGE,
        kinds: ['geolocation'],
        scope: 'private',
      });
      expect(check(contents, 'geolocation', PAGE, { isMainFrame: false })).toBe(false);
      expect(check(null, 'geolocation', PAGE, { isMainFrame: true })).toBe(false);
    });

    it('usa a URL do pedido quando vem, e o tipo de mídia checado', () => {
      const { check, permissions } = gate();
      check(new FakeContents(7), 'media', PAGE, {
        isMainFrame: true,
        requestingUrl: 'https://site.example/chamada',
        mediaType: 'audio',
      });
      expect(permissions.isGranted).toHaveBeenCalledWith(
        expect.objectContaining({ url: 'https://site.example/chamada', kinds: ['microphone'] }),
      );
    });

    it('nega o que não tem diálogo e libera a cópia com gesto', () => {
      const { check, permissions } = gate();
      const contents = new FakeContents(7);
      expect(check(contents, 'hid', PAGE, { isMainFrame: true })).toBe(false);
      expect(check(contents, 'media', PAGE, { isMainFrame: true })).toBe(false);
      expect(check(null, 'clipboard-sanitized-write', PAGE, { isMainFrame: false })).toBe(true);
      expect(permissions.isGranted).not.toHaveBeenCalled();
    });
  });
});
