import { pathToFileURL } from 'node:url';
import { net, protocol, type Session } from 'electron';
import { UI_SCHEME, uiFilePath } from './ui-files';

/**
 * Registra `glove://` antes de o app ficar pronto (RNF-SEG-06). Com o fuse
 * `GrantFileProtocolExtraPrivileges` desligado, `file://` não serve mais a interface.
 */
export function registerUiScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: UI_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ]);
}

/**
 * Serve a pasta da interface só na sessão da UI: as abas usam outras sessões e não alcançam
 * `glove://`. Só arquivos dentro da pasta; o resto é 404.
 */
export function serveUi(session: Session, rendererDirectory: string): void {
  session.protocol.handle(UI_SCHEME, (request) => {
    const file = uiFilePath(rendererDirectory, request.url);
    if (file === null) return new Response(null, { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
}
