import { describe, expect, it, vi } from 'vitest';
import { archiveIdleTabs } from './idle-tab-archive';
import type { SavedWindow } from '../domain/session/saved-session';

const DAY = 86_400_000;
const TODAY = 20_000;
const NOW = TODAY * DAY + 5_000;

const window = (...days: number[]): SavedWindow => ({
  tabs: days.map((usedOn, index) => ({
    url: `https://site${String(index)}.example/`,
    title: `Site ${String(index)}`,
    usedOn,
  })),
  active: 0,
});

describe('archiveIdleTabs (FEAT-135)', () => {
  it('CA-01: cada janela grava as paradas num grupo e volta sem elas', () => {
    const save = vi.fn(() => true);
    const result = archiveIdleTabs([window(TODAY, TODAY - 9), window(TODAY, TODAY - 1)], {
      afterDays: 7,
      now: NOW,
      save,
    });
    expect(save).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledWith([
      { url: 'https://site1.example/', title: 'Site 1', favicon: null },
    ]);
    expect(result.map((saved) => saved.tabs.length)).toEqual([1, 2]);
  });

  it('CA-03: desligado não grava nada nem abre a lista', () => {
    const save = vi.fn(() => true);
    const windows = [window(TODAY, 0)];
    expect(archiveIdleTabs(windows, { afterDays: null, now: NOW, save })).toEqual(windows);
    expect(save).not.toHaveBeenCalled();
  });

  it('CA-03: sem aba parada a lista nem é tocada', () => {
    const save = vi.fn(() => true);
    archiveIdleTabs([window(TODAY, TODAY - 6)], { afterDays: 7, now: NOW, save });
    expect(save).not.toHaveBeenCalled();
  });

  it('CA-04: se gravar falha, a janela volta inteira', () => {
    const windows = [window(TODAY, 0, 0)];
    expect(archiveIdleTabs(windows, { afterDays: 30, now: NOW, save: () => false })).toEqual(
      windows,
    );
  });
});
