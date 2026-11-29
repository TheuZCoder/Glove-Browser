import { describe, expect, it } from 'vitest';
import { backupFileName, parseBackupContents } from './backup-contents';

describe('conteúdo do backup', () => {
  it('lê o envelope e recusa outro formato, outra versão ou texto que não é JSON', () => {
    const good = {
      format: 'glove-backup',
      version: 1,
      createdAt: '2026-11-29T10:00:00.000Z',
      bookmarksHtml: '',
      preferences: { version: 24 },
      customFilters: { rules: '', lists: [] },
    };
    expect(parseBackupContents(JSON.stringify(good))).toEqual(good);
    expect(parseBackupContents(JSON.stringify({ ...good, format: 'outro' }))).toBeNull();
    expect(parseBackupContents(JSON.stringify({ ...good, version: 2 }))).toBeNull();
    expect(parseBackupContents('{nada')).toBeNull();
  });

  it('sugere o nome com a data', () => {
    expect(backupFileName(new Date(2026, 0, 5, 23, 59))).toBe('glove-backup-2026-01-05.glove');
  });
});
