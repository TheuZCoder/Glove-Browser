import { describe, expect, it } from 'vitest';
import { t } from '../../i18n';
import {
  groupOf,
  groupsWith,
  navSectionsOf,
  normalizeForSearch,
  SETTINGS_GROUP_IDS,
  SETTINGS_GROUPS,
  SETTINGS_SECTION_IDS,
  sectionsMatching,
} from './settings-catalog';

describe('catálogo das configurações (FEAT-081)', () => {
  it('CA-01: seis grupos na ordem da navegação, cada um com título', () => {
    expect(SETTINGS_GROUP_IDS.map((group) => t.settings.groups[group])).toEqual([
      'Geral',
      'Privacidade e segurança',
      'Bloqueador',
      'Rede',
      'Desempenho',
      'Sobre',
    ]);
  });

  it('cada uma das 20 seções mora em um grupo só', () => {
    const all = SETTINGS_GROUP_IDS.flatMap((group) => SETTINGS_GROUPS[group]);
    expect(all).toHaveLength(20);
    expect(new Set(all).size).toBe(all.length);
    expect(SETTINGS_SECTION_IDS).toEqual(all);
  });

  it('toda seção tem título e palavras-chave', () => {
    for (const section of SETTINGS_SECTION_IDS) {
      expect(t.settings[section].title.length).toBeGreaterThan(0);
      expect(t.settings.keywords[section].length).toBeGreaterThan(0);
    }
  });
});

describe('busca nas configurações (FEAT-081)', () => {
  it('ignora acento, caixa e espaço nas pontas', () => {
    expect(normalizeForSearch('  Próxy ÇÃO ')).toBe('proxy cao');
  });

  it('CA-03: "proxy", "Proxy" e "próxy" acham só a Proteção de IP', () => {
    for (const query of ['proxy', 'Proxy', 'próxy']) {
      expect([...sectionsMatching(query)]).toEqual(['proxy']);
    }
  });

  it('acha pelo título e pelas palavras-chave', () => {
    expect(sectionsMatching('aparência').has('appearance')).toBe(true);
    expect(sectionsMatching('tema escuro').has('appearance')).toBe(true);
    expect(sectionsMatching('cookies').has('privacy')).toBe(true);
    expect(sectionsMatching('cookies').has('clearOnExit')).toBe(true);
  });

  it('exige todas as palavras, em qualquer ordem', () => {
    const textOf = (section: string) => (section === 'search' ? 'buscador padrao' : 'outro');
    expect([...sectionsMatching('padrão buscador', textOf)]).toEqual(['search']);
    expect(sectionsMatching('buscador inexistente', textOf).size).toBe(0);
  });

  it('busca vazia mostra tudo', () => {
    expect(sectionsMatching('   ').size).toBe(SETTINGS_SECTION_IDS.length);
  });

  it('CA-04: sem resultado, nenhum grupo fica', () => {
    expect(groupsWith(sectionsMatching('xyzzy'))).toEqual([]);
  });

  it('só ficam os grupos com alguma seção achada, na ordem', () => {
    expect(groupsWith(new Set(['about', 'search'] as const))).toEqual(['general', 'about']);
  });
});

describe('navegação por seção (FEAT-083)', () => {
  const all = new Set(SETTINGS_SECTION_IDS);

  it('cada seção sabe o seu grupo', () => {
    expect(groupOf('proxy')).toBe('network');
    expect(groupOf('clearData')).toBe('privacy');
    for (const group of SETTINGS_GROUP_IDS) {
      for (const section of SETTINGS_GROUPS[group]) expect(groupOf(section)).toBe(group);
    }
  });

  it('CA-01: o grupo aberto lista as suas seções, na ordem da página', () => {
    expect(navSectionsOf('general', all, true)).toEqual([
      'search',
      'appearance',
      'video',
      'startup',
      'downloads',
      'keyboardShortcuts',
      'virtualGamepad',
      'backup',
      'sync',
    ]);
  });

  it('grupo fechado não lista nada', () => {
    expect(navSectionsOf('general', all, false)).toEqual([]);
  });

  it('grupo com uma seção só não repete o próprio nome', () => {
    expect(navSectionsOf('blocker', all, true)).toEqual([]);
    expect(navSectionsOf('network', new Set(['proxy'] as const), true)).toEqual([]);
  });

  it('CA-04: com busca, só as seções achadas', () => {
    const found = new Set(['privacy', 'clearOnExit', 'proxy'] as const);
    expect(navSectionsOf('privacy', found, true)).toEqual(['privacy', 'clearOnExit']);
  });
});
