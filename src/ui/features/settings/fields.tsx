import type { InputHTMLAttributes } from 'react';

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

/** Um campo de texto das configurações, com o rótulo em cima. */
export function TextField({ label, value, onChange, ...input }: TextFieldProps) {
  return (
    <label className="clear-data-field">
      {label}
      <input
        {...input}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </label>
  );
}

type CheckboxProps = { label: string; checked: boolean; onChange: (checked: boolean) => void };

/** Uma caixa de marcar das configurações, com o rótulo ao lado. */
export function Checkbox({ label, checked, onChange }: CheckboxProps) {
  return (
    <label>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => {
          onChange(event.target.checked);
        }}
      />
      {label}
    </label>
  );
}
