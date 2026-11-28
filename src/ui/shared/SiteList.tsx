type SiteListProps = {
  label: string;
  sites: readonly string[];
  empty: string;
  /** Nome acessível do botão de cada site. */
  actionLabel: (site: string) => string;
  actionText: string;
  onAction: (site: string) => void;
};

/** Lista de sites com um botão para cada um, como nas exceções do bloqueador. */
export function SiteList({
  label,
  sites,
  empty,
  actionLabel,
  actionText,
  onAction,
}: SiteListProps) {
  if (sites.length === 0) return <p className="settings-empty">{empty}</p>;
  return (
    <ul className="settings-list" aria-label={label}>
      {sites.map((site) => (
        <li key={site}>
          <span>{site}</span>
          <button
            type="button"
            aria-label={actionLabel(site)}
            onClick={() => {
              onAction(site);
            }}
          >
            {actionText}
          </button>
        </li>
      ))}
    </ul>
  );
}
