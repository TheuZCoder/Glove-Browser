import { useCallback, useEffect, useState } from 'react';
import type { GloveError } from '../../../contracts/result';
import { t } from '../../i18n';

const TOAST_DURATION_MS = 5500;

/** Mensagem de erro temporária. Traduz o código do erro; nunca mostra detalhe interno. */
export function useToast() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(() => {
      setMessage(null);
    }, TOAST_DURATION_MS);
    return () => {
      clearTimeout(timeout);
    };
  }, [message]);

  const showError = useCallback((error: GloveError) => {
    setMessage(t.errors[error.code]);
  }, []);
  const dismiss = useCallback(() => {
    setMessage(null);
  }, []);

  return { message, showError, dismiss };
}
