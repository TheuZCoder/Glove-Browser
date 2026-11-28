import type { KeyboardEvent, ReactNode } from 'react';
import { nextRadioIndex } from './radio-keys';

type RadioGroupProps = {
  /** O `id` do título que dá nome ao grupo. */
  labelledBy: string;
  /** `cards` põe as opções em colunas; `stacked`, uma por linha (explicações longas). */
  layout?: 'pills' | 'cards' | 'stacked';
  children: ReactNode;
};

/**
 * Um grupo de `Choice` no padrão ARIA (FEAT-076): só a opção escolhida entra na ordem de Tab, e
 * as setas, Home e End escolhem outra e levam o foco junto.
 */
export function RadioGroup({ labelledBy, layout = 'pills', children }: RadioGroupProps) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className={`settings-options ${layout}`}
      onKeyDown={moveSelection}
    >
      {children}
    </div>
  );
}

function moveSelection(event: KeyboardEvent<HTMLDivElement>) {
  const radios = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')];
  const current = radios.findIndex((radio) => radio === document.activeElement);
  const next = nextRadioIndex(event.key, current, radios.length);
  const target = next === null ? undefined : radios[next];
  if (!target) return;
  event.preventDefault();
  target.focus();
  target.click();
}
