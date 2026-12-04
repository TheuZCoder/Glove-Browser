/**
 * Serviços cujo quadro incorporado só carrega ao clicar (FEAT-121). Cada quadro de fora é um
 * processo com o player ou o script inteiro do serviço, mesmo que o usuário nunca role até ele.
 */
export type EmbedService = {
  /** Nome do serviço, como o usuário conhece. */
  name: string;
  /** O que o quadro mostra: vira o texto do botão ("Carregar vídeo do YouTube"). */
  kind: 'vídeo' | 'post' | 'mapa' | 'comentários';
};

type EmbedRule = EmbedService & {
  /** O host ou um subdomínio dele (`www.youtube.com` casa com `youtube.com`). */
  hosts: readonly string[];
  path: RegExp;
};

const RULES: readonly EmbedRule[] = [
  {
    name: 'YouTube',
    kind: 'vídeo',
    hosts: ['youtube.com', 'youtube-nocookie.com'],
    path: /^\/embed\//,
  },
  { name: 'Vimeo', kind: 'vídeo', hosts: ['player.vimeo.com'], path: /^\/video\// },
  { name: 'TikTok', kind: 'vídeo', hosts: ['tiktok.com'], path: /^\/(embed|player)\// },
  {
    name: 'X',
    kind: 'post',
    hosts: ['platform.twitter.com', 'platform.x.com'],
    path: /^\/embed\//,
  },
  {
    name: 'Instagram',
    kind: 'post',
    hosts: ['instagram.com'],
    path: /^\/(p|reel|tv)\/[^/]+\/embed/,
  },
  { name: 'Facebook', kind: 'post', hosts: ['facebook.com'], path: /^\/plugins\// },
  { name: 'Google Maps', kind: 'mapa', hosts: ['google.com'], path: /^\/maps\/embed/ },
  { name: 'Disqus', kind: 'comentários', hosts: ['disqus.com'], path: /^\/embed\// },
];

const onHost = (hostname: string, host: string) =>
  hostname === host || hostname.endsWith(`.${host}`);

/** O serviço do quadro, ou `null` se o endereço não é um incorporado da lista. */
export function embedServiceOf(url: string): EmbedService | null {
  const parsed = URL.parse(url);
  if (!parsed || (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')) return null;
  const rule = RULES.find(
    ({ hosts, path }) =>
      hosts.some((host) => onHost(parsed.hostname, host)) && path.test(parsed.pathname),
  );
  return rule ? { name: rule.name, kind: rule.kind } : null;
}

/** O texto do botão: "Carregar vídeo do YouTube", "Carregar comentários do Disqus". */
export function loadLabel({ name, kind }: EmbedService): string {
  return `Carregar ${kind} do ${name}`;
}
