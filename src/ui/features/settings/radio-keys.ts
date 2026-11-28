/**
 * Para onde as teclas levam num `radiogroup` (padrão ARIA, FEAT-076): setas andam e dão a volta
 * nas pontas, Home e End vão à primeira e à última. Outra tecla, ou grupo vazio, devolve `null`.
 * Sem opção com foco (`current` -1), a primeira seta vai à primeira opção.
 */
export function nextRadioIndex(key: string, current: number, count: number): number | null {
  if (count === 0) return null;
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (current + 1) % count;
    case 'ArrowLeft':
    case 'ArrowUp':
      return current <= 0 ? count - 1 : current - 1;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}
