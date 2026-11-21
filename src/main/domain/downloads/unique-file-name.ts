/** Tentativas antes de desistir de achar um nome livre. */
const MAX_ATTEMPTS = 1000;

/**
 * Primeiro nome livre na pasta: `relatorio.pdf`, `relatorio (1).pdf`, `relatorio (2).pdf`...
 * O número entra antes da última extensão; nomes começados por ponto (`.bashrc`) não têm
 * extensão. Devolve `null` se todas as tentativas estiverem ocupadas.
 */
export function uniqueFileName(
  fileName: string,
  isTaken: (name: string) => boolean,
): string | null {
  if (!isTaken(fileName)) return fileName;
  const dot = fileName.lastIndexOf('.');
  const hasExtension = dot > 0;
  const base = hasExtension ? fileName.slice(0, dot) : fileName;
  const extension = hasExtension ? fileName.slice(dot) : '';
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const candidate = `${base} (${String(attempt)})${extension}`;
    if (!isTaken(candidate)) return candidate;
  }
  return null;
}
