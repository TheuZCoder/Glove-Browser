import { ArrowRight, ArrowUpRight, Check, Hand, Search, Sparkles, Zap } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { t } from '../../i18n';
import type { SearchEngineId } from '../../../contracts/settings';
import type { GloveError } from '../../../contracts/result';
import type { TorState } from '../../../contracts/tor';
import { linkClickHandlers, useOpenInNewTab } from '../../shared/new-tab-click';
import { QUICK_LINKS } from './quick-links';
import { SearchEngineChoice } from './SearchEngineChoice';
import { TopSites, useTopSites } from './TopSites';

type NewTabPageProps = {
  isPrivate: boolean;
  /** Conexão à rede Tor, só na janela Tor (FEAT-035). */
  tor: TorState | null;
  onRetryTor: () => void;
  /** `true` enquanto o usuário não escolheu um buscador (D-07). */
  needsSearchEngine: boolean;
  onNavigate: (address: string) => void;
  onChooseSearchEngine: (id: SearchEngineId) => void;
  onError: (error: GloveError) => void;
};

/** O estado da conexão à rede Tor, com "tentar de novo" se falhou (FEAT-035). */
function TorStatus({ tor, onRetry }: { tor: TorState; onRetry: () => void }) {
  const text = t.newTabPage.tor;
  return (
    <div className="tor-status" role="status" data-status={tor.status}>
      {tor.status === 'failed' ? (
        <>
          <span>{text.failed}</span>
          <button type="button" onClick={onRetry}>
            {text.retry}
          </button>
        </>
      ) : tor.status === 'ready' ? (
        text.ready
      ) : (
        text.starting(tor.progress)
      )}
    </div>
  );
}

/** A busca grande da nova guia: um endereço ou um termo para o buscador. */
function HomeSearch({ onNavigate }: { onNavigate: (address: string) => void }) {
  const [query, setQuery] = useState('');

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    onNavigate(query);
  }

  return (
    <form className="home-search" onSubmit={submit}>
      <Search size={20} />
      <input
        autoFocus
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
        }}
        placeholder={t.newTabPage.searchPlaceholder}
        aria-label={t.newTabPage.searchLabel}
      />
      <button
        type="submit"
        title={t.newTabPage.searchButton}
        aria-label={t.newTabPage.searchButton}
      >
        <ArrowRight size={19} />
      </button>
    </form>
  );
}

type LinkTargets = {
  onNavigate: (address: string) => void;
  /** Ctrl+clique ou clique do meio (FEAT-153): abre numa aba nova e a nova guia continua. */
  onOpenInNewTab: (address: string) => void;
};

function QuickLinks({ onNavigate, onOpenInNewTab }: LinkTargets) {
  return (
    <>
      <div className="quick-links-label">{t.newTabPage.quickLinks}</div>
      <div className="quick-links">
        {QUICK_LINKS.map((link) => (
          <button
            type="button"
            className="quick-link"
            key={link.label}
            {...linkClickHandlers(
              () => {
                onNavigate(link.url);
              },
              () => {
                onOpenInNewTab(link.url);
              },
            )}
          >
            <div className={`quick-icon ${link.className}`}>{link.mark}</div>
            <span>{link.label}</span>
            <ArrowUpRight size={13} className="shortcut-arrow" />
          </button>
        ))}
      </div>
    </>
  );
}

/** Os mais visitados do histórico (FEAT-096); sem eles, os atalhos fixos. */
function HomeLinks({
  isPrivate,
  onNavigate,
  onError,
}: Pick<NewTabPageProps, 'isPrivate' | 'onNavigate' | 'onError'>) {
  const { sites, hide } = useTopSites(isPrivate, onError);
  const onOpenInNewTab = useOpenInNewTab(onError);
  if (sites === null) return null;
  const targets = { onNavigate, onOpenInNewTab };
  if (sites.length === 0) return <QuickLinks {...targets} />;
  return <TopSites sites={sites} {...targets} onHide={(site) => void hide(site)} />;
}

function HomeFooter() {
  return (
    <div className="home-footer">
      <div>
        <Zap size={15} /> {t.newTabPage.footerEngine}
      </div>
      <span className="footer-dot" />
      <div>
        <Check size={15} /> {t.newTabPage.footerOpenSource}
      </div>
      <span className="footer-dot" />
      <div>{t.newTabPage.footerExperimental}</div>
    </div>
  );
}

export function NewTabPage({
  isPrivate,
  tor,
  onRetryTor,
  needsSearchEngine,
  onNavigate,
  onChooseSearchEngine,
  onError,
}: NewTabPageProps) {
  const text = tor ? t.newTabPage.tor : isPrivate ? t.newTabPage.private : t.newTabPage;

  return (
    <main className="home-page">
      <div className="ambient-layer" aria-hidden="true">
        <div className="ambient ambient-one" />
        <div className="ambient ambient-two" />
      </div>
      <div className="home-content">
        <div className="hero-label">
          <Sparkles size={15} /> {text.heroLabel}
        </div>
        <div className="hero-logo">
          <span className="hero-symbol">
            <Hand size={42} />
          </span>
        </div>
        <h1>
          {text.headline} <span>{text.headlineHighlight}</span>
        </h1>
        <p className="hero-subtitle">{text.subtitle}</p>
        {isPrivate && (
          <p className="private-notice">
            {tor ? t.newTabPage.tor.notice : t.newTabPage.private.notice}
          </p>
        )}
        {tor && <TorStatus tor={tor} onRetry={onRetryTor} />}
        {needsSearchEngine && <SearchEngineChoice onChoose={onChooseSearchEngine} />}
        <HomeSearch onNavigate={onNavigate} />
        <HomeLinks isPrivate={isPrivate} onNavigate={onNavigate} onError={onError} />
      </div>
      <HomeFooter />
    </main>
  );
}
