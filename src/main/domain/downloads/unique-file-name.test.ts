import { describe, expect, it } from 'vitest';
import { uniqueFileName } from './unique-file-name';

const takenIn = (...names: string[]) => {
  const taken = new Set(names);
  return (name: string) => taken.has(name);
};

describe('uniqueFileName', () => {
  it('usa o nome original quando está livre', () => {
    expect(uniqueFileName('relatorio.pdf', takenIn())).toBe('relatorio.pdf');
  });

  it('numera antes da última extensão', () => {
    expect(uniqueFileName('relatorio.pdf', takenIn('relatorio.pdf'))).toBe('relatorio (1).pdf');
    expect(uniqueFileName('relatorio.pdf', takenIn('relatorio.pdf', 'relatorio (1).pdf'))).toBe(
      'relatorio (2).pdf',
    );
    expect(uniqueFileName('copia.tar.gz', takenIn('copia.tar.gz'))).toBe('copia.tar (1).gz');
  });

  it('arquivo sem extensão ou começado por ponto', () => {
    expect(uniqueFileName('LEIAME', takenIn('LEIAME'))).toBe('LEIAME (1)');
    expect(uniqueFileName('.env', takenIn('.env'))).toBe('.env (1)');
  });

  it('desiste quando todos os nomes estão ocupados', () => {
    expect(uniqueFileName('a.txt', () => true)).toBeNull();
  });
});
