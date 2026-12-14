import { join } from 'node:path';
import { app } from 'electron';
import { bundledTorCommand, type TorCommand } from '../infrastructure/tor/tor-process';
import type { ScreenShareSource } from '../../contracts/screen-share';

/**
 * Opções de linha de comando só para os testes E2E. Nenhuma vale no app empacotado: lá, cada
 * função devolve o comportamento normal.
 */

/** Nos testes, um script faz o papel do tor (FEAT-035). */
const TEST_TOR_SWITCH = 'glove-test-tor';
/** Nos testes, a pasta do usuário onde procurar outros navegadores (FEAT-036). */
const TEST_HOME_SWITCH = 'glove-test-home';
/** Suspende abas depois de poucos milissegundos em vez de esperar o perfil (FEAT-007). */
const TEST_SUSPEND_SWITCH = 'glove-test-suspend-after-ms';
/** Congela abas de fundo depois de poucos milissegundos em vez de esperar o perfil (FEAT-095). */
const TEST_FREEZE_SWITCH = 'glove-test-freeze-after-ms';
/** Mede o uso de CPU das abas a cada N ms em vez de 10 s (FEAT-053). */
const TEST_CPU_SAMPLE_SWITCH = 'glove-test-cpu-sample-ms';
/** Finge falta de memória e confere a cada N ms, com N ms mínimos no fundo (FEAT-045). */
const TEST_MEMORY_PRESSURE_SWITCH = 'glove-test-memory-pressure-ms';
/** A faxina dos esquecidos roda N ms depois de abrir, em vez de 2 minutos (FEAT-108). */
const TEST_FORGOTTEN_DELAY_SWITCH = 'glove-test-forgotten-sites-ms';
/** A faxina conta os dias como se fosse N dias depois de hoje (FEAT-108). */
const TEST_DAYS_AHEAD_SWITCH = 'glove-test-days-ahead';

/** Guarda a chave da pasta de sincronização sem o cofre do sistema, que o Xvfb não tem (FEAT-112). */
const TEST_PLAIN_SYNC_KEY_SWITCH = 'glove-test-plain-sync-key';

function testSwitch(name: string): string | null {
  if (app.isPackaged || !app.commandLine.hasSwitch(name)) return null;
  return app.commandLine.getSwitchValue(name);
}

export function torCommand(): TorCommand {
  const script = testSwitch(TEST_TOR_SWITCH);
  if (script !== null) {
    return {
      file: process.execPath,
      args: [script],
      libraryDirectory: null,
      geoipDirectory: null,
      env: { ELECTRON_RUN_AS_NODE: '1' },
    };
  }
  return bundledTorCommand(
    app.isPackaged
      ? join(process.resourcesPath, 'tor')
      : join(app.getAppPath(), 'resources', 'tor'),
  );
}

export function importHome(): string {
  return testSwitch(TEST_HOME_SWITCH) ?? app.getPath('home');
}

function positiveIntegerSwitch(name: string): number | null {
  const text = testSwitch(name);
  if (text === null) return null;
  const value = Number(text);
  return Number.isInteger(value) && value > 0 ? value : null;
}

export function testSuspendAfterMs(): number | null {
  return positiveIntegerSwitch(TEST_SUSPEND_SWITCH);
}

export function testFreezeAfterMs(): number | null {
  return positiveIntegerSwitch(TEST_FREEZE_SWITCH);
}

/** Prazo curto e memória sempre em falta, para o E2E da pressão de memória; `null` fora dele. */
export function testMemoryPressureMs(): number | null {
  return positiveIntegerSwitch(TEST_MEMORY_PRESSURE_SWITCH);
}

/** Intervalo curto entre medições de CPU, para o E2E do orçamento; `null` fora dele. */
export function testCpuSampleMs(): number | null {
  return positiveIntegerSwitch(TEST_CPU_SAMPLE_SWITCH);
}

/** Primeira faxina logo depois de abrir, para o E2E (FEAT-108); `null` fora dele. */
export function testForgottenSitesDelayMs(): number | null {
  return positiveIntegerSwitch(TEST_FORGOTTEN_DELAY_SWITCH);
}

/** Quantos dias a faxina adianta o relógio no E2E (FEAT-108); 0 fora dele. */
export function testDaysAhead(): number {
  return positiveIntegerSwitch(TEST_DAYS_AHEAD_SWITCH) ?? 0;
}

/** No E2E, a chave da sincronização fica guardada sem o cofre de senhas (FEAT-112). */
export function testPlainSyncKey(): boolean {
  return testSwitch(TEST_PLAIN_SYNC_KEY_SWITCH) !== null;
}

/** No E2E, a lista de sites perigosos vem deste arquivo de texto, sem rede (FEAT-119). */
export function testDangerList(): string | null {
  return testSwitch('glove-test-danger-list');
}

/** Nos testes, as famílias de vídeo "do processador" vêm prontas, sem perguntar à placa (FEAT-122). */
export function testCpuCodecs(): string | null {
  return testSwitch('glove-test-cpu-codecs');
}

/**
 * No E2E, uma tela de mentira no lugar das do sistema, que o Xvfb não lista (FEAT-160). O
 * Chromium não consegue capturá-la, mas o caminho até a página receber a escolha é o mesmo.
 */
export function testScreenSources(): ScreenShareSource[] | null {
  if (testSwitch('glove-test-screen-sources') === null) return null;
  return [{ id: 'screen:0:0', name: 'Tela de teste', kind: 'screen', thumbnail: '' }];
}
