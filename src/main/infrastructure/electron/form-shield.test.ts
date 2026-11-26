import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ ipcMain: { on: vi.fn() }, webContents: { fromId: vi.fn() } }));

const { bodyOf, fieldsOf, nodeHasher } = await import('./form-shield');

describe('escudo de formulário: adaptador (FEAT-055)', () => {
  it('confere o que a página manda', () => {
    expect(fieldsOf([{ kind: 'password', value: 'segredo' }])).toEqual([
      { kind: 'password', value: 'segredo' },
    ]);
    expect(fieldsOf([{ kind: 'outro', value: 'x' }])).toBeNull();
    expect(fieldsOf([{ kind: 'text', value: 'x'.repeat(513) }])).toBeNull();
    expect(fieldsOf('texto')).toBeNull();
    expect(fieldsOf(Array.from({ length: 9 }, () => ({ kind: 'text', value: 'a' })))).toBeNull();
  });

  it('junta o corpo do pedido até o limite', () => {
    const uploadData = [{ bytes: Buffer.from('em=maria') }, { bytes: Buffer.from('@x.com') }];
    expect(bodyOf({ uploadData })).toBe('em=maria@x.com');
    expect(bodyOf({ uploadData: [{ bytes: Buffer.alloc(100_000, 97) }] })).toHaveLength(65_536);
    expect(bodyOf({})).toBe('');
  });

  it('usa os hashes do Node, em hexadecimal', () => {
    expect(nodeHasher('sha256', 'maria@exemplo.com')).toMatch(/^[0-9a-f]{64}$/);
    expect(nodeHasher('md5', 'abc')).toBe('900150983cd24fb0d6963f7d28e17f72');
  });
});
