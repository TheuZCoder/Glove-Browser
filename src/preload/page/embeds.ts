import { ipcRenderer } from 'electron';
import { EMBED_CHANNELS, MAX_EMBED_URL, type BlockedEmbed } from '../../contracts/embeds';

/**
 * Incorporados só ao clicar (FEAT-121): o processo principal para o quadro do serviço e conta a
 * este script, que põe no lugar do `iframe` um retângulo do mesmo tamanho com o botão. O clique
 * (de verdade, não de script) libera um carregamento, e o mesmo `iframe` volta para o lugar.
 */

const STYLE = `
:host { all: initial; }
.box {
  box-sizing: border-box; width: 100%; height: 100%; overflow: hidden;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
  padding: 12px; border: 1px solid #3a3b40; border-radius: 8px;
  background: #1f2023; color: #e8e8ea; text-align: center;
  font: 14px/1.4 system-ui, sans-serif;
}
button {
  font: inherit; font-weight: 600; cursor: pointer; padding: 8px 14px;
  border: 0; border-radius: 6px; background: #e8e8ea; color: #111214;
}
button:focus-visible { outline: 2px solid #7ab7ff; outline-offset: 2px; }
button:disabled { cursor: progress; opacity: 0.7; }
small { color: #b4b5ba; max-width: 36em; }
`;

/** Quadros que estão fora da página esperando o clique. */
const waiting = new WeakSet<HTMLIFrameElement>();

function isBlockedEmbed(value: unknown): value is BlockedEmbed {
  if (typeof value !== 'object' || value === null) return false;
  const { url, label, service } = value as Record<string, unknown>;
  return (
    typeof url === 'string' &&
    url.length <= MAX_EMBED_URL &&
    typeof label === 'string' &&
    typeof service === 'string'
  );
}

/** O retângulo ocupa o mesmo lugar e o mesmo tamanho do quadro. */
function sizeLike(box: HTMLElement, frame: HTMLIFrameElement): void {
  const computed = getComputedStyle(frame);
  const { style } = box;
  style.display = computed.display === 'inline' ? 'inline-block' : computed.display;
  style.boxSizing = 'border-box';
  style.width = `${String(frame.offsetWidth || Number(frame.width) || 300)}px`;
  style.height = `${String(frame.offsetHeight || Number(frame.height) || 150)}px`;
  style.maxWidth = '100%';
  style.verticalAlign = 'top';
  style.position = computed.position;
  for (const side of ['top', 'right', 'bottom', 'left'] as const) style[side] = computed[side];
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function placeholderFor(frame: HTMLIFrameElement, embed: BlockedEmbed): HTMLElement {
  const host = document.createElement('div');
  sizeLike(host, frame);
  const root = host.attachShadow({ mode: 'closed' });
  const box = element('div');
  box.className = 'box';
  const button = element('button', embed.label);
  button.type = 'button';
  button.addEventListener('click', (event) => {
    if (!event.isTrusted) return;
    button.disabled = true;
    void ipcRenderer.invoke(EMBED_CHANNELS.load, embed.url).then((allowed: unknown) => {
      if (allowed !== true) {
        button.disabled = false;
        return;
      }
      waiting.delete(frame);
      host.replaceWith(frame);
    });
  });
  box.append(
    element('strong', embed.service),
    button,
    element('small', `O ${embed.service} só fica sabendo desta visita se você carregar.`),
  );
  root.append(element('style', STYLE), box);
  return host;
}

function replaceBlocked(embed: BlockedEmbed): void {
  for (const frame of document.querySelectorAll('iframe')) {
    if (frame.src !== embed.url || waiting.has(frame)) continue;
    waiting.add(frame);
    frame.replaceWith(placeholderFor(frame, embed));
  }
}

/** Começa a pôr o botão no lugar dos quadros parados; uma vez por documento. */
export function watchBlockedEmbeds(): void {
  ipcRenderer.on(EMBED_CHANNELS.blocked, (_event, embed: unknown) => {
    if (isBlockedEmbed(embed)) replaceBlocked(embed);
  });
}
