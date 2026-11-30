import { describe, expect, it } from 'vitest';
import { frameToFloat, frameVideosOf, miniPlayerStateOf } from './mini-player';

const frame = (playing: number, paused = 0, floating = false) => ({ playing, paused, floating });

describe('modo mini: o que a página informou (FEAT-125)', () => {
  it('aceita só o relatório com a forma esperada', () => {
    expect(frameVideosOf(frame(100, 0, true))).toEqual(frame(100, 0, true));
    expect(frameVideosOf(null)).toBeNull();
    expect(frameVideosOf('ok')).toBeNull();
    expect(frameVideosOf({ playing: -1, paused: 0, floating: false })).toBeNull();
    expect(frameVideosOf({ playing: Number.NaN, paused: 0, floating: false })).toBeNull();
    expect(frameVideosOf({ playing: 1e12, paused: 0, floating: false })).toBeNull();
    expect(frameVideosOf({ playing: 1, paused: 0, floating: 'sim' })).toBeNull();
  });

  it('CA-01: o estado junta os quadros: flutuando, tocando ou nada', () => {
    expect(miniPlayerStateOf([])).toBe('none');
    expect(miniPlayerStateOf([frame(0, 500), null])).toBe('none');
    expect(miniPlayerStateOf([frame(0), frame(300)])).toBe('available');
    expect(miniPlayerStateOf([frame(300), frame(0, 0, true)])).toBe('open');
  });

  it('CA-02: flutua o maior vídeo tocando, mesmo que um pausado seja maior', () => {
    expect(frameToFloat([frame(0, 900_000), frame(200), frame(400)])).toBe(2);
  });

  it('CA-02: sem vídeo tocando, flutua o maior pausado; sem vídeo, nenhum', () => {
    expect(frameToFloat([frame(0, 100), null, frame(0, 300)])).toBe(2);
    expect(frameToFloat([frame(0), null])).toBeNull();
  });
});
