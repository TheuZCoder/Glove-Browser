import { t } from '../../i18n';
import { SiteList } from '../../shared/SiteList';

/** Os sites com chamadas e jogos na nuvem por UDP (FEAT-163); liga-se pelo escudo da barra. */
export function UdpSitesSection({ sites }: { sites: readonly string[] }) {
  const text = t.settings.udpSites;
  return (
    <section aria-labelledby="settings-udp-sites">
      <h3 id="settings-udp-sites">{text.title}</h3>
      <p className="settings-note">{text.intro}</p>
      <p className="settings-note">{text.howTo}</p>
      <SiteList
        label={text.sitesTitle}
        sites={sites}
        empty={text.sitesEmpty}
        actionLabel={text.removeSite}
        actionText={text.removeSiteShort}
        onAction={(site) => {
          void window.glove.settings.removeUdpSite(site);
        }}
      />
    </section>
  );
}
