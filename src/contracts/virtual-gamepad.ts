/**
 * Controle virtual (FEAT-152): teclado e mouse viram um controle de Xbox para a página, só nos
 * sites que o usuário ligou. Este contrato é compartilhado pelo processo principal (que guarda
 * as teclas), pela UI (que as troca) e pelo script das abas (que monta o controle).
 */

/**
 * Os controles, na ordem do mapeamento `standard` da Gamepad API: os 17 primeiros são os
 * botões 0..16; os demais são direções dos analógicos, que também podem ter tecla.
 */
export const GAMEPAD_BUTTONS = [
  'a',
  'b',
  'x',
  'y',
  'lb',
  'rb',
  'lt',
  'rt',
  'view',
  'menu',
  'l3',
  'r3',
  'up',
  'down',
  'left',
  'right',
  'guide',
] as const;

export const GAMEPAD_STICK_DIRECTIONS = [
  'leftStickUp',
  'leftStickDown',
  'leftStickLeft',
  'leftStickRight',
  'rightStickUp',
  'rightStickDown',
  'rightStickLeft',
  'rightStickRight',
] as const;

export const GAMEPAD_CONTROLS = [...GAMEPAD_BUTTONS, ...GAMEPAD_STICK_DIRECTIONS] as const;

export type GamepadControl = (typeof GAMEPAD_CONTROLS)[number];

/**
 * Uma entrada: o `KeyboardEvent.code` da tecla (independe do idioma do teclado) ou `Mouse0`,
 * `Mouse1`, `Mouse2` (botões esquerdo, do meio e direito, como `MouseEvent.button`).
 */
export type GamepadInput = string;

/** Cada controle tem no máximo uma entrada; `null` deixa o controle sem tecla. */
export type GamepadBindings = Readonly<Record<GamepadControl, GamepadInput | null>>;

export type VirtualGamepadSettings = {
  bindings: GamepadBindings;
  /** Quanto o movimento do mouse inclina o analógico direito, de 1 a 100. */
  sensitivity: number;
  /** Mouse para cima olha para baixo, como em simuladores de voo. */
  invertY: boolean;
};

export const MIN_SENSITIVITY = 1;
export const MAX_SENSITIVITY = 100;

/** O padrão das extensões de tiro em primeira pessoa (spec, §5). */
export const DEFAULT_GAMEPAD_BINDINGS: GamepadBindings = {
  a: 'Space',
  b: 'KeyC',
  x: 'KeyR',
  y: 'KeyF',
  lb: 'KeyQ',
  rb: 'KeyE',
  lt: 'Mouse2',
  rt: 'Mouse0',
  view: 'Tab',
  menu: 'Enter',
  l3: 'ShiftLeft',
  r3: 'KeyV',
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  guide: 'KeyG',
  leftStickUp: 'KeyW',
  leftStickDown: 'KeyS',
  leftStickLeft: 'KeyA',
  leftStickRight: 'KeyD',
  rightStickUp: null,
  rightStickDown: null,
  rightStickLeft: null,
  rightStickRight: null,
};

export const DEFAULT_VIRTUAL_GAMEPAD: VirtualGamepadSettings = {
  bindings: DEFAULT_GAMEPAD_BINDINGS,
  sensitivity: 50,
  invertY: false,
};

/**
 * `KeyboardEvent.code` tem só letras e dígitos (o maior hoje tem 20 caracteres); o mouse, só
 * os três botões. Esc fica de fora: é a saída do mouse preso.
 */
export const GAMEPAD_INPUT_PATTERN =
  /^(?!Escape$)(?:Mouse[0-2]|(?!Mouse)[A-Za-z][A-Za-z0-9]{0,31})$/;

export function isGamepadInput(value: unknown): value is GamepadInput {
  return typeof value === 'string' && GAMEPAD_INPUT_PATTERN.test(value);
}

export function isSensitivity(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= MIN_SENSITIVITY &&
    value <= MAX_SENSITIVITY
  );
}

/**
 * O script das abas pergunta, no começo de cada documento principal, se o site tem o controle
 * ligado. Síncrono, porque os ouvintes de teclado têm de vir antes dos da página. A resposta é
 * o script do controle, pronto, ou `null` (o caso de quase todo site: nada é montado).
 */
export const VIRTUAL_GAMEPAD_CHANNELS = {
  start: 'glove-virtual-gamepad:start',
} as const;

/**
 * As teclas depois de dar `input` a `control`. Uma entrada vale para um controle só: quem a
 * tinha antes fica sem tecla.
 */
export function withBinding(
  bindings: GamepadBindings,
  control: GamepadControl,
  input: GamepadInput | null,
): GamepadBindings {
  const next: Record<GamepadControl, GamepadInput | null> = { ...bindings };
  if (input !== null) {
    for (const other of GAMEPAD_CONTROLS) if (next[other] === input) next[other] = null;
  }
  next[control] = input;
  return next;
}
