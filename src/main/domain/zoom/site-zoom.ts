/**
 * Zoom por site (FEAT-022, RF-NAV-08). Os passos são os do Chrome, para o usuário reconhecer
 * os valores. 1 é 100%: um site em 100% não é guardado.
 */
export const ZOOM_STEPS = [
  0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5,
] as const;

export const DEFAULT_ZOOM = 1;
/** Mais sites que isto e os mais antigos são esquecidos: o arquivo de preferências fica pequeno. */
export const MAX_SITE_ZOOMS = 500;

/** Zoom guardado por domínio registrável (`example.com`). */
export type SiteZooms = Readonly<Record<string, number>>;

/** O passo seguinte (`1`) ou anterior (`-1`); nas pontas, fica onde está. */
export function stepZoom(current: number, direction: 1 | -1): number {
  if (direction === 1) return ZOOM_STEPS.find((step) => step > current + 1e-6) ?? current;
  return [...ZOOM_STEPS].reverse().find((step) => step < current - 1e-6) ?? current;
}

export function isZoomStep(value: unknown): value is number {
  return typeof value === 'number' && (ZOOM_STEPS as readonly number[]).includes(value);
}

const SITE = /^[a-z0-9.:-]{1,253}$/;

/** Guarda (ou esquece, em 100%) o zoom de um site, mantendo os mais recentes no fim. */
export function withSiteZoom(zooms: SiteZooms, site: string, factor: number): SiteZooms {
  const rest = Object.entries(zooms).filter(([key]) => key !== site);
  if (factor !== DEFAULT_ZOOM) rest.push([site, factor]);
  return Object.fromEntries(rest.slice(-MAX_SITE_ZOOMS));
}

/** Lê o que foi salvo, descartando sites e valores inválidos e o que passar do limite. */
export function normalizeSiteZooms(raw: unknown): SiteZooms {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const entries = Object.entries(raw as Record<string, unknown>).filter(
    (entry): entry is [string, number] =>
      SITE.test(entry[0]) && isZoomStep(entry[1]) && entry[1] !== DEFAULT_ZOOM,
  );
  return Object.fromEntries(entries.slice(-MAX_SITE_ZOOMS));
}

/** Zoom guardado para o site. `Object.hasOwn` evita ler `constructor` e afins do protótipo. */
export function zoomFor(zooms: SiteZooms, site: string): number | undefined {
  return Object.hasOwn(zooms, site) ? zooms[site] : undefined;
}

/** Onde o gerenciador de abas lê e grava o zoom de cada site. */
export type SiteZoomStore = {
  get(site: string): number | undefined;
  set(site: string, factor: number): void;
};

/** Zoom só na memória, para a janela privada: some quando ela fecha. */
export function memorySiteZoom(): SiteZoomStore {
  let zooms: SiteZooms = {};
  return {
    get: (site) => zoomFor(zooms, site),
    set: (site, factor) => {
      zooms = withSiteZoom(zooms, site, factor);
    },
  };
}
