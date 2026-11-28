/**
 * Razão de contraste da WCAG 2.1 entre duas cores calculadas pelo navegador
 * (`getComputedStyle`, no formato `rgb(r, g, b)` ou `rgba(r, g, b, a)`). Cores com
 * transparência não são aceitas: o resultado dependeria do que está atrás.
 */
export function contrastRatio(foreground: string, background: string): number {
  const first = luminance(foreground);
  const second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function luminance(color: string): number {
  const [red, green, blue] = channels(color);
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

/** Canal sRGB (0–255) em luz linear, como a WCAG define. */
function linear(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.039_28 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function channels(color: string): [number, number, number] {
  const match = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(color);
  if (!match || (match[4] !== undefined && Number(match[4]) !== 1)) {
    throw new Error(`cor opaca esperada, veio "${color}"`);
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}
