import { powerMonitor } from 'electron';

/** Se o computador está na bateria agora, e o aviso de quando muda (FEAT-080). */
export type PowerSource = {
  onBattery(): boolean;
  /** Começa a ouvir; só depois de `app.whenReady`, quando o `powerMonitor` existe. */
  start(onChange: () => void): void;
};

/**
 * Pelos eventos do sistema (`on-battery` e `on-ac`), sem consultar de tempos em tempos. Antes de
 * `start`, conta como na tomada: nada fica mais lento do que o perfil escolhido.
 */
export function electronPowerSource(): PowerSource {
  let onBattery = false;
  return {
    onBattery: () => onBattery,
    start(onChange) {
      onBattery = powerMonitor.isOnBatteryPower();
      const update = (next: boolean) => () => {
        if (onBattery === next) return;
        onBattery = next;
        onChange();
      };
      powerMonitor.on('on-battery', update(true));
      powerMonitor.on('on-ac', update(false));
      if (onBattery) onChange();
    },
  };
}
