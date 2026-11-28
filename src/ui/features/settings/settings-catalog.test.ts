import { describe, expect, it } from 'vitest';
import { t } from '../../i18n';
import {
  groupsWith,
  normalizeForSearch,
  SETTINGS_GROUP_IDS,
  SETTINGS_GROUPS,
  SETTINGS_SECTION_IDS,
  sectionsMatching,
} from './settings-catalog';

describe('catálogo das configurações (FEAT-076)', () => {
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

  it('cada uma das 15 seções mora em um grupo só', () => {
    const all = SETTINGS_GROUP_IDS.flatMap((group) => SETTINGS_GROUPS[group]);
    expect(all).toHaveLength(15);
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

describe('busca nas configurações (FEAT-076)', () => {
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
