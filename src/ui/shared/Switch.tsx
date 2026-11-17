type SwitchProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

/** Interruptor acessível (`role="switch"`) no visual dos painéis do Glove. */
export function Switch({ label, checked, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      className={`switch ${checked ? 'on' : ''}`}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => {
        onChange(!checked);
      }}
    >
      <span />
    </button>
  );
}
