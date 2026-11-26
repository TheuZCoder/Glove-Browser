import { describe, expect, it, vi } from 'vitest';
import type { PermissionUse } from '../../contracts/permission-diary';
import { PermissionDiary } from './permission-diary';
import type { PermissionDiaryRepository } from './ports';

function setup() {
  let now = 1_000;
  const stored: PermissionUse[] = [];
  const repository: PermissionDiaryRepository = {
    record: vi.fn((uses: readonly PermissionUse[]) => {
      stored.unshift(...uses);
    }),
    list: vi.fn(() => [...stored]),
    removeMatching: vi.fn(),
  };
  let open: PermissionDiaryRepository | null = repository;
  const diary = new PermissionDiary({ repository: () => open, now: () => now });
  return {
    diary,
    repository,
    tick: (ms: number) => {
      now += ms;
    },
    closeFile: () => {
      open = null;
    },
  };
}

describe('PermissionDiary (FEAT-062)', () => {
  it('CA-01: grava site, permissão, início e fim quando a aba troca de página', () => {
    const { diary, repository, tick } = setup();
    diary.started(7, 'meet.test', ['camera', 'microphone']);
    tick(60_000);
    // O Chromium pede de novo a cada getUserMedia: não abre outro uso.
    diary.started(7, 'meet.test', ['camera']);
    expect(repository.record).not.toHaveBeenCalled();
    tick(60_000);
    diary.ended(7);
    expect(repository.record).toHaveBeenCalledWith([
      { site: 'meet.test', kind: 'camera', startedAt: 1_000, endedAt: 121_000 },
      { site: 'meet.test', kind: 'microphone', startedAt: 1_000, endedAt: 121_000 },
    ]);
    diary.ended(7);
    expect(repository.record).toHaveBeenCalledOnce();
  });

  it('CA-02: o que está em uso aparece primeiro, sem fim', () => {
    const { diary, tick } = setup();
    diary.started(1, 'antigo.test', ['geolocation']);
    tick(10);
    diary.ended(1);
    diary.started(2, 'meet.test', ['microphone']);
    expect(diary.read().uses).toEqual([
      { site: 'meet.test', kind: 'microphone', startedAt: 1_010, endedAt: null },
      { site: 'antigo.test', kind: 'geolocation', startedAt: 1_000, endedAt: 1_010 },
    ]);
  });

  it('CA-03: ao sair, os usos abertos terminam e vão para o arquivo', () => {
    const { diary, repository } = setup();
    diary.started(1, 'a.test', ['camera']);
    diary.started(2, 'b.test', ['microphone']);
    diary.endAll();
    expect(repository.record).toHaveBeenCalledTimes(2);
    expect(diary.read().uses.every(({ endedAt }) => endedAt !== null)).toBe(true);
  });

  it('CA-04: limpar o histórico do site esquece também o uso em andamento', () => {
    const { diary, repository } = setup();
    diary.started(1, 'a.test', ['camera']);
    diary.started(2, 'b.test', ['camera']);
    diary.removeMatching({ since: null, site: 'a.test' });
    expect(repository.removeMatching).toHaveBeenCalledWith({ since: null, site: 'a.test' });
    expect(diary.read().uses.map(({ site }) => site)).toEqual(['b.test']);
  });

  it('sem o arquivo aberto, nada é guardado nem na memória', () => {
    const { diary, closeFile } = setup();
    closeFile();
    diary.started(1, 'a.test', ['camera']);
    expect(diary.read().uses).toEqual([]);
  });
});
