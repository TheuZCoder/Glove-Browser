import { Script } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_GAMEPAD_BINDINGS,
  DEFAULT_VIRTUAL_GAMEPAD,
  GAMEPAD_BUTTONS,
} from '../../../contracts/virtual-gamepad';
import {
  createMouseStick,
  createNotice,
  gamepadSnapshot,
  inputMap,
  installVirtualGamepad,
  listenInputs,
  virtualGamepadScript,
  type Notice,
} from './virtual-gamepad-page';

const TEXTS = { notice: 'Clique', dismiss: 'Agora não' };

describe('analógico direito pelo mouse (CA-06)', () => {
  it('fica no centro sem movimento', () => {
    expect(createMouseStick(50, false).read(100)).toEqual([0, 0]);
  });

  it('inclina para a direita, mais com mais sensibilidade, sem passar de 1', () => {
    const slow = createMouseStick(10, false);
    const fast = createMouseStick(100, false);
    for (const stick of [slow, fast]) {
      stick.read(0);
      stick.move(10, 0, 10);
    }
    const [slowX, slowY] = slow.read(16);
    const [fastX] = fast.read(16);
    expect(slowX).toBeGreaterThanOrEqual(0.2);
    expect(slowY).toBe(0);
    expect(fastX).toBeGreaterThan(slowX);
    expect(fastX).toBeLessThanOrEqual(1);
  });

  it('mouse para cima é analógico para cima; invertido, para baixo', () => {
    const normal = createMouseStick(50, false);
    const inverted = createMouseStick(50, true);
    for (const stick of [normal, inverted]) {
      stick.read(0);
      stick.move(0, -5, 8);
    }
    expect(normal.read(16)[1]).toBeLessThan(0);
    expect(inverted.read(16)[1]).toBeGreaterThan(0);
  });

  it('repete a leitura no mesmo quadro e volta ao centro parado', () => {
    const stick = createMouseStick(50, false);
    stick.read(0);
    stick.move(8, 0, 10);
    const first = stick.read(16);
    expect(stick.read(17)).toEqual(first);
    expect(stick.read(40)).toEqual(first);
    expect(stick.read(100)).toEqual([0, 0]);
  });

  it('reset zera tudo', () => {
    const stick = createMouseStick(50, false);
    stick.read(0);
    stick.move(8, 8, 10);
    stick.reset();
    expect(stick.read(16)).toEqual([0, 0]);
  });
});

describe('foto do controle (CA-05)', () => {
  it('segue o mapeamento standard, com os botões na ordem do contrato', () => {
    const pad = gamepadSnapshot(new Set(['a', 'rt', 'leftStickUp']), [0.5, 0], 1, 42);
    expect(pad).toMatchObject({ index: 1, mapping: 'standard', connected: true, timestamp: 42 });
    expect(pad.buttons).toHaveLength(GAMEPAD_BUTTONS.length);
    expect(pad.buttons[0]).toEqual({ pressed: true, touched: true, value: 1 });
    expect(pad.buttons[7]?.pressed).toBe(true);
    expect(pad.buttons[1]?.pressed).toBe(false);
    expect(pad.axes).toEqual([0, -1, 0.5, 0]);
  });

  it('diagonal do teclado fica no círculo', () => {
    const pad = gamepadSnapshot(new Set(['leftStickUp', 'leftStickRight']), [0, 0], 0, 0);
    expect(Math.hypot(pad.axes[0] ?? 0, pad.axes[1] ?? 0)).toBeCloseTo(1);
  });

  it('a ordem dos botões é a mesma do contrato', () => {
    const all = gamepadSnapshot(new Set(GAMEPAD_BUTTONS), [0, 0], 0, 0);
    expect(all.buttons.every((button) => button.pressed)).toBe(true);
    const onlyGuide = gamepadSnapshot(new Set(['guide']), [0, 0], 0, 0);
    expect(onlyGuide.buttons.findIndex((button) => button.pressed)).toBe(
      GAMEPAD_BUTTONS.indexOf('guide'),
    );
  });
});

/** Um evento de teclado ou mouse que conta se foi barrado. */
function inputEvent(type: string, fields: Record<string, unknown>) {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, fields);
  return event;
}

function stubWindow() {
  const target = new EventTarget();
  vi.stubGlobal('window', target);
  return target;
}

describe('teclado e mouse (CA-05, CA-07)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function setup(active: boolean) {
    const win = stubWindow();
    const held = new Set<string>();
    const moves: number[][] = [];
    listenInputs({
      isActive: () => active,
      controlOf: (input) => inputMap(DEFAULT_GAMEPAD_BINDINGS).get(input),
      held,
      onMove: (dx, dy) => moves.push([dx, dy]),
    });
    // A página registra depois: o script do Glove entra antes dos scripts dela.
    const page = vi.fn();
    win.addEventListener('keydown', page);
    win.addEventListener('mousedown', page);
    const send = (event: Event) => {
      win.dispatchEvent(event);
      return event;
    };
    return { held, moves, page, send };
  }

  it('com o controle ativo, a tecla mapeada vira controle e não chega à página', () => {
    const { held, page, send } = setup(true);
    const event = send(inputEvent('keydown', { code: 'KeyW' }));
    expect(held.has('leftStickUp')).toBe(true);
    expect(event.defaultPrevented).toBe(true);
    expect(page).not.toHaveBeenCalled();
    send(inputEvent('keyup', { code: 'KeyW' }));
    expect(held.has('leftStickUp')).toBe(false);
  });

  it('tecla sem controle passa para a página', () => {
    const { held, page, send } = setup(true);
    send(inputEvent('keydown', { code: 'KeyZ' }));
    expect(held.size).toBe(0);
    expect(page).toHaveBeenCalledOnce();
  });

  it('botões e movimento do mouse viram gatilhos e analógico', () => {
    const { held, moves, send } = setup(true);
    send(inputEvent('mousedown', { button: 0 }));
    send(inputEvent('mousedown', { button: 2 }));
    send(inputEvent('mousemove', { movementX: 3, movementY: -1 }));
    expect([...held]).toEqual(['rt', 'lt']);
    expect(moves).toEqual([[3, -1]]);
    send(inputEvent('mouseup', { button: 0 }));
    expect([...held]).toEqual(['lt']);
  });

  it('com o controle parado, nada é barrado', () => {
    const { held, moves, page, send } = setup(false);
    const key = send(inputEvent('keydown', { code: 'KeyW' }));
    send(inputEvent('mousedown', { button: 0 }));
    send(inputEvent('mousemove', { movementX: 3, movementY: 0 }));
    send(inputEvent('click', {}));
    expect(held.size).toBe(0);
    expect(moves).toEqual([]);
    expect(key.defaultPrevented).toBe(false);
    expect(page).toHaveBeenCalledTimes(2);
  });

  it('com o controle ativo, cliques e ponteiro não chegam à página', () => {
    const { send } = setup(true);
    expect(send(inputEvent('contextmenu', {})).defaultPrevented).toBe(true);
    const pointer = inputEvent('pointerdown', {});
    const page = vi.fn();
    window.addEventListener('pointerdown', page);
    send(pointer);
    expect(page).not.toHaveBeenCalled();
  });
});

/** Um elemento falso, só com o que o aviso usa. */
class FakeElement {
  style: Record<string, string> = {};
  textContent = '';
  children: FakeElement[] = [];
  removed = false;
  private readonly clicks: ((event: { stopPropagation: () => void }) => void)[] = [];
  constructor(readonly tag: string) {}
  append(...children: FakeElement[]) {
    this.children.push(...children);
  }
  attachShadow() {
    return this;
  }
  addEventListener(_type: string, listener: (event: { stopPropagation: () => void }) => void) {
    this.clicks.push(listener);
  }
  click() {
    for (const listener of this.clicks) listener({ stopPropagation: () => undefined });
  }
  remove() {
    this.removed = true;
  }
}

function stubDocument(withBody: boolean) {
  const body = new FakeElement('body');
  const events = new EventTarget();
  const doc = {
    body: withBody ? body : null,
    createElement: (tag: string) => new FakeElement(tag),
    addEventListener: events.addEventListener.bind(events),
  };
  vi.stubGlobal('document', doc);
  return { body, doc, events };
}

describe('aviso na página (CA-03)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('mostra os dois botões; o primeiro prende o mouse, "Agora não" some de vez', () => {
    const { body } = stubDocument(true);
    const onStart = vi.fn();
    const notice = createNotice(TEXTS, onStart);
    notice.show();
    notice.show();
    expect(body.children).toHaveLength(1);
    const host = body.children[0];
    const [go, later] = host?.children[0]?.children ?? [];
    expect(go?.textContent).toBe('Clique');
    go?.click();
    expect(onStart).toHaveBeenCalledOnce();
    later?.click();
    expect(host?.removed).toBe(true);
    notice.show();
    expect(body.children).toHaveLength(1);
  });

  it('antes do body existir, espera o DOM', () => {
    const { body, doc, events } = stubDocument(false);
    const notice = createNotice(TEXTS, vi.fn());
    notice.show();
    expect(body.children).toHaveLength(0);
    doc.body = body;
    events.dispatchEvent(new Event('DOMContentLoaded'));
    expect(body.children).toHaveLength(1);
    notice.hide();
    expect(body.children[0]?.removed).toBe(true);
  });
});

describe('instalação na página (CA-04, CA-07)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function install() {
    const win = stubWindow();
    const docEvents = new EventTarget();
    const lock = { element: null as object | null };
    const requestPointerLock = vi.fn(() => Promise.resolve());
    vi.stubGlobal('document', {
      documentElement: { requestPointerLock },
      get pointerLockElement() {
        return lock.element;
      },
      addEventListener: docEvents.addEventListener.bind(docEvents),
    });
    class FakeNavigator {
      getGamepads(): (Gamepad | null)[] {
        return [null, null, null, null];
      }
    }
    const nav = new FakeNavigator();
    vi.stubGlobal('Navigator', FakeNavigator);
    vi.stubGlobal('navigator', nav);
    const notice: Notice & { shown: number } = {
      shown: 0,
      show: () => {
        notice.shown += 1;
      },
      hide: () => undefined,
    };
    let onStart = () => undefined as unknown;
    const parts = {
      createMouseStick,
      gamepadSnapshot,
      listenInputs,
      createNotice: (_texts: unknown, start: () => void) => {
        onStart = start;
        return notice;
      },
    };
    installVirtualGamepad(
      DEFAULT_VIRTUAL_GAMEPAD,
      TEXTS,
      parts,
      inputMap(DEFAULT_GAMEPAD_BINDINGS),
    );
    const setLock = (element: object | null) => {
      lock.element = element;
      docEvents.dispatchEvent(new Event('pointerlockchange'));
    };
    return { win, nav, notice, requestPointerLock, setLock, start: () => onStart() };
  }

  it('sem clique, a página vê só os controles reais e o aviso aparece', () => {
    const { nav, notice } = install();
    expect(nav.getGamepads()).toEqual([null, null, null, null]);
    expect(notice.shown).toBe(1);
  });

  it('o clique prende o mouse, conecta o controle e a tecla vira botão', () => {
    const { win, nav, requestPointerLock, setLock, start } = install();
    const connected = vi.fn();
    win.addEventListener('gamepadconnected', connected);
    nav.getGamepads();
    start();
    expect(requestPointerLock).toHaveBeenCalledWith({ unadjustedMovement: true });
    setLock({});
    expect(connected).toHaveBeenCalledOnce();
    win.dispatchEvent(inputEvent('keydown', { code: 'Space' }));
    const pad = nav.getGamepads()[0];
    expect(pad?.buttons[0]?.pressed).toBe(true);
    expect(pad?.index).toBe(0);
  });

  it('Esc (mouse solto) zera tudo e mostra o aviso de novo', () => {
    const { win, nav, notice, setLock, start } = install();
    nav.getGamepads();
    start();
    setLock({});
    win.dispatchEvent(inputEvent('keydown', { code: 'KeyW' }));
    setLock(null);
    const pad = nav.getGamepads()[0];
    expect(pad?.axes).toEqual([0, 0, 0, 0]);
    expect(notice.shown).toBe(2);
    // Solto, a tecla volta para a página.
    const key = inputEvent('keydown', { code: 'KeyW' });
    win.dispatchEvent(key);
    expect(key.defaultPrevented).toBe(false);
  });

  it('mouse preso pela própria página não liga o controle', () => {
    const { win, nav, setLock } = install();
    const connected = vi.fn();
    win.addEventListener('gamepadconnected', connected);
    setLock({});
    expect(connected).not.toHaveBeenCalled();
    expect(nav.getGamepads()).toEqual([null, null, null, null]);
  });

  it('sem o movimento cru, tenta de novo sem a opção', async () => {
    const { requestPointerLock, start } = install();
    requestPointerLock.mockImplementationOnce(() => Promise.reject(new Error('não suportado')));
    start();
    await vi.waitFor(() => {
      expect(requestPointerLock).toHaveBeenCalledTimes(2);
    });
  });
});

describe('texto que vai para a página', () => {
  it('é uma chamada só, com as configurações e as teclas', () => {
    const script = virtualGamepadScript(DEFAULT_VIRTUAL_GAMEPAD, TEXTS);
    expect(script.startsWith('(')).toBe(true);
    expect(script).toContain('createMouseStick:');
    expect(script).toContain('["KeyW","leftStickUp"]');
    // Precisa ser JavaScript válido (sem tipos do TypeScript).
    expect(() => new Script(script)).not.toThrow();
  });
});
