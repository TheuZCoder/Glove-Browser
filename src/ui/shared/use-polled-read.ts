import { useEffect, useState } from 'react';
import type { GloveError, Result } from '../../contracts/result';
import { COMMUNICATION_ERROR } from './use-command';
import { pollWhileVisible } from './visible-polling';

/**
 * Lê um valor do principal ao montar e de novo a cada `intervalMs`, só enquanto o componente
 * está na tela e a janela está visível (FEAT-128). Mudar `version` lê de novo na hora.
 */
export function usePolledRead<T>(
  read: () => Promise<Result<T>>,
  onError: (error: GloveError) => void,
  intervalMs: number,
  version = 0,
): T | null {
  const [value, setValue] = useState<T | null>(null);

  useEffect(() => {
    let current = true;
    const run = () => {
      read().then(
        (result) => {
          if (!current) return;
          if (result.ok) setValue(result.value);
          else onError(result.error);
        },
        () => {
          if (current) onError(COMMUNICATION_ERROR);
        },
      );
    };
    const stop = pollWhileVisible(run, intervalMs);
    return () => {
      current = false;
      stop();
    };
  }, [read, onError, intervalMs, version]);

  return value;
}
