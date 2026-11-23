const megabytes = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

/** Memória em KB (como o Electron informa) para "123 MB"; `null` vira travessão. */
export function formatMemory(kb: number | null): string {
  return kb === null ? '—' : `${megabytes.format(kb / 1024)} MB`;
}

/** CPU de 0 a 100 por núcleo, como o Electron informa; `null` vira travessão. */
export function formatCpu(value: number | null): string {
  return value === null ? '—' : `${percent.format(value)}%`;
}
