import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Check, CircleHelp, Globe2, Hand, Home,
  LockKeyhole, Plus, RotateCw, Search, ShieldCheck, ShieldOff,
  Sparkles, X, Zap
} from 'lucide-react';
import type { BrowserState } from './shared/types';

const shortcuts = [
  { label: 'GitHub', url: 'https://github.com', mark: 'GH', className: 'github' },
  { label: 'YouTube', url: 'https://www.youtube.com', mark: '▶', className: 'youtube' },
  { label: 'Wikipedia', url: 'https://pt.wikipedia.org', mark: 'W', className: 'wikipedia' },
  { label: 'Reddit', url: 'https://www.reddit.com', mark: 'r/', className: 'reddit' }
];

const emptyState: BrowserState = {
  tabs: [],
  activeTabId: null,
  blocker: { enabled: true, ready: false, error: null }
};

export default function App() {
  const [state, setState] = useState<BrowserState>(emptyState);
  const [address, setAddress] = useState('');
  const [homeSearch, setHomeSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showProtectionInfo, setShowProtectionInfo] = useState(false);
  const addressRef = useRef<HTMLInputElement>(null);
  const activeTab = useMemo(() => state.tabs.find((tab) => tab.id === state.activeTabId), [state]);

  useEffect(() => {
    const removeState = window.glove.onStateChanged(setState);
    const removeFocus = window.glove.onFocusAddress(() => {
      addressRef.current?.focus();
      addressRef.current?.select();
    });
    void window.glove.getState().then(setState).catch((err) => setError(String(err)));
    return () => { removeState(); removeFocus(); };
  }, []);

  useEffect(() => { setAddress(activeTab?.isNewTab ? '' : activeTab?.url ?? ''); }, [activeTab?.id, activeTab?.url, activeTab?.isNewTab]);
  useEffect(() => {
    if (!error) return;
    const timeout = setTimeout(() => setError(null), 5500);
    return () => clearTimeout(timeout);
  }, [error]);

  async function action(work: Promise<unknown>): Promise<void> {
    try { await work; setError(null); }
    catch (err) { setError(err instanceof Error ? err.message : String(err)); }
  }
  function submitAddress(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void action(window.glove.navigate(address));
    addressRef.current?.blur();
  }
  function submitHomeSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void action(window.glove.navigate(homeSearch));
  }

  const isNewTab = activeTab?.isNewTab ?? true;
  const protectionText = !state.blocker.enabled ? 'Desativado' :
    state.blocker.error ? 'Indisponível' : state.blocker.ready ? 'Protegido' : 'Iniciando';
  const ProtectionIcon = state.blocker.enabled ? ShieldCheck : ShieldOff;

  return (
    <div className="app">
      <header className="chrome">
        <div className="tab-strip">
          <div className="logo" title="Glove Browser"><Hand size={18} strokeWidth={2.4} /><span>GLOVE</span></div>
          <div className="tabs" role="tablist" aria-label="Guias abertas">
            {state.tabs.map((tab) => (
              <div
                key={tab.id}
                role="tab"
                aria-selected={tab.id === state.activeTabId}
                className={`tab ${tab.id === state.activeTabId ? 'selected' : ''}`}
                onClick={() => void action(window.glove.activateTab(tab.id))}
                title={tab.url || 'Nova guia'}
              >
                {tab.isLoading ? <RotateCw className="spin" size={14} /> : <Globe2 size={14} />}
                <span className="tab-label">{tab.title}</span>
                <button
                  type="button" className="close-tab" aria-label={`Fechar ${tab.title}`}
                  onClick={(e) => { e.stopPropagation(); void action(window.glove.closeTab(tab.id)); }}
                ><X size={14} /></button>
              </div>
            ))}
          </div>
          <button type="button" className="icon-button new-tab" title="Nova guia (Ctrl+T)" aria-label="Nova guia" onClick={() => void action(window.glove.newTab())}>
            <Plus size={18} />
          </button>
          <div className="tab-spacer" />
          <div className="version">BETA 0.1</div>
        </div>

        <div className="toolbar">
          <div className="nav-controls">
            <button type="button" className="icon-button" title="Voltar (Alt+←)" aria-label="Voltar" disabled={!activeTab?.canGoBack} onClick={() => void action(window.glove.back())}><ArrowLeft size={19}/></button>
            <button type="button" className="icon-button" title="Avançar (Alt+→)" aria-label="Avançar" disabled={!activeTab?.canGoForward} onClick={() => void action(window.glove.forward())}><ArrowRight size={19}/></button>
            <button type="button" className="icon-button" title={activeTab?.isLoading ? 'Parar carregamento' : 'Atualizar (Ctrl+R)'} aria-label="Recarregar" onClick={() => void action(activeTab?.isLoading ? window.glove.stop() : window.glove.reload())}>
              {activeTab?.isLoading ? <X size={17}/> : <RotateCw size={17}/ >}
            </button>
            <button type="button" className="icon-button home-button" title="Pagina inicial" aria-label="Página inicial" onClick={() => void action(window.glove.newTab())}><Home size={18}/></button>
          </div>

          <form className="address-bar" onSubmit={submitAddress}>
            {activeTab?.url ? activeTab.url.startsWith('https://') ?
              <LockKeyhole size={15} className="address-security secure" aria-label="Conexão HTTPS" /> :
              <Globe2 size={16} className="address-security" aria-label="Conexão HTTP" /> :
              <Search size={17} className="address-security" />}
            <input
              ref={addressRef} value={address} onChange={(e) => setAddress(e.target.value)}
              onFocus={(e) => e.target.select()} spellCheck={false} autoComplete="off"
              placeholder="Pesquisar ou digitar um endereço" aria-label="Barra de endereço"
            />
            {address && <button type="button" className="address-clear" onClick={() => { setAddress(''); addressRef.current?.focus(); }} title="Limpar endereço"><X size={15}/></button>}
          </form>

          <div className="protection-wrap">
            <button
              type="button"
              className={`protection-button ${state.blocker.enabled && state.blocker.ready ? 'protection-on' : ''}`}
              title="Painel de privacidade"
              onClick={() => setShowProtectionInfo((old) => !old)}
            >
              <ProtectionIcon size={18}/><span className="protection-label">{protectionText}</span>
            </button>
            {showProtectionInfo && (
              <div className="protection-popover">
                <div className="popover-head"><div className="popover-shield"><ProtectionIcon size={23}/></div><div><strong>Proteção Glove</strong><small>Anúncios e rastreadores</small></div><button aria-label="Fechar painel" onClick={() => setShowProtectionInfo(false)}><X size={16}/></button></div>
                <p>{!state.blocker.enabled ? 'A proteção de navegação está desativada.' : state.blocker.error ? 'Não foi possível carregar as listas de filtros. A navegação continua, mas sem bloqueio.' : state.blocker.ready ? 'Filtros de rede e cosméticos ativados para as páginas visitadas.' : 'Inicializando o motor de filtros...'}</p>
                <div className="protection-row"><span>Bloqueio integrado</span><button type="button" className={`switch ${state.blocker.enabled ? 'on' : ''}`} role="switch" aria-checked={state.blocker.enabled} onClick={() => void action(window.glove.toggleBlocker())}><span /></button></div>
                <div className="popover-foot"><CircleHelp size={14}/> O bloqueio é global nesta versão.</div>
              </div>
            )}
          </div>
        </div>
      </header>

      {isNewTab && (
        <main className="home-page">
          <div className="ambient ambient-one"/><div className="ambient ambient-two"/>
          <div className="home-content">
            <div className="hero-label"><Sparkles size={15}/> UMA INTERNET MAIS LIMPA</div>
            <div className="hero-logo"><span className="hero-symbol"><Hand size={42}/></span></div>
            <h1>Navegue com <span>liberdade.</span></h1>
            <p className="hero-subtitle">Mais foco. Menos interrupções. A web do seu jeito.</p>
            <form className="home-search" onSubmit={submitHomeSearch}>
              <Search size={20}/>
              <input autoFocus value={homeSearch} onChange={(e) => setHomeSearch(e.target.value)} placeholder="Explore a web ou digite uma URL..." aria-label="Pesquisar na web" />
              <button type="submit" title="Pesquisar" aria-label="Pesquisar"><ArrowRight size={19}/></button>
            </form>
            <div className="quick-links-label">ACESSO RÁPIDO</div>
            <div className="quick-links">
              {shortcuts.map((item) => (
                <button type="button" className="quick-link" key={item.label} onClick={() => void action(window.glove.navigate(item.url))}>
                  <div className={`quick-icon ${item.className}`}>{item.mark}</div>
                  <span>{item.label}</span><ArrowUpRight size={13} className="shortcut-arrow"/>
                </button>
              ))}
            </div>
          </div>
          <div className="home-footer">
            <div><Zap size={15}/> Chromium + Ghostery</div>
            <span className="footer-dot"/>
            <div><Check size={15}/> Open source</div>
            <span className="footer-dot"/>
            <div>Versão experimental</div>
          </div>
        </main>
      )}

      {activeTab?.error && !isNewTab && (
        <div className="page-error" role="alert"><span>{activeTab.error}</span><button onClick={() => void action(window.glove.reload())}>Tentar novamente</button></div>
      )}
      {error && <div className="toast" role="alert"><span>{error}</span><button aria-label="Fechar alerta" onClick={() => setError(null)}><X size={15}/></button></div>}
    </div>
  );
}
