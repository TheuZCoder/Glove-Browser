/**
 * O selo da barra de abas mostra só "maior.menor" (0.2.0 → 0.2): a correção (0.2.1) não muda o
 * que a pessoa reconhece como versão. Texto fora do formato sai como veio.
 */
export function badgeVersion(version: string): string {
  const match = /^(\d+)\.(\d+)\./.exec(version);
  return match ? `${match[1]}.${match[2]}` : version;
}
