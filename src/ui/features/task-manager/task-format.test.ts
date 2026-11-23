import { describe, expect, it } from 'vitest';
import { formatCpu, formatMemory } from './task-format';

describe('formatos do gerenciador de tarefas', () => {
  it('memória em MB, sem casas', () => {
    expect(formatMemory(153_600)).toBe('150 MB');
    expect(formatMemory(1_572_864)).toBe('1.536 MB');
    expect(formatMemory(null)).toBe('—');
  });

  it('CPU com uma casa, vírgula decimal', () => {
    expect(formatCpu(3.14)).toBe('3,1%');
    expect(formatCpu(0)).toBe('0%');
    expect(formatCpu(null)).toBe('—');
  });
});
