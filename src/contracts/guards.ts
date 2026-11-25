/** Um objeto comum (não `null` nem lista), para ler campos de dados que vêm de fora. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** `value` é um dos itens de `list`. Serve de guarda de tipo, sem `as`. */
export function isOneOf<T>(list: readonly T[], value: unknown): value is T {
  return list.some((item) => item === value);
}
