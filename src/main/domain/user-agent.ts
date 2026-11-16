const ELECTRON_TOKEN = /\s+Electron\/\S+/i;
const CHROME_VERSION = /Chrome\/(\d+)\.[\d.]+/;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Remove do User-Agent o que identifica o Glove e o Electron (RF-PRV-05) e reduz a versão do
 * Chrome a `MAJOR.0.0.0`, como o próprio Chrome faz. Assim o Glove se parece com um Chrome comum
 * e não vira um traço raro de fingerprint.
 */
export function toNeutralUserAgent(userAgent: string, appNames: readonly string[]): string {
  let neutral = userAgent.replace(ELECTRON_TOKEN, '');
  for (const name of appNames) {
    neutral = neutral.replace(new RegExp(`\\s+${escapeRegExp(name)}/\\S+`, 'i'), '');
  }
  return neutral
    .replace(CHROME_VERSION, 'Chrome/$1.0.0.0')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
