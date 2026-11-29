import type { NativeTheme } from 'electron';
import type { Appearance } from '../../../contracts/settings';

/**
 * Fundo da janela antes de a UI desenhar e durante o redimensionamento. As cores são as de
 * `.app` em `ui/app/styles/tabs.css`; a janela privada é sempre escura (FEAT-004, FEAT-065).
 */
const WINDOW_BACKGROUNDS = { private: '#17122b', dark: '#10141e', light: '#eff1f6' } as const;

export function windowBackground(isPrivate: boolean, dark: boolean): string {
  if (isPrivate) return WINDOW_BACKGROUNDS.private;
  return dark ? WINDOW_BACKGROUNDS.dark : WINDOW_BACKGROUNDS.light;
}

/**
 * Aparência (FEAT-065). O `themeSource` do Electron muda de uma vez o `prefers-color-scheme` da
 * UI e de todos os sites abertos, além dos controles nativos (barras de rolagem, menus). Não
 * roda nada em segundo plano: o Chromium só repinta o que já está na tela.
 */
export function applyAppearance(
  theme: Pick<NativeTheme, 'themeSource'>,
  appearance: Appearance,
): void {
  theme.themeSource = appearance;
}

/**
 * Valor de `--blink-settings`. O Chromium guarda só a última ocorrência da opção, então tudo
 * vai numa só. `forceDarkModeEnabled` é o "modo escuro automático" do Chromium: escurece, ao
 * pintar, o site que não tem tema escuro e deixa em paz o que já tem. Só é lido ao abrir.
 */
export function blinkSettings({ forceDarkPages }: { forceDarkPages: boolean }): string {
  // RF-PRV-08 / ADR-0005 (FEAT-039): sem prefetch de DNS pedido pela página.
  // FEAT-104: sem `<a ping>`, o aviso de clique que o Firefox e o Safari também não mandam.
  const settings = ['dnsPrefetchingEnabled=false', 'hyperlinkAuditingEnabled=false'];
  if (forceDarkPages) settings.push('forceDarkModeEnabled=true');
  return settings.join(',');
}
