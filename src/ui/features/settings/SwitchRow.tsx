import type { ReactNode } from 'react';
import { Switch } from '../../shared/Switch';

type SwitchRowProps = {
  label: string;
  hint?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

/** Uma linha de configuração: o nome, uma dica embaixo e o interruptor à direita. */
export function SwitchRow({ label, hint, checked, onChange }: SwitchRowProps) {
  return (
    <div className="settings-row">
      <span>
        {label}
        {hint}
      </span>
      <Switch label={label} checked={checked} onChange={onChange} />
    </div>
  );
}
