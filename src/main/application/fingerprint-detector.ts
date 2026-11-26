import type { FingerprintTechnique } from '../../contracts/fingerprinting';
import { siteOf } from '../domain/blocker/site';
import { isFingerprinter } from '../domain/fingerprinting/fingerprint-judge';

export type FingerprintDetectorDependencies = {
  /** Domínios já aprendidos (preferências). */
  learned: () => readonly string[];
  /** Aprende o domínio: grava e passa a bloqueá-lo a partir da próxima página. */
  learn: (site: string) => Promise<void>;
  /** A proteção vale na página: bloqueador ligado e site sem exceção. */
  protects: (contentsId: number, pageUrl: string) => boolean;
  /** A aba é de janela normal: privadas e Tor avisam, mas não deixam rastro na lista. */
  remembers: (contentsId: number) => boolean;
  /** Conta à aba que o domínio foi pego medindo o aparelho. */
  onDetected: (contentsId: number, site: string) => void;
};

type PageSignals = { site: string; bySite: Map<string, Set<FingerprintTechnique>> };

/**
 * Detector de fingerprinting que aprende (FEAT-057, RF-PRV-19). A sonda das páginas conta, por
 * script, as técnicas típicas (canvas com texto, nome da placa de vídeo, áudio fora do
 * alto-falante, varredura de fontes). Um domínio de outro site que junta duas na mesma página é
 * aprendido: entra na lista local e o bloqueador o barra dali em diante. Nada sai do computador.
 */
export class FingerprintDetector {
  private readonly pages = new Map<number, PageSignals>();

  constructor(private readonly deps: FingerprintDetectorDependencies) {}

  async signal(
    contentsId: number,
    pageUrl: string,
    scriptUrl: string,
    technique: FingerprintTechnique,
  ): Promise<void> {
    const page = siteOf(pageUrl);
    const script = siteOf(scriptUrl);
    if (page === null || script === null || script === page) return;
    const techniques = this.techniquesOf(contentsId, page, script);
    techniques.add(technique);
    if (!isFingerprinter(script, techniques) || techniques.size !== 2) return;
    // Uma vez por domínio e página: a terceira técnica não avisa de novo.
    if (!this.deps.protects(contentsId, pageUrl)) return;
    this.deps.onDetected(contentsId, script);
    if (this.deps.remembers(contentsId) && !this.deps.learned().includes(script)) {
      await this.deps.learn(script);
    }
  }

  /** A página trocou de documento ou fechou. */
  forget(contentsId: number): void {
    this.pages.delete(contentsId);
  }

  private techniquesOf(
    contentsId: number,
    page: string,
    script: string,
  ): Set<FingerprintTechnique> {
    let signals = this.pages.get(contentsId);
    if (signals?.site !== page) {
      signals = { site: page, bySite: new Map() };
      this.pages.set(contentsId, signals);
    }
    let techniques = signals.bySite.get(script);
    if (!techniques) {
      techniques = new Set();
      signals.bySite.set(script, techniques);
    }
    return techniques;
  }
}
