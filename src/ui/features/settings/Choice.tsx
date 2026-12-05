/**
 * Uma opção de um `RadioGroup` das configurações, com nome e explicação curta. Só a escolhida
 * entra na ordem de Tab; as outras se alcançam pelas setas (FEAT-081).
 */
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
      tabIndex={checked ? 0 : -1}
      className={`settings-choice ${checked ? 'checked' : ''}`}
      onClick={onSelect}
    >
      <span className="settings-choice-mark" aria-hidden="true" />
      <span className="settings-choice-text">
        <strong>{label}</strong>
        {hint && <small>{hint}</small>}
      </span>
    </button>
  );
}
