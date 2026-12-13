import { useEffect, useRef, useState } from 'react';
import { t } from '../../i18n';

type HistorySiteFilterProps = {
  site: string;
  /** Há páginas do site na lista: só então "Apagar o histórico de …" aparece. */
  canClear: boolean;
  onShowAll: () => void;
  onClear: () => void;
};

/**
 * A faixa "Só *site*" da página de histórico (FEAT-156): voltar à lista completa e apagar o
 * histórico do site, com a confirmação no lugar do botão (o foco abre em "Cancelar"). Ao aparecer, o foco vem para
 * "Mostrar tudo": o botão apertado na linha pode ter saído da lista.
 */
export function HistorySiteFilter({ site, canClear, onShowAll, onClear }: HistorySiteFilterProps) {
  const text = t.history;
  const [confirming, setConfirming] = useState(false);
  const showAllRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    showAllRef.current?.focus();
  }, []);

  return (
    <div className="history-site-filter" role="group" aria-label={text.onlySite(site)}>
      <span className="history-site-name">{text.onlySite(site)}</span>
      <button ref={showAllRef} type="button" onClick={onShowAll}>
        {text.showAll}
      </button>
      {confirming ? (
        <span
          className="history-confirm"
          role="group"
          aria-label={text.confirmClearSiteQuestion(site)}
        >
          <span>{text.confirmClearSiteQuestion(site)}</span>
          <button
            type="button"
            className="danger"
            onClick={() => {
              setConfirming(false);
              onClear();
            }}
          >
            {text.confirmClearSite}
          </button>
          {/* Como na confirmação das pastas dos favoritos (FEAT-140): abre em "Cancelar". */}
          <button
            type="button"
            autoFocus
            onClick={() => {
              setConfirming(false);
              showAllRef.current?.focus();
            }}
          >
            {text.cancel}
          </button>
        </span>
      ) : (
        canClear && (
          <button
            type="button"
            className="history-clear"
            onClick={() => {
              setConfirming(true);
            }}
          >
            {text.clearSite(site)}
          </button>
        )
      )}
    </div>
  );
}
