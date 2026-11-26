import { savePreferences, type PreferencesStore } from '../application/save-preferences';
import { withSiteZoom, zoomFor, type SiteZoomStore } from '../domain/zoom/site-zoom';

/** Zoom por site das janelas normais, guardado nas preferências (FEAT-022). */
export function preferencesSiteZoom(store: PreferencesStore): SiteZoomStore {
  return {
    get: (site) => zoomFor(store.current().siteZoom, site),
    set: (site, factor) => {
      // `savePreferences` já registra a falha; o zoom continua valendo nesta sessão.
      savePreferences(store, {
        siteZoom: withSiteZoom(store.current().siteZoom, site, factor),
      }).catch(() => undefined);
    },
  };
}
