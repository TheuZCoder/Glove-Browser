import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { SETTINGS_SECTION_IDS, type SettingsSectionId } from './settings-catalog';

/**
 * Faixa da área rolável que conta como "na tela": abaixo do topo fixo (título e busca) e na
 * metade de cima, para a seção marcada ser a que o usuário está lendo.
 */
const ACTIVE_BAND = '-130px 0px -55% 0px';

/**
 * Qual seção está na tela (FEAT-081, por seção desde o FEAT-083). Um `IntersectionObserver`
 * só, sem ouvir `scroll`: o Chromium avisa quando uma seção entra ou sai da faixa, sem
 * trabalho a cada quadro. Vale a mais alta dentro da faixa; a escolhida na navegação fica
 * marcada enquanto estiver na faixa, mesmo que uma curta no fim da página não chegue ao topo.
 */
export function useActiveSection(scroller: RefObject<HTMLElement | null>) {
  const [active, setActive] = useState<SettingsSectionId | null>(SETTINGS_SECTION_IDS[0] ?? null);
  const inBand = useRef(new Set<SettingsSectionId>());
  const chosen = useRef<SettingsSectionId | null>(null);

  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const section = entry.target.getAttribute('data-section') as SettingsSectionId | null;
          if (!section) continue;
          if (entry.isIntersecting) inBand.current.add(section);
          else inBand.current.delete(section);
        }
        if (chosen.current && inBand.current.has(chosen.current)) return;
        chosen.current = null;
        const topmost = SETTINGS_SECTION_IDS.find((section) => inBand.current.has(section));
        if (topmost) setActive(topmost);
      },
      { root, rootMargin: ACTIVE_BAND },
    );
    root.querySelectorAll('[data-section]').forEach((element) => {
      observer.observe(element);
    });
    return () => {
      observer.disconnect();
    };
  }, [scroller]);

  /** Marca a seção que o usuário escolheu na navegação. */
  const choose = useCallback((section: SettingsSectionId | null) => {
    chosen.current = section;
    setActive(section);
  }, []);

  return [active, choose] as const;
}
