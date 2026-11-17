import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { FindResult } from '../../../contracts/browser-state';
import { MAX_FIND_TEXT_LENGTH } from '../../../contracts/limits';
import { t } from '../../i18n';

type FindBarProps = {
  /** Resultado da busca na aba ativa; `null` sem busca ou enquanto ele não chegou. */
  result: FindResult | null;
  /** Muda a cada Ctrl+F, para o campo voltar a ter o foco. */
  focusRequest: number;
  onFind: (text: string, forward: boolean) => void;
  onClose: () => void;
};

/** Barra de busca na página (FEAT-010, RF-NAV-07). */
export function FindBar({ result, focusRequest, onFind, onClose }: FindBarProps) {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [focusRequest]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (text !== '') onFind(text, !event.shiftKey);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
  }

  return (
    <div className="find-bar" role="search" aria-label={t.find.label}>
      <Search size={15} className="find-icon" aria-hidden="true" />
      <input
        ref={inputRef}
        value={text}
        maxLength={MAX_FIND_TEXT_LENGTH}
        placeholder={t.find.placeholder}
        aria-label={t.find.label}
        spellCheck={false}
        onChange={(event) => {
          setText(event.target.value);
          onFind(event.target.value, true);
        }}
        onKeyDown={onKeyDown}
      />
      <span className="find-count" aria-live="polite" data-testid="find-count">
        {text === '' ? '' : t.find.count(result)}
      </span>
      <button
        type="button"
        className="find-button"
        aria-label={t.find.previous}
        title={t.find.previous}
        disabled={text === ''}
        onClick={() => {
          onFind(text, false);
        }}
      >
        <ChevronUp size={16} />
      </button>
      <button
        type="button"
        className="find-button"
        aria-label={t.find.next}
        title={t.find.next}
        disabled={text === ''}
        onClick={() => {
          onFind(text, true);
        }}
      >
        <ChevronDown size={16} />
      </button>
      <button
        type="button"
        className="find-button"
        aria-label={t.find.close}
        title={t.find.close}
        onClick={onClose}
      >
        <X size={15} />
      </button>
    </div>
  );
}
