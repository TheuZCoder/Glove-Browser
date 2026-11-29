import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scrypt,
  type ScryptOptions,
} from 'node:crypto';
import { GloveFailure } from '../../domain/glove-failure';

/**
 * Arquivo `.glove` cifrado com uma senha (FEAT-111, ADR-0020): scrypt deriva a chave e
 * AES-256-GCM cifra e autentica. O cabeçalho vai inteiro como dado autenticado, então trocar
 * um byte dele também falha. Layout:
 *
 *   "GLOVE" | versão (1) | log2 N | r | p | sal (16) | nonce (12) | texto cifrado | tag (16)
 */
const MAGIC = Buffer.from('GLOVE', 'ascii');
const FILE_VERSION = 1;
const SALT_BYTES = 16;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;
const HEADER_BYTES = MAGIC.length + 4 + SALT_BYTES + NONCE_BYTES;

/** Custo do scrypt ao gravar: o recomendado pelo OWASP (128 MB por um instante). */
const WRITE_COST = { log2N: 17, r: 8, p: 1 };
/** Ao ler, um arquivo com custo acima disto é recusado: ninguém trava o Glove com um backup. */
const MAX_LOG2N = 20;
const MAX_R = 16;
const MAX_P = 4;

export type SealCost = { log2N: number; r: number; p: number };

function deriveKey(password: string, salt: Buffer, { log2N, r, p }: SealCost) {
  const N = 2 ** log2N;
  const options: ScryptOptions = { N, r, p, maxmem: 128 * N * r * p + 16 * 1024 * 1024 };
  return new Promise<Buffer>((done, fail) => {
    // Assíncrono: roda fora da linha principal, a janela não congela.
    scrypt(password.normalize('NFC'), salt, KEY_BYTES, options, (error, key) => {
      if (error) fail(error);
      else done(key);
    });
  });
}

/** Cifra `plain` com a senha. `cost` existe para os testes rodarem rápido. */
export async function seal(
  plain: Buffer,
  password: string,
  cost: SealCost = WRITE_COST,
): Promise<Buffer> {
  const salt = randomBytes(SALT_BYTES);
  const nonce = randomBytes(NONCE_BYTES);
  const header = Buffer.concat([
    MAGIC,
    Buffer.from([FILE_VERSION, cost.log2N, cost.r, cost.p]),
    salt,
    nonce,
  ]);
  const key = await deriveKey(password, salt, cost);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(header);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([header, body, cipher.getAuthTag()]);
}

const NOT_A_BACKUP = 'Esse arquivo não é um backup do Glove.';

/** Confere o cabeçalho e devolve o custo do scrypt gravado nele. */
function readCost(file: Buffer): SealCost {
  if (file.length < HEADER_BYTES + TAG_BYTES || !file.subarray(0, MAGIC.length).equals(MAGIC)) {
    throw new GloveFailure('INVALID_INPUT', NOT_A_BACKUP);
  }
  const [version = 0, log2N = 0, r = 0, p = 0] = file.subarray(MAGIC.length, MAGIC.length + 4);
  if (version !== FILE_VERSION) {
    throw new GloveFailure('INVALID_INPUT', 'Esse backup é de uma versão mais nova do Glove.');
  }
  const inRange = (value: number, max: number) => value >= 1 && value <= max;
  if (!inRange(log2N, MAX_LOG2N) || !inRange(r, MAX_R) || !inRange(p, MAX_P)) {
    throw new GloveFailure('INVALID_INPUT', NOT_A_BACKUP);
  }
  return { log2N, r, p };
}

/** Decifra um arquivo de `seal`. Senha errada ou arquivo mexido dão `WRONG_PASSWORD`. */
export async function unseal(file: Buffer, password: string): Promise<Buffer> {
  const cost = readCost(file);
  const header = file.subarray(0, HEADER_BYTES);
  const salt = header.subarray(MAGIC.length + 4, MAGIC.length + 4 + SALT_BYTES);
  const nonce = header.subarray(HEADER_BYTES - NONCE_BYTES);
  const key = await deriveKey(password, salt, cost);
  const decipher = createDecipheriv('aes-256-gcm', key, nonce);
  decipher.setAAD(header);
  decipher.setAuthTag(file.subarray(file.length - TAG_BYTES));
  try {
    return Buffer.concat([
      decipher.update(file.subarray(HEADER_BYTES, file.length - TAG_BYTES)),
      decipher.final(),
    ]);
  } catch {
    throw new GloveFailure('WRONG_PASSWORD', 'Senha errada ou backup danificado.');
  }
}
