import { TriangleAlert } from 'lucide-react';
import type { LookalikeHost } from '../../contracts/browser-state';
import { t } from '../i18n';

/**
 * Aviso de endereço disfarçado (FEAT-100): no lugar do cadeado, porque um cadeado verde num
 * domínio que imita outro passa confiança errada; e no lugar do endereço nas sugestões, no
 * histórico e nos favoritos. O texto completo vai no `title` e, para leitor
 * de tela, no próprio rótulo.
 */
export function LookalikeWarning({ lookalike }: { lookalike: LookalikeHost }) {
  const text = t.addressBar.lookalike;
  const explanation = text.explanation(lookalike.shown, lookalike.looksLike);
  return (
    <span className="address-lookalike" role="img" title={explanation} aria-label={explanation}>
      <TriangleAlert size={15} aria-hidden="true" />
      <span aria-hidden="true">{text.chip}</span>
    </span>
  );
}
