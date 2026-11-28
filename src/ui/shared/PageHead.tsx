import { X } from 'lucide-react';

type PageHeadProps = {
  /** O `id` do título, que a página usa em `aria-labelledby`. */
  id: string;
  title: string;
  closeLabel: string;
  onClose: () => void;
};

/** O topo de uma página cheia (configurações, histórico, favoritos...): título e fechar. */
export function PageHead({ id, title, closeLabel, onClose }: PageHeadProps) {
  return (
    <header className="settings-head">
      <h1 id={id}>{title}</h1>
      <button type="button" className="icon-button" aria-label={closeLabel} onClick={onClose}>
        <X size={18} />
      </button>
    </header>
  );
}
