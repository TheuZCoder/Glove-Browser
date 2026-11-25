import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

/**
 * Enquanto o painel da barra está aberto, a página sai da frente (BUG-001) e Esc fecha.
 * `setOpen` é o `set` de um `useState`, estável entre renderizações.
 */
export function usePopover(
  isOpen: boolean,
  setOpen: (open: boolean) => void,
  onOpenChange: (open: boolean) => void,
): void {
  useEffect(() => {
    if (!isOpen) return;
    onOpenChange(true);
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      onOpenChange(false);
    };
  }, [isOpen, setOpen, onOpenChange]);
}

type PopoverHeadProps = {
  icon: ReactNode;
  /** Classe extra do círculo do ícone, para a cor de cada painel. */
  iconClass?: string;
  title: string;
  subtitle: string;
  closeLabel: string;
  onClose: () => void;
};

/** O topo de um painel da barra: ícone, título, subtítulo e o botão de fechar. */
export function PopoverHead({
  icon,
  iconClass,
  title,
  subtitle,
  closeLabel,
  onClose,
}: PopoverHeadProps) {
  return (
    <div className="popover-head">
      <div className={iconClass ? `popover-shield ${iconClass}` : 'popover-shield'}>{icon}</div>
      <div>
        <strong>{title}</strong>
        <small>{subtitle}</small>
      </div>
      <button type="button" aria-label={closeLabel} onClick={onClose}>
        <X size={16} />
      </button>
    </div>
  );
}
