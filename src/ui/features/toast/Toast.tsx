import { X } from 'lucide-react';
import { t } from '../../i18n';

type ToastProps = { message: string; onDismiss: () => void };

export function Toast({ message, onDismiss }: ToastProps) {
  return (
    <div className="toast" role="alert">
      <span>{message}</span>
      <button type="button" aria-label={t.toast.close} onClick={onDismiss}>
        <X size={15} />
      </button>
    </div>
  );
}
