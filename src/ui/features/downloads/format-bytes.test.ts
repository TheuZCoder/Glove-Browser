import { describe, expect, it } from 'vitest';
import { formatBytes } from './format-bytes';

describe('formatBytes', () => {
  it.each([
    [0, '0 B'],
    [512, '512 B'],
    [1536, '1,5 KB'],
    [10 * 1024, '10 KB'],
    [5.25 * 1024 * 1024, '5,3 MB'],
    [3 * 1024 ** 3, '3,0 GB'],
    [-1, '0 B'],
  ])('%d bytes = %s', (bytes, text) => {
    expect(formatBytes(bytes)).toBe(text);
  });
});
