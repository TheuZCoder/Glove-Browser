/** O host de um endereço, para mostrar ao lado do título; o texto todo se não for um endereço. */
export function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
