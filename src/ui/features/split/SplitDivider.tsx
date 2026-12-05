import { useSyncExternalStore } from 'react';
import type { SplitState } from '../../../contracts/browser-state';
import { SIDE_PANEL_WIDTH, clampSplitRatio, splitLeftWidth } from '../../../contracts/layout';
import { t } from '../../i18n';
import type { useCommand } from '../../shared/use-command';

/** Quanto cada seta do teclado move a divisória. */
const KEY_STEP = 0.05;

type SplitDividerProps = {
  split: SplitState;
  /** Um painel da barra ao lado das páginas (FEAT-075) encolhe a área das duas. */
  beside: boolean;
  run: ReturnType<typeof useCommand>;
};

function subscribeResize(onChange: () => void): () => void {
  window.addEventListener('resize', onChange);
  return () => {
    window.removeEventListener('resize', onChange);
  };
}

function useWindowWidth(): number {
  return useSyncExternalStore(subscribeResize, () => window.innerWidth);
}

/**
 * A divisória da tela dividida (FEAT-123), no vão entre as duas páginas. As páginas nativas
 * capturam o mouse, então quem acompanha o arrasto é o processo principal; daqui só sai o início.
 */
export function SplitDivider({ split, beside, run }: SplitDividerProps) {
  const area = Math.max(0, useWindowWidth() - (beside ? SIDE_PANEL_WIDTH : 0));
  const { tabs } = window.glove;
  const setRatio = (ratio: number) => {
    run(tabs.setSplitRatio(clampSplitRatio(ratio)));
  };
  return (
    <div
      className="split-divider"
      role="separator"
      aria-orientation="vertical"
      aria-label={t.tabs.splitDivider}
      aria-description={t.tabs.splitDividerHint}
      aria-valuemin={20}
      aria-valuemax={80}
      aria-valuenow={Math.round(split.ratio * 100)}
      title={t.tabs.splitDividerHint}
      tabIndex={0}
      style={{ left: `${String(splitLeftWidth(area, split.ratio))}px` }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        run(tabs.dragSplit(area));
      }}
      onPointerUp={() => {
        run(tabs.endSplitDrag());
      }}
      onDoubleClick={() => {
        setRatio(0.5);
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') setRatio(split.ratio - KEY_STEP);
        else if (event.key === 'ArrowRight') setRatio(split.ratio + KEY_STEP);
        else if (event.key === 'Home') setRatio(0.5);
        else return;
        event.preventDefault();
      }}
    />
  );
}
