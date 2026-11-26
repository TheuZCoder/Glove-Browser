import { describe, expect, it } from 'vitest';
import { ConnectionLog } from './connection-log';

const entry = (at: number) =>
  ({ at, purpose: 'filter-lists', destination: 'https://x/y', outcome: 'ok' }) as const;

describe('ConnectionLog (FEAT-051)', () => {
  it('lista do mais novo ao mais antigo, com ids crescentes', () => {
    const log = new ConnectionLog();
    log.record(entry(1));
    log.record(entry(2));
    expect(log.list().map(({ at, id }) => [at, id])).toEqual([
      [2, 2],
      [1, 1],
    ]);
  });

  it('esquece os mais antigos acima do limite (CA-04)', () => {
    const log = new ConnectionLog(3);
    for (let at = 1; at <= 5; at++) log.record(entry(at));
    expect(log.list().map(({ at }) => at)).toEqual([5, 4, 3]);
  });
});
