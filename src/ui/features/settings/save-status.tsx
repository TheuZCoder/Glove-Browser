import { useState } from 'react';
import type { GloveError, Result } from '../../../contracts/result';
import { t } from '../../i18n';

/** O que uma seção de configurações mostra depois de pedir uma mudança ao principal. */
export type SaveStatus =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'done'; text: string }
  | { kind: 'error'; text: string };

const IDLE: SaveStatus = { kind: 'idle' };

/** A mensagem de entrada inválida diz o que o principal recusou; as outras vêm dos textos. */
export function errorTextOf(error: GloveError): string {
  return error.code === 'INVALID_INPUT' ? error.message : t.errors[error.code];
}

/** O andamento de um pedido de mudança: ocupado, salvo com uma mensagem, ou erro. */
export function useSaveStatus() {
  const [status, setStatus] = useState<SaveStatus>(IDLE);
  return {
    status,
    isBusy: status.kind === 'busy',
    /** O usuário mexeu no formulário: a mensagem anterior não vale mais. */
    reset: () => {
      setStatus(IDLE);
    },
    /**
     * Mostra "ocupado" até o principal responder, depois o resultado. Devolve o valor quando deu
     * certo. `doneText` com `null` volta ao estado parado, sem mensagem.
     */
    track: async <T,>(
      request: Promise<Result<T>>,
      doneText: (value: T) => string | null,
      errorText: (error: GloveError) => string = errorTextOf,
    ): Promise<T | null> => {
      setStatus({ kind: 'busy' });
      const result = await request;
      if (!result.ok) {
        setStatus({ kind: 'error', text: errorText(result.error) });
        return null;
      }
      const text = doneText(result.value);
      setStatus(text === null ? IDLE : { kind: 'done', text });
      return result.value;
    },
  };
}

/** A linha de status da seção, lida pelo leitor de tela quando muda. */
export function StatusMessage({ status }: { status: SaveStatus }) {
  return (
    <span role="status" className={status.kind === 'error' ? 'settings-warning' : ''}>
      {status.kind === 'done' || status.kind === 'error' ? status.text : ''}
    </span>
  );
}
