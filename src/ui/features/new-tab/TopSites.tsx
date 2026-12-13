import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { TopSite } from '../../../contracts/history';
import type { GloveError } from '../../../contracts/result';
import { t } from '../../i18n';
import { linkClickHandlers } from '../../shared/new-tab-click';
import { useGloveCall } from '../../shared/use-command';

/**
 * Os sites mais visitados (FEAT-096), lidos do histórico local ao abrir a nova guia; nada fica
 * guardado na UI. `null` enquanto carrega, para os atalhos fixos não piscarem antes.
 */
export function useTopSites(isPrivate: boolean, onError: (error: GloveError) => void) {
  const call = useGloveCall(onError);
  const [sites, setSites] = useState<TopSite[] | null>(isPrivate ? [] : null);
  useEffect(() => {
    if (isPrivate) return;
    let current = true;
    void call(window.glove.history.topSites()).then((result) => {
      if (current) setSites(result ?? []);
    });
    return () => {
      current = false;
    };
  }, [isPrivate, call]);
  return {
    sites,
    hide: async (site: string) => {
      if ((await call(window.glove.history.hideTopSite(site))) === null) return;
      setSites((list) => list?.filter((entry) => entry.site !== site) ?? null);
    },
  };
}

type TopSitesProps = {
  sites: readonly TopSite[];
  onNavigate: (address: string) => void;
  /** Ctrl+clique ou clique do meio (FEAT-153). */
  onOpenInNewTab: (address: string) => void;
  onHide: (site: string) => void;
};

/** A grade dos mais visitados, cada um com "tirar daqui"; a letra do site no lugar do ícone. */
export function TopSites({ sites, onNavigate, onOpenInNewTab, onHide }: TopSitesProps) {
  const text = t.newTabPage.topSites;
  return (
    <>
      <div className="quick-links-label">{text.label}</div>
      <ul className="quick-links top-sites" aria-label={text.listLabel}>
        {sites.map(({ site, url }) => (
          <li className="top-site" key={site}>
            <button
              type="button"
              className="quick-link"
              {...linkClickHandlers(
                () => {
                  onNavigate(url);
                },
                () => {
                  onOpenInNewTab(url);
                },
              )}
            >
              <div className="quick-icon top-site-icon" aria-hidden="true">
                {site.charAt(0).toUpperCase()}
              </div>
              <span className="top-site-name">{site}</span>
            </button>
            <button
              type="button"
              className="top-site-hide"
              title={text.hide(site)}
              aria-label={text.hide(site)}
              onClick={() => {
                onHide(site);
              }}
            >
              <X size={13} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
