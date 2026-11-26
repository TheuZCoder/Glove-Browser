import { describe, expect, it } from 'vitest';
import type { PermissionUse } from '../../../contracts/permission-diary';
import { mergeDiary } from './permission-diary';

const use = (startedAt: number, endedAt: number | null): PermissionUse => ({
  site: 'a.test',
  kind: 'camera',
  startedAt,
  endedAt,
});

describe('mergeDiary (FEAT-062)', () => {
  it('põe os usos em andamento antes, do mais recente ao antigo, e corta no limite', () => {
    expect(mergeDiary([use(1, null), use(5, null)], [use(9, 10), use(2, 3)], 3)).toEqual([
      use(5, null),
      use(1, null),
      use(9, 10),
    ]);
  });
});
