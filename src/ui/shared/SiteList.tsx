import { useFocusAfterRemoval } from './use-focus-after-removal';

type SiteListProps = {
  label: string;
  sites: readonly string[];
  empty: string;
  /** Nome acessível do botão de cada site. */
  actionLabel: (site: string) => string;
  actionText: string;
  onAction: (site: string) => void;
};

/**
 * Lista de sites com um botão para cada um, como nas exceções do bloqueador. O botão tira o
 * site da lista; o foco do teclado fica na lista em vez de cair no começo da página (FEAT-137).
 */
export function SiteList({
  label,
  sites,
  empty,
  actionLabel,
  actionText,
  onAction,
}: SiteListProps) {
  const { containerRef, mark } = useFocusAfterRemoval<HTMLDivElement>(sites);
  return (
    <div ref={containerRef}>
      {sites.length === 0 ? (
        <p className="settings-empty" tabIndex={-1} data-empty-focus>
          {empty}
        </p>
      ) : (
        <ul className="settings-list" aria-label={label}>
          {sites.map((site) => (
            <li key={site}>
              <span>{site}</span>
              <button
                type="button"
                aria-label={actionLabel(site)}
                data-row-focus="remove"
                onClick={(event) => {
                  mark(event.currentTarget);
                  onAction(site);
                }}
              >
                {actionText}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
