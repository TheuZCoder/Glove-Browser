/// <reference lib="dom" />
import type { GamepadBindings, VirtualGamepadSettings } from '../../../contracts/virtual-gamepad';

/*
 * Controle virtual (FEAT-152), no mundo da página. O texto é montado aqui, no processo
 * principal, e só vai às abas dos sites ligados: as outras não carregam nem o código (medido:
 * dentro do script das abas, custava ~0,25 MB por aba). O script das abas roda o texto com
 * `webFrame.executeJavaScript`: **cada função precisa ser fechada**, sem usar nada do módulo; as
 * que dependem de outras as recebem por parâmetro.
 */

/** Textos do aviso na página; vêm de fora porque estas funções vão como texto. */
export type VirtualGamepadTexts = { notice: string; dismiss: string };

/** O movimento do mouse acumulado vira inclinação do analógico direito. */
export type MouseStick = {
  move: (dx: number, dy: number, now: number) => void;
  read: (now: number) => [number, number];
  reset: () => void;
};

/**
 * A velocidade do mouse (px/ms) × sensibilidade vira inclinação, com um mínimo para vencer a
 * zona morta dos jogos. Leituras no mesmo quadro repetem a anterior; parado por 50 ms, centro.
 */
export function createMouseStick(sensitivity: number, invertY: boolean): MouseStick {
  const GAIN = 1 / 60;
  const LIFT = 0.2;
  const IDLE_MS = 50;
  const MIN_READ_MS = 4;
  const state = { dx: 0, dy: 0, lastMove: -Infinity, lastRead: -Infinity, x: 0, y: 0 };
  const tilt = (now: number) => {
    const elapsed = Math.min(Math.max(now - state.lastRead, MIN_READ_MS), IDLE_MS);
    const scale = (sensitivity * GAIN) / elapsed;
    const x = state.dx * scale;
    const y = state.dy * scale * (invertY ? -1 : 1);
    const length = Math.hypot(x, y);
    const amount = Math.min(1, LIFT + (1 - LIFT) * Math.min(length, 1));
    state.x = (x / length) * amount;
    state.y = (y / length) * amount;
    state.dx = 0;
    state.dy = 0;
  };
  return {
    move: (dx, dy, now) => {
      state.dx += dx;
      state.dy += dy;
      state.lastMove = now;
    },
    read: (now) => {
      if (now - state.lastRead >= MIN_READ_MS) {
        if (state.dx !== 0 || state.dy !== 0) tilt(now);
        else if (now - state.lastMove > IDLE_MS) state.x = state.y = 0;
        state.lastRead = now;
      }
      return [state.x, state.y];
    },
    reset: () => {
      state.dx = state.dy = state.x = state.y = 0;
    },
  };
}

/**
 * Uma foto do controle a partir dos controles apertados e do mouse, no formato `standard`.
 * Uma foto nova a cada leitura, como o Chromium faz: o jogo compara com a anterior.
 */
export function gamepadSnapshot(
  held: ReadonlySet<string>,
  mouse: readonly [number, number],
  slot: number,
  now: number,
): Gamepad {
  // A ordem dos botões do mapeamento `standard` (a mesma de `GAMEPAD_BUTTONS`).
  const BUTTONS = 'a b x y lb rb lt rt view menu l3 r3 up down left right guide'.split(' ');
  const axis = (positive: string, negative: string) =>
    (held.has(positive) ? 1 : 0) - (held.has(negative) ? 1 : 0);
  // Diagonal não passa do círculo, como num analógico de verdade.
  const circle = (x: number, y: number) => {
    const length = Math.hypot(x, y);
    return length > 1 ? [x / length, y / length] : [x, y];
  };
  const left = circle(
    axis('leftStickRight', 'leftStickLeft'),
    axis('leftStickDown', 'leftStickUp'),
  );
  const right = circle(
    mouse[0] + axis('rightStickRight', 'rightStickLeft'),
    mouse[1] + axis('rightStickDown', 'rightStickUp'),
  );
  const pad = {
    id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)',
    index: slot,
    connected: true,
    mapping: 'standard',
    timestamp: now,
    axes: [...left, ...right],
    buttons: BUTTONS.map((control) => {
      const pressed = held.has(control);
      return { pressed, touched: pressed, value: pressed ? 1 : 0 };
    }),
    vibrationActuator: null,
  };
  // `instanceof Gamepad` vale; as propriedades próprias vêm antes das do protótipo.
  if (typeof Gamepad === 'function') Object.setPrototypeOf(pad, Gamepad.prototype);
  return pad as unknown as Gamepad;
}

export type Notice = { show: () => void; hide: () => void };

/**
 * O aviso no topo: "Clique para jogar…" prende o mouse; "Agora não" some até a página
 * recarregar. Num shadow root fechado e com estilo por CSSOM (a CSP da página não barra).
 */
export function createNotice(texts: VirtualGamepadTexts, onStart: () => void): Notice {
  let host: HTMLElement | null = null;
  let dismissed = false;
  const button = (text: string, primary: boolean, onClick: () => void) => {
    const element = document.createElement('button');
    element.textContent = text;
    Object.assign(element.style, {
      font: 'inherit',
      color: 'inherit',
      background: primary ? '#2f6fde' : 'transparent',
      border: '1px solid #4a4f59',
      borderRadius: '6px',
      padding: '6px 12px',
      cursor: 'pointer',
    });
    element.addEventListener('click', (event) => {
      event.stopPropagation();
      onClick();
    });
    return element;
  };
  const hide = () => {
    host?.remove();
    host = null;
  };
  const show = () => {
    if (host !== null || dismissed) return;
    // Antes do `<body>` existir, espera por ele.
    const body = document.body as HTMLElement | null;
    if (body === null) {
      document.addEventListener('DOMContentLoaded', show, { once: true });
      return;
    }
    host = document.createElement('glove-virtual-gamepad');
    const bar = document.createElement('div');
    Object.assign(host.style, {
      position: 'fixed',
      top: '12px',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: '2147483647',
    });
    Object.assign(bar.style, {
      display: 'flex',
      gap: '8px',
      padding: '8px',
      borderRadius: '8px',
      background: '#1d1f24',
      color: '#f2f3f5',
      font: '14px system-ui, sans-serif',
      boxShadow: '0 4px 16px rgba(0,0,0,.4)',
    });
    const later = () => {
      dismissed = true;
      hide();
    };
    bar.append(button(texts.notice, true, onStart), button(texts.dismiss, false, later));
    host.attachShadow({ mode: 'closed' }).append(bar);
    body.append(host);
  };
  return { show, hide };
}

/** O que os ouvintes de entrada leem e mudam. */
export type InputTarget = {
  isActive: () => boolean;
  controlOf: (input: string) => string | undefined;
  held: Set<string>;
  onMove: (dx: number, dy: number) => void;
};

/**
 * Teclado e mouse, na captura da janela e antes dos scripts da página: os nossos ouvintes vêm
 * primeiro. Com o controle ativo, entrada que virou controle não chega à página.
 */
export function listenInputs(target: InputTarget): void {
  const consume = (event: Event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const press = (control: string | undefined, down: boolean) => {
    if (control === undefined) return;
    if (down) target.held.add(control);
    else target.held.delete(control);
  };
  const onKey = (event: KeyboardEvent) => {
    const control = target.controlOf(event.code);
    if (!target.isActive() || control === undefined) return;
    consume(event);
    press(control, event.type === 'keydown');
  };
  const onButton = (event: MouseEvent) => {
    if (!target.isActive()) return;
    consume(event);
    press(target.controlOf(`Mouse${String(event.button)}`), event.type === 'mousedown');
  };
  const onMove = (event: MouseEvent) => {
    if (!target.isActive()) return;
    consume(event);
    target.onMove(event.movementX, event.movementY);
  };
  const onOther = (event: Event) => {
    if (target.isActive()) consume(event);
  };
  // Eventos de ponteiro não cancelam os de mouse: só param de propagar.
  const onPointer = (event: Event) => {
    if (target.isActive()) event.stopImmediatePropagation();
  };
  const capture = { capture: true };
  window.addEventListener('keydown', onKey, capture);
  window.addEventListener('keyup', onKey, capture);
  window.addEventListener('mousedown', onButton, capture);
  window.addEventListener('mouseup', onButton, capture);
  window.addEventListener('mousemove', onMove, capture);
  for (const type of ['pointerdown', 'pointerup', 'pointermove']) {
    window.addEventListener(type, onPointer, capture);
  }
  for (const type of ['click', 'auxclick', 'contextmenu']) {
    window.addEventListener(type, onOther, capture);
  }
}

/** As partes acima, passadas por parâmetro porque tudo vai como texto. */
export type VirtualGamepadParts = {
  createMouseStick: typeof createMouseStick;
  gamepadSnapshot: typeof gamepadSnapshot;
  createNotice: typeof createNotice;
  listenInputs: typeof listenInputs;
};

/** Entrada → controle, sem os controles vazios. */
export function inputMap(bindings: GamepadBindings): Map<string, string> {
  const map = new Map<string, string>();
  for (const [control, input] of Object.entries(bindings)) {
    if (input !== null) map.set(input, control);
  }
  return map;
}

/**
 * Monta o controle: `getGamepads()` passa a incluir o virtual depois do primeiro clique no
 * aviso, que aparece na primeira vez que a página pede um controle (é um jogo). Esc solta o
 * mouse (o Chromium garante) e tudo volta a zero; o controle continua "conectado", parado.
 * Um mouse preso pela própria página (jogo que já aceita mouse) não liga o controle.
 */
export function installVirtualGamepad(
  settings: VirtualGamepadSettings,
  texts: VirtualGamepadTexts,
  parts: VirtualGamepadParts,
  controls: ReadonlyMap<string, string>,
): void {
  const held = new Set<string>();
  const mouse = parts.createMouseStick(settings.sensitivity, settings.invertY);
  const realGetGamepads = Navigator.prototype.getGamepads.bind(navigator);
  const state = { requested: false, active: false, polled: false, slot: -1 };
  const lockPointer = () => {
    state.requested = true;
    const root = document.documentElement;
    // Movimento cru, sem a aceleração do sistema, quando o Chromium deixa.
    root.requestPointerLock({ unadjustedMovement: true }).catch(() =>
      root.requestPointerLock().catch(() => {
        state.requested = false;
      }),
    );
  };
  const notice = parts.createNotice(texts, lockPointer);
  const snapshot = () => {
    const now = performance.now();
    return parts.gamepadSnapshot(held, mouse.read(now), state.slot, now);
  };
  const connect = () => {
    const real = Array.from(realGetGamepads());
    const free = real.findIndex((pad) => pad === null);
    state.slot = free === -1 ? real.length : free;
    const event = new Event('gamepadconnected');
    Object.defineProperty(event, 'gamepad', { value: snapshot() });
    window.dispatchEvent(event);
  };
  Navigator.prototype.getGamepads = function getGamepads() {
    const real = realGetGamepads();
    if (state.slot === -1) {
      state.polled = true;
      if (!state.active) notice.show();
      return real;
    }
    const list = Array.from(real);
    while (list.length <= state.slot) list.push(null);
    list[state.slot] = snapshot();
    return list;
  };
  const release = () => {
    held.clear();
    mouse.reset();
  };
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement !== null;
    state.active = locked && state.requested;
    if (state.active) {
      notice.hide();
      if (state.slot === -1) connect();
    } else if (!locked) {
      state.requested = false;
      release();
      if (state.polled) notice.show();
    }
  });
  window.addEventListener('blur', release);
  parts.listenInputs({
    isActive: () => state.active,
    controlOf: (input) => controls.get(input),
    held,
    onMove: (dx, dy) => {
      mouse.move(dx, dy, performance.now());
    },
  });
}

/** O texto que vai para a página: o instalador chamado com as partes e as configurações. */
export function virtualGamepadScript(
  settings: VirtualGamepadSettings,
  texts: VirtualGamepadTexts,
): string {
  // Chaves escritas à mão: o nome de uma função pode mudar na minificação; o de uma chave, não.
  const parts = Object.entries({ createMouseStick, gamepadSnapshot, createNotice, listenInputs })
    .map(([key, part]) => `${key}: ${part.toString()}`)
    .join(', ');
  const controls = JSON.stringify([...inputMap(settings.bindings)]);
  const args = [JSON.stringify(settings), JSON.stringify(texts), `{ ${parts} }`];
  return `(${installVirtualGamepad.toString()})(${args.join(', ')}, new Map(${controls}));`;
}
