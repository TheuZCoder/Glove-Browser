import { describe, expect, it, vi } from 'vitest';
import { shareProcessPerSite } from './process-model';

describe('shareProcessPerSite (FEAT-064)', () => {
  it('liga o processo por site do Chromium', () => {
    const appendSwitch = vi.fn();
    shareProcessPerSite({ appendSwitch });
    expect(appendSwitch).toHaveBeenCalledWith('process-per-site');
  });
});
