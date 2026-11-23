/**
 * Regras do pacote oficial do `tor` (Tor Expert Bundle) que vai no instalador (FEAT-035,
 * ADR-0006). Usadas por `scripts/fetch-tor.mjs` no build e testadas aqui. Sem imports, para o
 * Node rodar este arquivo direto, tirando os tipos.
 */

/**
 * Impressão digital da chave "Tor Browser Developers (signing key)", que assina os pacotes do
 * Tor Browser e do Expert Bundle. É a âncora de confiança: o pacote só entra no Glove se a
 * assinatura for desta chave, venha a chave de onde vier.
 */
export const TOR_SIGNING_KEY_FINGERPRINT = 'EF6E286DDA85EA2A4BA7DE684E2C6E8793298290';

export const TOR_DIST_URL = 'https://dist.torproject.org/torbrowser';
export const TOR_DOWNLOADS_JSON =
  'https://aus1.torproject.org/torbrowser/update_3/release/downloads.json';
export const TOR_SIGNING_KEY_URL = `https://keys.openpgp.org/vks/v1/by-fingerprint/${TOR_SIGNING_KEY_FINGERPRINT}`;

export type TorBundlePlatform = 'linux-x86_64' | 'windows-x86_64';

/** Plataformas da D-03 (Windows e Linux, 64 bits); `null` para as outras. */
export function torBundlePlatform(platform: string, arch: string): TorBundlePlatform | null {
  if (arch !== 'x64') return null;
  if (platform === 'linux') return 'linux-x86_64';
  if (platform === 'win32') return 'windows-x86_64';
  return null;
}

/** Só versões estáveis, como `14.5.9`: nada de alfa e nada que mude o caminho da URL. */
export function isTorBundleVersion(version: string): boolean {
  return /^\d{1,3}(?:\.\d{1,3}){1,3}$/.test(version);
}

export function torBundleUrls(
  version: string,
  platform: TorBundlePlatform,
): { archive: string; signature: string } {
  if (!isTorBundleVersion(version)) throw new Error(`Versão do Tor inválida: ${version}`);
  const archive = `${TOR_DIST_URL}/${version}/tor-expert-bundle-${platform}-${version}.tar.gz`;
  return { archive, signature: `${archive}.asc` };
}

/** A versão estável mais nova, do mesmo arquivo que o Tor Browser consulta para se atualizar. */
export function latestTorBundleVersion(downloadsJson: unknown): string {
  const version =
    typeof downloadsJson === 'object' && downloadsJson !== null
      ? (downloadsJson as { version?: unknown }).version
      : undefined;
  if (typeof version !== 'string' || !isTorBundleVersion(version)) {
    throw new Error('downloads.json do Tor sem versão estável válida');
  }
  return version;
}

/**
 * Chaves primárias das assinaturas válidas na saída `--status-fd` do `gpg --verify`. Cada
 * `VALIDSIG` termina na impressão digital da chave primária, mesmo quando quem assinou foi
 * uma subchave.
 */
export function validSignatureKeys(gpgStatus: string): string[] {
  const keys: string[] = [];
  for (const line of gpgStatus.split(/\r?\n/)) {
    const fields = line.trim().split(/\s+/);
    if (fields[0] !== '[GNUPG:]' || fields[1] !== 'VALIDSIG') continue;
    const primary = fields.at(-1);
    if (primary && /^[0-9A-F]{40}$/i.test(primary)) keys.push(primary.toUpperCase());
  }
  return keys;
}

export function isSignedByTorProject(gpgStatus: string): boolean {
  return validSignatureKeys(gpgStatus).includes(TOR_SIGNING_KEY_FINGERPRINT);
}

/** Licença do tor (BSD-3-Clause), gravada junto do binário e citada nos avisos de licença. */
export const TOR_LICENSE = `Tor - a free software project to provide anonymity on the Internet.

Copyright (c) 2001-2004, Roger Dingledine
Copyright (c) 2004-2006, Roger Dingledine, Nick Mathewson
Copyright (c) 2007-2019, The Tor Project, Inc.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

    * Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.

    * Redistributions in binary form must reproduce the above
copyright notice, this list of conditions and the following disclaimer
in the documentation and/or other materials provided with the
distribution.

    * Neither the names of the copyright owners nor the names of its
contributors may be used to endorse or promote products derived from
this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
`;
