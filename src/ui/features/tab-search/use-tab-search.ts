import { useEffect, useState, type KeyboardEvent } from 'react';
import type { TabState } from '../../../contracts/browser-state';
import { usePopover } from '../../shared/popover';
import { filterTabs, stepSelection } from './filter-tabs';

type TabSearchOptions = {
  tabs: readonly TabState[];
  onActivate: (tabId: number) => void;
  onOpenChange: (open: boolean) => void;
};

/**
 * Estado da busca nas abas (FEAT-106): aberta pelo botão ou por Ctrl+Shift+A, o texto, a aba
 * escolhida pelas setas. Enter vai para a escolhida (ou a primeira) e fecha.
 */
export function useTabSearch({ tabs, onActivate, onOpenChange }: TabSearchOptions) {
  const [open, setOpen] = useState(false);
  const [query, setQueryText] = useState('');
  const [selected, setSelected] = useState(-1);
  const results = filterTabs(tabs, query);

  usePopover(open, setOpen, onOpenChange);

  useEffect(
    () =>
      window.glove.browser.onOpenTabSearch(() => {
        setQueryText('');
        setSelected(-1);
        setOpen(true);
      }),
    [],
  );

  const toggle = () => {
    setQueryText('');
    setSelected(-1);
    setOpen(!open);
  };
  const close = () => {
    setOpen(false);
  };
  const setQuery = (text: string) => {
    setQueryText(text);
    setSelected(-1);
  };
  const go = (tabId: number) => {
    onActivate(tabId);
    setOpen(false);
  };
  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setSelected(stepSelection(selected, event.key === 'ArrowDown' ? 1 : -1, results.length));
    } else if (event.key === 'Enter') {
      const target = results[selected] ?? results[0];
      if (target) go(target.id);
    }
  };

  return { open, query, setQuery, results, selected, toggle, close, go, onInputKeyDown };
}
