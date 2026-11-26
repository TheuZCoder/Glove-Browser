/** Um domínio que o bloqueador barrou em vários sites que você abriu (FEAT-056). */
export type TrackerSighting = {
  tracker: string;
  /** Sites diferentes em que ele apareceu no período. */
  sites: number;
  /** Alguns desses sites, do mais recente ao mais antigo. */
  recentSites: string[];
  lastSeen: number;
};

/** "Quem te segue": os domínios barrados que mais apareceram entre sites, desde `since`. */
export type TrackerReport = { since: number; trackers: TrackerSighting[] };

/** Com quem a página tentou falar e foi barrada, e quantas vezes (o "recibo"). */
export type ReceiptEntry = { site: string; count: number };
