/**
 * Posição final de uma aba arrastada (FEAT-015). `slot` é o vão onde ela foi solta: 0 antes da
 * primeira aba, `n` depois da última. Como a aba sai do lugar antes de entrar no vão, os vãos
 * depois dela valem uma posição a menos. Devolve `null` quando a aba volta para onde estava.
 */
export function dropPosition(from: number, slot: number): number | null {
  const to = slot > from ? slot - 1 : slot;
  return to === from ? null : to;
}

/** Vão mais perto do ponteiro: metade esquerda da aba é antes dela, metade direita é depois. */
export function slotAt(index: number, pointerX: number, left: number, width: number): number {
  return pointerX < left + width / 2 ? index : index + 1;
}
