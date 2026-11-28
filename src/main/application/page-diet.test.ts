import { describe, expect, it, vi } from 'vitest';
import { PageDiet, type PageDietDependencies } from './page-diet';

const MB = 1024 * 1024;

function setup(budget: number | null = 3 * MB) {
  let currentBudget = budget;
  const trimmers = new Map<number, () => void>();
  const deps = {
    budgetBytes: () => currentBudget,
    trim: vi.fn((contentsId: number, onTrimmed: (() => void) | null) => {
      if (onTrimmed) trimmers.set(contentsId, onTrimmed);
      else trimmers.delete(contentsId);
    }),
    listen: vi.fn(),
    onChange: vi.fn(),
  } satisfies PageDietDependencies;
  const diet = new PageDiet(deps);
  diet.reschedule();
  const setBudget = (value: number | null) => {
    currentBudget = value;
    diet.reschedule();
  };
  return { diet, deps, trimmers, setBudget };
}

const page = (contentsId: number, site = 'jornal.test') => ({
  contentsId,
  bytes: 100_000,
  mainFrame: true,
  site,
});
const part = (contentsId: number, bytes: number) => ({
  contentsId,
  bytes,
  mainFrame: false,
  site: null,
});

describe('PageDiet', () => {
  it('CA-01: passou do peso, para o que é dispensável e conta cada pedido parado', () => {
    const { diet, deps, trimmers } = setup();
    diet.received(page(1));
    diet.received(part(1, 2 * MB));
    expect(deps.trim).not.toHaveBeenCalled();
    expect(diet.trimmedOf(1)).toBeNull();

    diet.received(part(1, 2 * MB));
    expect(deps.trim).toHaveBeenCalledWith(1, expect.any(Function));
    expect(diet.trimmedOf(1)).toBe(0);
    trimmers.get(1)?.();
    trimmers.get(1)?.();
    expect(diet.trimmedOf(1)).toBe(2);
  });

  it('CA-02: página nova começa do zero e solta a dieta', () => {
    const { diet, deps } = setup();
    diet.received(page(1));
    diet.received(part(1, 4 * MB));
    diet.received(page(1, 'outro.test'));
    expect(deps.trim).toHaveBeenLastCalledWith(1, null);
    expect(diet.trimmedOf(1)).toBeNull();
  });

  it('CA-03: liberar o site solta as páginas dele e vale para as próximas', () => {
    const { diet, deps } = setup();
    diet.received(page(1));
    diet.received(part(1, 4 * MB));
    diet.release('jornal.test');
    expect(deps.trim).toHaveBeenLastCalledWith(1, null);
    diet.received(page(1));
    diet.received(part(1, 4 * MB));
    expect(diet.trimmedOf(1)).toBeNull();
  });

  it('CA-04: fora do perfil Economia, nada é ouvido nem contado', () => {
    const { diet, deps, setBudget } = setup(null);
    expect(deps.listen).not.toHaveBeenCalled();
    diet.received(page(1));
    diet.received(part(1, 40 * MB));
    expect(diet.trimmedOf(1)).toBeNull();

    setBudget(3 * MB);
    expect(deps.listen).toHaveBeenLastCalledWith(true);
    diet.received(page(1));
    diet.received(part(1, 4 * MB));
    setBudget(null);
    expect(deps.listen).toHaveBeenLastCalledWith(false);
    expect(deps.trim).toHaveBeenLastCalledWith(1, null);
    expect(diet.trimmedOf(1)).toBeNull();
  });

  it('o conteúdo fechado sai da conta', () => {
    const { diet, deps } = setup();
    diet.received(page(1));
    diet.received(part(1, 4 * MB));
    diet.forget(1);
    expect(deps.trim).toHaveBeenLastCalledWith(1, null);
    expect(diet.trimmedOf(1)).toBeNull();
  });

  it('resposta de conteúdo sem página conhecida é ignorada', () => {
    const { diet, deps } = setup();
    diet.received(part(9, 40 * MB));
    expect(deps.trim).not.toHaveBeenCalled();
  });
});
