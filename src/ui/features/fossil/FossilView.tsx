import { useEffect, useState } from 'react';
import type { TabFossil } from '../../../contracts/fossil';
import type { GloveError } from '../../../contracts/result';
import { t } from '../../i18n';
import { callGlove } from '../../shared/use-command';

/** Quem mostra recria o componente (`key`) a cada aba, e a cópia é lida de novo. */
type FossilViewProps = {
  onWake: () => void;
  onError: (error: GloveError) => void;
};

/**
 * A cópia leve de uma aba suspensa (FEAT-052): o texto da página, sem processo de página.
 * Recarregar a página de verdade é uma escolha do usuário.
 */
export function FossilView({ onWake, onError }: FossilViewProps) {
  const text = t.fossil;
  const [fossil, setFossil] = useState<TabFossil | null>(null);

  useEffect(() => {
    let current = true;
    void callGlove(window.glove.tabs.fossil(), onError).then((value) => {
      if (current) setFossil(value);
    });
    return () => {
      current = false;
    };
  }, [onError]);

  return (
    <main className="fossil" aria-label={text.label}>
      <div className="fossil-bar" role="status">
        <span>{text.notice}</span>
        <button type="button" className="fossil-wake" onClick={onWake}>
          {text.wake}
        </button>
      </div>
      {fossil && (
        <article className="fossil-text">
          {fossil.title && <h1>{fossil.title}</h1>}
          {fossil.text}
        </article>
      )}
    </main>
  );
}
