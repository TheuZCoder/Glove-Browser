/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import { ipcRenderer } from 'electron';
import {
  FORM_SHIELD_CHANNELS,
  MAX_FORM_SHIELD_FIELDS,
  MAX_FORM_SHIELD_VALUE,
  type FormShieldField,
} from '../contracts/form-shield';

/**
 * Escudo de formulário (FEAT-055): roda em cada página, no mundo isolado, antes dos scripts
 * dela. Conta ao Glove o que foi digitado em senhas e e-mails e quando o usuário enviou; quem
 * cancela os pedidos que vazariam isso é o processo principal. Os scripts da página não veem
 * este código nem as mensagens.
 */

const SUBMIT_CONTROLS =
  'button, input[type="submit"], input[type="button"], input[type="image"], [role="button"]';
const NOTHING = '[]';
let lastSent = NOTHING;

function sensitiveFields(): FormShieldField[] {
  const fields: FormShieldField[] = [];
  for (const input of document.querySelectorAll('input')) {
    if (fields.length >= MAX_FORM_SHIELD_FIELDS) break;
    const value = input.value.slice(0, MAX_FORM_SHIELD_VALUE);
    if (input.type === 'password' && value !== '') fields.push({ kind: 'password', value });
    else if (value.includes('@')) fields.push({ kind: 'text', value });
  }
  return fields;
}

function reportFields(event: Event): void {
  if (!(event.target instanceof HTMLInputElement)) return;
  const fields = sensitiveFields();
  const key = JSON.stringify(fields);
  if (key === lastSent) return;
  lastSent = key;
  ipcRenderer.send(FORM_SHIELD_CHANNELS.typed, fields);
}

function reportSubmit(): void {
  if (lastSent === NOTHING) return;
  lastSent = NOTHING;
  ipcRenderer.send(FORM_SHIELD_CHANNELS.submitted);
}

function watchPage(): void {
  window.addEventListener('input', reportFields, true);
  window.addEventListener('change', reportFields, true);
  window.addEventListener('submit', reportSubmit, true);
  // Só gestos de verdade: um script da página não "envia" por conta própria.
  window.addEventListener(
    'click',
    (event) => {
      if (
        event.isTrusted &&
        event.target instanceof Element &&
        event.target.closest(SUBMIT_CONTROLS)
      )
        reportSubmit();
    },
    true,
  );
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.isTrusted && event.key === 'Enter' && event.target instanceof HTMLInputElement)
        reportSubmit();
    },
    true,
  );
}

if (window.top === window && (location.protocol === 'https:' || location.protocol === 'http:')) {
  watchPage();
}
