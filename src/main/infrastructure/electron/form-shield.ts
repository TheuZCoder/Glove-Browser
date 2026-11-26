import { createHash } from 'node:crypto';
import { join } from 'node:path';
import {
  ipcMain,
  webContents,
  type IpcMainEvent,
  type Session,
  type UploadData,
  type WebContents,
} from 'electron';
import {
  FORM_SHIELD_CHANNELS,
  MAX_FORM_SHIELD_FIELDS,
  MAX_FORM_SHIELD_VALUE,
  type FormShieldField,
} from '../../../contracts/form-shield';
import { MAX_INSPECTED_BODY, type Hasher } from '../../domain/form-shield/form-leak';
import { requestGateOf } from './request-gate';

/** O que o escudo de formulário (FEAT-055) oferece aos adaptadores. */
export type FormShieldPort = {
  typed(contentsId: number, pageUrl: string, fields: readonly FormShieldField[]): void;
  submitted(contentsId: number): void;
  forget(contentsId: number): void;
  inspect(contentsId: number, url: string, body: string): boolean;
};

export const nodeHasher: Hasher = (algorithm, text) =>
  createHash(algorithm).update(text).digest('hex');

/** Gerado pelo electron-vite ao lado do preload da UI (`src/preload/page`). */
const PAGE_SCRIPT_PATH = join(__dirname, '../preload/page.js');

const sessionsWithScript = new WeakSet<Session>();

/** O script das abas (escudo e detector de fingerprinting) roda em toda página da sessão. */
export function installFormShieldScript(session: Session): void {
  if (sessionsWithScript.has(session)) return;
  sessionsWithScript.add(session);
  session.registerPreloadScript({ type: 'frame', filePath: PAGE_SCRIPT_PATH });
}

function isField(value: unknown): value is FormShieldField {
  if (typeof value !== 'object' || value === null) return false;
  const { kind, value: text } = value as Record<string, unknown>;
  return (
    (kind === 'password' || kind === 'text') &&
    typeof text === 'string' &&
    text.length <= MAX_FORM_SHIELD_VALUE
  );
}

/** O que veio da página, conferido; `null` se não tem a forma esperada. */
export function fieldsOf(input: unknown): FormShieldField[] | null {
  if (!Array.isArray(input) || input.length > MAX_FORM_SHIELD_FIELDS) return null;
  return input.every(isField) ? input : null;
}

/** Só o documento principal da aba fala pelo escudo. */
function fromMainFrame(event: IpcMainEvent): boolean {
  return event.senderFrame !== null && event.senderFrame === event.sender.mainFrame;
}

/** Ouve o script das páginas. Uma vez por execução. */
export function listenFormShield(shield: FormShieldPort): void {
  ipcMain.on(FORM_SHIELD_CHANNELS.typed, (event, input: unknown) => {
    const fields = fieldsOf(input);
    if (fields === null || !fromMainFrame(event)) return;
    shield.typed(event.sender.id, event.sender.getURL(), fields);
  });
  ipcMain.on(FORM_SHIELD_CHANNELS.submitted, (event) => {
    if (fromMainFrame(event)) shield.submitted(event.sender.id);
  });
}

/** Endereço e corpo do pedido, como texto, até o limite. */
/** Sem corpo (GET), o Electron não manda `uploadData`, embora o tipo diga que sempre manda. */
export function bodyOf({ uploadData }: { uploadData?: readonly UploadData[] }): string {
  if (!uploadData) return '';
  const parts: Buffer[] = [];
  let size = 0;
  for (const { bytes } of uploadData) {
    if (size >= MAX_INSPECTED_BODY) break;
    const part = bytes.subarray(0, MAX_INSPECTED_BODY - size);
    parts.push(part);
    size += part.length;
  }
  return Buffer.concat(parts).toString('utf8');
}

const followed = new WeakSet<WebContents>();

/**
 * Passa (ou para de passar) os pedidos do conteúdo pelo escudo. Trocar de documento ou fechar
 * esquece o que foi digitado.
 */
export function watchContentsRequests(
  shield: FormShieldPort,
  contentsId: number,
  watching: boolean,
): void {
  const contents = webContents.fromId(contentsId);
  if (!contents || contents.isDestroyed()) return;
  const gate = requestGateOf(contents.session);
  gate.setInspector(
    contentsId,
    watching ? (details) => shield.inspect(contentsId, details.url, bodyOf(details)) : null,
  );
  if (!watching || followed.has(contents)) return;
  followed.add(contents);
  contents.on('did-start-navigation', (details) => {
    if (details.isMainFrame && !details.isSameDocument) shield.forget(contentsId);
  });
  contents.once('destroyed', () => {
    gate.setInspector(contentsId, null);
    shield.forget(contentsId);
  });
}
