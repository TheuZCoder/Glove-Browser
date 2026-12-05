import { describe, expect, it } from 'vitest';
import { seal, unseal } from './sealed-file';

// Custo baixo só no teste: o formato e a conferência são os mesmos.
const FAST = { log2N: 4, r: 8, p: 1 };
const PLAIN = Buffer.from('{"favoritos":"çãõ"}', 'utf8');

describe('arquivo cifrado do backup', () => {
  it('abre com a mesma senha e devolve o conteúdo igual', async () => {
    const file = await seal(PLAIN, 'senha-boa-123', FAST);
    expect(file.subarray(0, 5).toString('ascii')).toBe('GLOVE');
    expect(file.includes(PLAIN)).toBe(false);
    expect(await unseal(file, 'senha-boa-123')).toEqual(PLAIN);
  });

  it('dois backups do mesmo conteúdo saem diferentes (sal e nonce novos)', async () => {
    const [a, b] = await Promise.all([
      seal(PLAIN, 'x'.repeat(8), FAST),
      seal(PLAIN, 'x'.repeat(8), FAST),
    ]);
    expect(a.equals(b)).toBe(false);
  });

  it('senha errada, texto mexido ou cabeçalho mexido dão WRONG_PASSWORD', async () => {
    const file = await seal(PLAIN, 'senha-boa-123', FAST);
    await expect(unseal(file, 'senha-ruim-123')).rejects.toMatchObject({ code: 'WRONG_PASSWORD' });
    const body = Buffer.from(file);
    body[body.length - 20] = (body[body.length - 20] ?? 0) ^ 1;
    await expect(unseal(body, 'senha-boa-123')).rejects.toMatchObject({ code: 'WRONG_PASSWORD' });
    const salt = Buffer.from(file);
    salt[12] = (salt[12] ?? 0) ^ 1;
    await expect(unseal(salt, 'senha-boa-123')).rejects.toMatchObject({ code: 'WRONG_PASSWORD' });
  });

  it('recusa o que não é backup, versão desconhecida e custo exagerado', async () => {
    await expect(unseal(Buffer.from('não é backup nenhum, só texto'), 'x')).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
    const file = await seal(PLAIN, 'senha-boa-123', FAST);
    const newer = Buffer.from(file);
    newer[5] = 2;
    await expect(unseal(newer, 'senha-boa-123')).rejects.toThrow(/mais nova/);
    const costly = Buffer.from(file);
    costly[6] = 30;
    await expect(unseal(costly, 'senha-boa-123')).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  });
});
