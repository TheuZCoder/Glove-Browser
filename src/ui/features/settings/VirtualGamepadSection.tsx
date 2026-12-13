import { useCallback, useState } from 'react';
import type { SettingsState } from '../../../contracts/settings';
import {
  DEFAULT_GAMEPAD_BINDINGS,
  GAMEPAD_CONTROLS,
  MAX_SENSITIVITY,
  MIN_SENSITIVITY,
  withBinding,
  type GamepadControl,
  type VirtualGamepadSettings,
} from '../../../contracts/virtual-gamepad';
import { t } from '../../i18n';
import { SiteList } from '../../shared/SiteList';
import { StatusMessage, useSaveStatus } from './save-status';
import { SwitchRow } from './SwitchRow';
import { useInputCapture } from './use-input-capture';

type BindingListProps = {
  settings: VirtualGamepadSettings;
  waiting: GamepadControl | null;
  onChange: (control: GamepadControl) => void;
  onClear: (control: GamepadControl) => void;
};

/** Cada controle com a tecla dele, "Trocar" e "Tirar". */
function BindingList({ settings, waiting, onChange, onClear }: BindingListProps) {
  const text = t.settings.virtualGamepad;
  return (
    <dl className="shortcut-list" aria-label={text.keysLabel}>
      {GAMEPAD_CONTROLS.map((control) => {
        const name = text.controls[control];
        const input = settings.bindings[control];
        return (
          <div key={control} className="shortcut-row">
            <dt>{name}</dt>
            <dd className="gamepad-binding">
              {waiting === control ? (
                <span role="status">{text.waiting}</span>
              ) : (
                <kbd>{input === null ? text.noKey : text.keyName(input)}</kbd>
              )}
              <button
                type="button"
                aria-label={text.changeLabel(name)}
                onClick={() => {
                  onChange(control);
                }}
              >
                {text.change}
              </button>
              {input !== null && (
                <button
                  type="button"
                  aria-label={text.clearLabel(name)}
                  onClick={() => {
                    onClear(control);
                  }}
                >
                  {text.clear}
                </button>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/** A sensibilidade vai ao principal ao soltar o controle deslizante, não a cada passo. */
function SensitivityField({ value, onSave }: { value: number; onSave: (value: number) => void }) {
  const [draft, setDraft] = useState(value);
  const text = t.settings.virtualGamepad;
  const commit = () => {
    if (draft !== value) onSave(draft);
  };
  return (
    <label className="clear-data-field gamepad-sensitivity">
      {text.sensitivity}: {draft}
      <input
        type="range"
        min={MIN_SENSITIVITY}
        max={MAX_SENSITIVITY}
        value={draft}
        onChange={(event) => {
          setDraft(Number(event.target.value));
        }}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
    </label>
  );
}

/**
 * Controle virtual de mouse e teclado (FEAT-152): sensibilidade, eixo invertido, teclas e os
 * sites onde ele está ligado. Cada mudança vai inteira ao principal, que confere e grava.
 */
export function VirtualGamepadSection({ settings }: { settings: SettingsState }) {
  const text = t.settings.virtualGamepad;
  const current = settings.virtualGamepad;
  const saving = useSaveStatus();
  const save = useCallback(
    (next: VirtualGamepadSettings) => {
      void saving.track(window.glove.settings.setVirtualGamepad(next), () => text.saved);
    },
    [saving, text.saved],
  );
  const capture = useInputCapture(
    useCallback(
      (control: GamepadControl, input: string) => {
        save({ ...current, bindings: withBinding(current.bindings, control, input) });
      },
      [current, save],
    ),
  );
  return (
    <section aria-labelledby="settings-virtual-gamepad">
      <h3 id="settings-virtual-gamepad">{text.title}</h3>
      <p className="settings-hint">{text.hint}</p>
      <SensitivityField
        key={current.sensitivity}
        value={current.sensitivity}
        onSave={(sensitivity) => {
          save({ ...current, sensitivity });
        }}
      />
      <SwitchRow
        label={text.invertY}
        hint={<small>{text.invertYHint}</small>}
        checked={current.invertY}
        onChange={(invertY) => {
          save({ ...current, invertY });
        }}
      />
      <h4>{text.keysTitle}</h4>
      <p className="settings-hint">{text.mouseStick}</p>
      <BindingList
        settings={current}
        waiting={capture.waiting}
        onChange={capture.start}
        onClear={(control) => {
          save({ ...current, bindings: withBinding(current.bindings, control, null) });
        }}
      />
      <button
        type="button"
        className="gamepad-restore"
        onClick={() => {
          save({ ...current, bindings: DEFAULT_GAMEPAD_BINDINGS });
        }}
      >
        {text.restore}
      </button>
      <StatusMessage status={saving.status} />
      <h4>{text.sitesTitle}</h4>
      <SiteList
        label={text.sitesTitle}
        sites={settings.virtualGamepadSites}
        empty={text.sitesEmpty}
        actionLabel={text.removeSite}
        actionText={text.removeSiteShort}
        onAction={(site) => {
          void window.glove.settings.removeVirtualGamepadSite(site);
        }}
      />
    </section>
  );
}
