import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ ipcMain: { on: vi.fn() } }));

const { signalOf } = await import('./fingerprint-signals');

describe('sinais de fingerprinting: adaptador (FEAT-057)', () => {
  it('confere o que a página manda', () => {
    expect(signalOf({ scriptUrl: 'https://fp.test/fp.js', technique: 'audio' })).toEqual({
      scriptUrl: 'https://fp.test/fp.js',
      technique: 'audio',
    });
    expect(signalOf({ scriptUrl: 'https://fp.test/fp.js', technique: 'battery' })).toBeNull();
    expect(signalOf({ scriptUrl: 'x'.repeat(2049), technique: 'canvas' })).toBeNull();
    expect(signalOf(null)).toBeNull();
  });
});
