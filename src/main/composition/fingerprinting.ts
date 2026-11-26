import type { BlockerService } from '../application/blocker-service';
import { FingerprintDetector } from '../application/fingerprint-detector';
import { savePreferences, type PreferencesStore } from '../application/save-preferences';
import { normalizeExceptions } from '../domain/blocker/site-exceptions';
import { learnedRule } from '../domain/fingerprinting/fingerprint-judge';
import type { GhosteryBlocker } from '../infrastructure/blocker/ghostery-blocker';
import { listenFingerprintSignals } from '../infrastructure/electron/fingerprint-signals';
import type { IpcHandlers } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

export type FingerprintingSources = {
  runtimes: () => BrowserRuntime[];
  blocker: Pick<BlockerService, 'protects'>;
  contentBlocker: Pick<GhosteryBlocker, 'setLearnedRules'>;
  store: PreferencesStore;
  publish: () => void;
};

/**
 * Detector de fingerprinting que aprende (FEAT-057): a lista fica nas preferências e vira regra
 * do bloqueador. Só janelas normais aumentam a lista; privadas e Tor só avisam.
 */
export function createFingerprinting({
  runtimes,
  blocker,
  contentBlocker,
  store,
  publish,
}: FingerprintingSources) {
  const ownerOf = (contentsId: number) =>
    runtimes().find(({ tabs }) => tabs.ownsContents(contentsId));
  const applyLearned = () => {
    contentBlocker.setLearnedRules(store.current().learnedFingerprinters.map(learnedRule));
  };
  const saveLearned = async (sites: readonly string[]) => {
    await savePreferences(store, { learnedFingerprinters: normalizeExceptions(sites) });
    applyLearned();
    publish();
  };
  const detector = new FingerprintDetector({
    learned: () => store.current().learnedFingerprinters,
    learn: (site) =>
      saveLearned([...store.current().learnedFingerprinters, site]).catch(() => undefined),
    protects: (contentsId, pageUrl) => {
      const owner = ownerOf(contentsId);
      return owner !== undefined && blocker.protects(pageUrl, owner.scope);
    },
    remembers: (contentsId) => {
      const owner = ownerOf(contentsId);
      return owner?.scope === 'normal' && !owner.tor;
    },
    onDetected: (contentsId, site) => {
      ownerOf(contentsId)?.tabs.recordFinding(contentsId, 'fingerprinters', site);
    },
  });
  listenFingerprintSignals(detector);
  return {
    /** Depois de ler as preferências: a lista vale desde a primeira página. */
    applyLearned,
    handlers: (): Pick<IpcHandlers, 'settings:forget-fingerprinter'> => ({
      'settings:forget-fingerprinter': (site) =>
        saveLearned(store.current().learnedFingerprinters.filter((entry) => entry !== site)),
    }),
  };
}
