import { describe, expect, it } from 'vitest';
import { isPageFailure, pageGoneKind } from './page-failure';

describe('pageGoneKind (FEAT-044)', () => {
  it('saída normal do processo não é erro', () => {
    expect(pageGoneKind('clean-exit')).toBeNull();
  });

  it.each(['oom', 'memory-eviction'])('%s é falta de memória', (reason) => {
    expect(pageGoneKind(reason)).toBe('out-of-memory');
  });

  it.each(['crashed', 'abnormal-exit', 'killed', 'launch-failed', 'integrity-failure', 'novo'])(
    '%s é queda da página',
    (reason) => {
      expect(pageGoneKind(reason)).toBe('crashed');
    },
  );
});

describe('isPageFailure', () => {
  it('só as falhas do processo pedem um processo novo', () => {
    expect(isPageFailure('crashed')).toBe(true);
    expect(isPageFailure('out-of-memory')).toBe(true);
    expect(isPageFailure('unresponsive')).toBe(true);
    expect(isPageFailure('dns')).toBe(false);
    expect(isPageFailure('unknown')).toBe(false);
  });
});
