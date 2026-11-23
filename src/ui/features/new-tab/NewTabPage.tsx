import { ArrowRight, ArrowUpRight, Check, Hand, Search, Sparkles, Zap } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { t } from '../../i18n';
import type { SearchEngineId } from '../../../contracts/settings';
import type { TorState } from '../../../contracts/tor';
import { QUICK_LINKS } from './quick-links';
import { SearchEngineChoice } from './SearchEngineChoice';

type NewTabPageProps = {
  isPrivate: boolean;
  /** Conexão à rede Tor, só na janela Tor (FEAT-035). */
  tor: TorState | null;
  onRetryTor: () => void;
  /** `true` enquanto o usuário não escolheu um buscador (D-07). */
  needsSearchEngine: boolean;
  onNavigate: (address: string) => void;
  onChooseSearchEngine: (id: SearchEngineId) => void;
};

export function NewTabPage({
  isPrivate,
  tor,
  onRetryTor,
  needsSearchEngine,
  onNavigate,
  onChooseSearchEngine,
}: NewTabPageProps) {
  const [query, setQuery] = useState('');
  const text = tor ? t.newTabPage.tor : isPrivate ? t.newTabPage.private : t.newTabPage;

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    onNavigate(query);
  }

  return (
    <main className="home-page">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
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
        {tor && (
          <div className="tor-status" role="status" data-status={tor.status}>
            {tor.status === 'failed' ? (
              <>
                <span>{t.newTabPage.tor.failed}</span>
                <button type="button" onClick={onRetryTor}>
                  {t.newTabPage.tor.retry}
                </button>
              </>
            ) : tor.status === 'ready' ? (
              t.newTabPage.tor.ready
            ) : (
              t.newTabPage.tor.starting(tor.progress)
            )}
          </div>
        )}
        {needsSearchEngine && <SearchEngineChoice onChoose={onChooseSearchEngine} />}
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
        <div className="quick-links-label">{t.newTabPage.quickLinks}</div>
        <div className="quick-links">
          {QUICK_LINKS.map((link) => (
            <button
              type="button"
              className="quick-link"
              key={link.label}
              onClick={() => {
                onNavigate(link.url);
              }}
            >
              <div className={`quick-icon ${link.className}`}>{link.mark}</div>
              <span>{link.label}</span>
              <ArrowUpRight size={13} className="shortcut-arrow" />
            </button>
          ))}
        </div>
      </div>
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
    </main>
  );
}
