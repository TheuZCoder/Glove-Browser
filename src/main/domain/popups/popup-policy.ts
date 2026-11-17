/**
 * Regras do bloqueio de pop-ups (FEAT-009, RF-NAV-04). Puras: quem chama informa o relógio.
 *
 * Imita a "ativação transitória" do Chromium: um clique ou uma tecla dentro da página libera
 * uma janela nova por alguns segundos, e abrir a janela gasta a liberação.
 */

/** Quanto dura a liberação depois de um gesto; o mesmo prazo do Chromium. */
export const USER_ACTIVATION_MS = 5_000;

/** Quantos pop-ups bloqueados a aba lembra; os mais antigos saem primeiro. */
export const MAX_BLOCKED_POPUPS = 10;

/** Tipos de evento de entrada que contam como gesto do usuário. */
const ACTIVATING_INPUTS: ReadonlySet<string> = new Set([
  'mouseDown',
  'mouseUp',
  'rawKeyDown',
  'keyDown',
  'touchEnd',
  'gestureTap',
  'pointerDown',
  'pointerUp',
]);

/** Teclas que não contam como gesto, como no Chromium (modificadores sozinhos e Esc). */
const NON_ACTIVATING_KEYS: ReadonlySet<string> = new Set([
  'Escape',
  'Esc',
  'Shift',
  'Control',
  'Alt',
  'Meta',
]);

export function isActivatingInput(type: string | undefined, key?: string): boolean {
  if (type === undefined || !ACTIVATING_INPUTS.has(type)) return false;
  return key === undefined || !NON_ACTIVATING_KEYS.has(key);
}

/** Gesto do usuário numa página, consumido pelo primeiro pop-up que ele libera. */
export class UserActivation {
  private lastGestureAt: number | null = null;

  record(now: number): void {
    this.lastGestureAt = now;
  }

  /** Diz se há gesto recente e, se houver, o gasta. */
  consume(now: number): boolean {
    const at = this.lastGestureAt;
    if (at === null || now - at > USER_ACTIVATION_MS || now < at) return false;
    this.lastGestureAt = null;
    return true;
  }
}

/** Lista de pop-ups bloqueados depois de mais um: sem repetir e sem passar do máximo. */
export function rememberBlockedPopup(list: readonly string[], url: string): readonly string[] {
  const next = [...list.filter((item) => item !== url), url];
  return next.slice(-MAX_BLOCKED_POPUPS);
}
