import { chrome } from './pt-BR/chrome';
import { feedback } from './pt-BR/feedback';
import { pages } from './pt-BR/pages';
import { panels } from './pt-BR/panels';
import { settings } from './pt-BR/settings';
import { insights } from './pt-BR/insights';

/**
 * Textos da interface em pt-BR (RNF-I18N-01). Componentes não têm texto visível fixo. Cada área
 * fica num arquivo de `pt-BR/`; quem usa continua lendo tudo pelo mesmo `t`.
 */
export const ptBR = {
  ...chrome,
  ...panels,
  ...settings,
  ...pages,
  ...insights,
  ...feedback,
} as const;
