import type { SettingsGroupId, SettingsSectionId } from './settings-catalog';
import { groupTitleId, sectionBlockId } from './SettingsNav';

/** Classe que acende a borda da seção por um instante, para o olho achar onde chegou. */
const JUMP_MARK = 'settings-jump-target';

/** Rola até o título do grupo e põe o foco nele, sem rolar de novo (FEAT-081). */
export function jumpToGroup(group: SettingsGroupId): void {
  const title = document.getElementById(groupTitleId(group));
  title?.scrollIntoView({ block: 'start' });
  title?.focus({ preventScroll: true });
}

/**
 * Rola até a seção, põe o foco no título dela (o leitor de tela anuncia onde chegou) e acende
 * a borda uma vez (FEAT-083). A animação é só de cor e acaba sozinha.
 */
export function jumpToSection(section: SettingsSectionId): void {
  const block = document.getElementById(sectionBlockId(section));
  if (!block) return;
  block.scrollIntoView({ block: 'start' });
  const title = block.querySelector<HTMLElement>('h3');
  if (title) {
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }
  block.classList.remove(JUMP_MARK);
  // Lê o layout para o navegador ver a classe sair e reiniciar a animação num segundo clique.
  block.getBoundingClientRect();
  block.classList.add(JUMP_MARK);
  block.addEventListener(
    'animationend',
    () => {
      block.classList.remove(JUMP_MARK);
    },
    { once: true },
  );
}
