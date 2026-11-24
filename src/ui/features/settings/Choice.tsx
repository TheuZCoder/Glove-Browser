/** Uma opção de um grupo `radiogroup` das configurações, com nome e explicação curta. */
export function Choice({
  label,
  hint,
  checked,
  onSelect,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      className={`settings-choice ${checked ? 'checked' : ''}`}
      onClick={onSelect}
    >
      <strong>{label}</strong>
      {hint && <small>{hint}</small>}
    </button>
  );
}
