import { type RefObject, useEffect, useState } from 'react';
import { SETTINGS_GROUP_IDS, type SettingsGroupId } from './settings-catalog';

/**
 * Faixa da área rolável que conta como "na tela": abaixo do topo fixo (título e busca) e na
 * metade de cima, para o grupo marcado ser o que o usuário está lendo.
 */
const ACTIVE_BAND = '-130px 0px -55% 0px';

/**
 * Qual grupo está na tela (FEAT-076). Um `IntersectionObserver` só, sem ouvir `scroll`: o
 * Chromium avisa quando um título de grupo entra ou sai da faixa, sem trabalho a cada quadro.
 */
export function useActiveGroup(scroller: RefObject<HTMLElement | null>) {
  const [active, setActive] = useState<SettingsGroupId | null>(SETTINGS_GROUP_IDS[0]);

  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entering = entries.find((entry) => entry.isIntersecting);
        const group = entering?.target.getAttribute('data-group');
        if (group) setActive(group as SettingsGroupId);
      },
      { root, rootMargin: ACTIVE_BAND },
    );
    root.querySelectorAll('[data-group]').forEach((element) => {
      observer.observe(element);
    });
    return () => {
      observer.disconnect();
    };
  }, [scroller]);

  return [active, setActive] as const;
}
