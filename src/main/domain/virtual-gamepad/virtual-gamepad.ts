import { isRecord } from '../../../contracts/guards';
import {
  DEFAULT_VIRTUAL_GAMEPAD,
  GAMEPAD_CONTROLS,
  isGamepadInput,
  isSensitivity,
  type GamepadBindings,
  type GamepadControl,
  type GamepadInput,
  type VirtualGamepadSettings,
} from '../../../contracts/virtual-gamepad';

/**
 * Lê as teclas salvas. Um controle ausente ou com entrada inválida fica sem tecla; uma entrada
 * repetida vale só no primeiro controle (a ordem do mapeamento).
 */
function normalizeBindings(raw: Record<string, unknown>): GamepadBindings {
  const used = new Set<GamepadInput>();
  const bindings = {} as Record<GamepadControl, GamepadInput | null>;
  for (const control of GAMEPAD_CONTROLS) {
    const input = raw[control];
    const valid = isGamepadInput(input) && !used.has(input);
    bindings[control] = valid ? input : null;
    if (valid) used.add(input);
  }
  return bindings;
}

/**
 * Controle virtual salvo (FEAT-152, RF-NAV-44). Um arquivo velho ou adulterado não derruba as
 * outras preferências: o que não servir volta ao padrão.
 */
export function normalizeVirtualGamepad(raw: unknown): VirtualGamepadSettings {
  if (!isRecord(raw)) return DEFAULT_VIRTUAL_GAMEPAD;
  return {
    bindings: isRecord(raw.bindings)
      ? normalizeBindings(raw.bindings)
      : DEFAULT_VIRTUAL_GAMEPAD.bindings,
    sensitivity: isSensitivity(raw.sensitivity)
      ? raw.sensitivity
      : DEFAULT_VIRTUAL_GAMEPAD.sensitivity,
    invertY: typeof raw.invertY === 'boolean' ? raw.invertY : DEFAULT_VIRTUAL_GAMEPAD.invertY,
  };
}
