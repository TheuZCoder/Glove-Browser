import { isFilterUpdateDue } from '../domain/blocker/filter-updates';
import type { Logger } from './ports';

/** O que o serviço consulta na lista; o índice real é `DangerIndex` (FEAT-119). */
export type DangerList = { matches(url: string): boolean };
export type LoadedDangerList = { engine: DangerList; updatedAt: number };

export type DangerousSitesOptions = {
  /** A lista guardada (perfil ou instalador); a rede só se não houver e `allowDownload`. */
  load: (allowDownload: boolean) => Promise<LoadedDangerList>;
  download: () => Promise<LoadedDangerList>;
  /** O mesmo interruptor das listas de filtros (FEAT-003, ADR-0005). */
  updatesEnabled: () => boolean;
  now: () => number;
  logger: Logger;
};

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

/**
 * Sites de golpe e de malware (FEAT-119), conferidos no computador: nenhum endereço sai para um
 * serviço de reputação. A lista atualiza junto com as de filtros, e "Abrir mesmo assim" vale para
 * o site até fechar o Glove.
 */
export class DangerousSitesService {
  private list: DangerList | null = null;
  private updatedAt: number | null = null;
  private started: Promise<void> | null = null;
  private updating = false;
  private readonly allowed = new Set<string>();

  constructor(private readonly options: DangerousSitesOptions) {}

  start(): Promise<void> {
    this.started ??= this.options.load(this.options.updatesEnabled()).then(
      (loaded) => {
        this.use(loaded);
      },
      () => {
        this.options.logger.warn('Glove: lista de sites perigosos indisponível.');
      },
    );
    return this.started;
  }

  /** Baixa de novo quando a lista em uso tem 24 h ou mais e a atualização está ligada. */
  async refreshIfDue(): Promise<void> {
    await this.start();
    const due = isFilterUpdateDue({
      enabled: this.options.updatesEnabled(),
      updatedAt: this.updatedAt,
      now: this.options.now(),
    });
    if (!due || this.updating) return;
    this.updating = true;
    try {
      this.use(await this.options.download());
    } catch {
      this.options.logger.warn('Glove: lista de sites perigosos não atualizada.');
    } finally {
      this.updating = false;
    }
  }

  isDangerous(url: string): boolean {
    if (this.list === null) return false;
    const host = hostOf(url);
    if (host === null || this.allowed.has(host)) return false;
    return this.list.matches(url);
  }

  /** O usuário pediu "Abrir mesmo assim": o site abre até fechar o Glove. */
  allow(url: string): void {
    const host = hostOf(url);
    if (host !== null) this.allowed.add(host);
  }

  private use({ engine, updatedAt }: LoadedDangerList): void {
    this.list = engine;
    this.updatedAt = updatedAt;
  }
}
