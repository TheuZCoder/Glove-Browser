const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;

/** Tamanho legível em pt-BR: `512 B`, `1,5 KB`, `12 MB`. Uma casa decimal abaixo de 10. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = unit === 0 || value >= 10 ? 0 : 1;
  const text = value.toLocaleString('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${text} ${UNITS[unit] ?? 'B'}`;
}
