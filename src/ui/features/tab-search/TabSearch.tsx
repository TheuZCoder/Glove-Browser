import { Moon, Search, X } from 'lucide-react';
import type { TabState } from '../../../contracts/browser-state';
import { t } from '../../i18n';
import { PopoverHead } from '../../shared/popover';
import { tabTitle } from '../tabs/tab-title';
import { useTabSearch } from './use-tab-search';

type TabSearchProps = {
  tabs: readonly TabState[];
  onActivate: (tabId: number) => void;
  onClose: (tabId: number) => void;
  /** Avisado quando a lista abre ou fecha: o painel fica ao lado da página (FEAT-075). */
  onOpenChange: (open: boolean) => void;
};

const LIST_ID = 'tab-search-results';
const optionId = (tabId: number) => `tab-search-${String(tabId)}`;

/** Botão e painel da busca nas abas abertas desta janela (FEAT-106). */
export function TabSearch(props: TabSearchProps) {
  const search = useTabSearch(props);
  const text = t.tabSearch;
  const active = search.results[search.selected];
  return (
    <div className="protection-wrap">
      <button
        type="button"
        className="icon-button"
        title={text.button}
        aria-label={text.button}
        aria-expanded={search.open}
        onClick={search.toggle}
      >
        <Search size={18} />
      </button>
      {search.open && (
        <div className="protection-popover tab-search" role="dialog" aria-label={text.title}>
          <PopoverHead
            icon={<Search size={21} />}
            title={text.title}
            subtitle={text.subtitle}
            closeLabel={text.close}
            onClose={search.close}
          />
          <input
            className="tab-search-input"
            role="combobox"
            aria-label={text.input}
            aria-expanded="true"
            aria-controls={search.results.length > 0 ? LIST_ID : undefined}
            aria-activedescendant={active ? optionId(active.id) : undefined}
            autoFocus
            value={search.query}
            onChange={(event) => {
              search.setQuery(event.target.value);
            }}
            onKeyDown={search.onInputKeyDown}
          />
          <span role="status" className="visually-hidden">
            {search.query.trim() === '' ? '' : text.found(search.results.length)}
          </span>
          {search.results.length === 0 ? (
            <p className="tab-search-none">{text.none}</p>
          ) : (
            <ul id={LIST_ID} className="tab-search-list" role="listbox" aria-label={text.results}>
              {search.results.map((tab, index) => (
                <TabSearchRow
                  key={tab.id}
                  tab={tab}
                  isSelected={index === search.selected}
                  onGo={search.go}
                  onClose={props.onClose}
                />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

type TabSearchRowProps = {
  tab: TabState;
  isSelected: boolean;
  onGo: (tabId: number) => void;
  onClose: (tabId: number) => void;
};

function TabSearchRow({ tab, isSelected, onGo, onClose }: TabSearchRowProps) {
  const title = tabTitle(tab);
  return (
    // A linha leva o clique e o destaque; a opção tem só o que o leitor de tela lê, e o X fica
    // fora dela, porque uma opção não pode ter controle dentro (FEAT-130, WCAG 4.1.2).
    <li
      role="presentation"
      className={isSelected ? 'selected' : undefined}
      onClick={() => {
        onGo(tab.id);
      }}
    >
      <div
        id={optionId(tab.id)}
        role="option"
        aria-selected={isSelected}
        aria-keyshortcuts="Delete"
        className="tab-search-option"
      >
        {tab.favicon ? (
          <img className="tab-search-icon" src={tab.favicon} alt="" />
        ) : (
          <span className="tab-search-icon" aria-hidden="true" />
        )}
        <span className="tab-search-text">
          <span className="tab-search-title">{title}</span>
          <span className="tab-search-url">{tab.url}</span>
        </span>
        {tab.isSuspended && <Moon size={13} aria-label={t.tabSearch.suspended} />}
      </div>
      <button
        type="button"
        className="tab-search-close"
        // Só para o mouse: teclado e leitor de tela fecham a escolhida com Delete, anunciado
        // em `aria-keyshortcuts`, como o X da faixa de abas.
        tabIndex={-1}
        aria-hidden="true"
        title={t.tabSearch.closeTab(title)}
        onClick={(event) => {
          event.stopPropagation();
          onClose(tab.id);
        }}
      >
        <X size={14} />
      </button>
    </li>
  );
}
