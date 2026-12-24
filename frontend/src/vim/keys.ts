// Notación de teclas. Por dentro, una tecla es un carácter ("a", "$") o un nombre: Esc, CR, BS, Tab, Del,
// Left, Right, Up, Down, o C-x para Ctrl+x. Por fuera, los ejercicios escriben las secuencias como en Vim:
// "ciwhola<Esc>", "<C-r>", ":s/a/b/<CR>".

const NAMED: Record<string, string> = {
  esc: 'Esc',
  escape: 'Esc',
  cr: 'CR',
  enter: 'CR',
  return: 'CR',
  bs: 'BS',
  backspace: 'BS',
  tab: 'Tab',
  del: 'Del',
  delete: 'Del',
  space: ' ',
  lt: '<',
  bar: '|',
  bslash: '\\',
  left: 'Left',
  right: 'Right',
  up: 'Up',
  down: 'Down',
};

/**
 * Ctrl con una letra que en Vim es otra tecla: `<C-m>` es Enter (el mismo código en una terminal), `<C-h>` borra como
 * Backspace y `<C-[>` es Esc. `<C-i>` también es Tab, pero aquí se queda con su nombre: en el navegador, Tab sale del
 * editor y Ctrl+i no.
 */
const CTRL_ALIAS: Record<string, string> = { '[': 'Esc', h: 'BS', m: 'CR' };

/** El nombre de Ctrl con un signo o una letra. */
function ctrlKey(ch: string): string {
  const c = ch.toLowerCase();
  return CTRL_ALIAS[c] ?? `C-${c}`;
}

/** Una tecla que es un carácter (no un nombre como Esc): un emoji también, aunque ocupe dos unidades UTF-16. */
export function isCharKey(key: string): boolean {
  return [...key].length === 1;
}

/**
 * "dw<Esc>" -> ["d", "w", "Esc"]. Un "<" que no abre un nombre conocido es un "<" literal. Un emoji es una tecla, como
 * la que manda el teclado (`keyFromEvent`), no dos mitades sueltas.
 */
export function parseKeys(notation: string): string[] {
  const keys: string[] = [];
  let i = 0;
  while (i < notation.length) {
    const ch = notation[i];
    if (ch === '<') {
      const close = notation.indexOf('>', i + 1);
      if (close > i + 1) {
        const name = notation.slice(i + 1, close);
        const key = namedKey(name);
        if (key !== null) {
          keys.push(key);
          i = close + 1;
          continue;
        }
      }
    }
    const char = String.fromCodePoint(notation.codePointAt(i)!);
    keys.push(char);
    i += char.length;
  }
  return keys;
}

function namedKey(name: string): string | null {
  const lower = name.toLowerCase();
  if (lower in NAMED) return NAMED[lower];
  const ctrl = /^c-(.)$/i.exec(name);
  return ctrl ? ctrlKey(ctrl[1]) : null;
}

/** Lo inverso de `parseKeys`, para mostrar una secuencia: ["c", "w", "Esc"] -> "cw<Esc>". */
export function formatKeys(keys: string[]): string {
  return keys.map(formatKey).join('');
}

export function formatKey(key: string): string {
  if (isCharKey(key)) return key === '<' ? '<lt>' : key;
  return `<${key}>`;
}

/**
 * Dónde se separan dos secuencias: cuántas teclas comparten al principio y cuántas al final. El final se cuenta en
 * lo que sobra tras el principio, para que una tecla no quede en los dos («aaa» contra «aa»: 2 y 0).
 */
export function splitKeys(a: string[], b: string[]): { prefix: number; suffix: number } {
  const max = Math.min(a.length, b.length);
  let prefix = 0;
  while (prefix < max && a[prefix] === b[prefix]) prefix += 1;
  let suffix = 0;
  while (suffix < max - prefix && a[a.length - 1 - suffix] === b[b.length - 1 - suffix]) suffix += 1;
  return { prefix, suffix };
}

/** Las teclas sin un código propio en una terminal, con el nombre que les da Vim dentro de un registro (`<80>kb`). */
const KEY_CODES: Record<string, string> = { BS: 'kb', Del: 'kD', Left: 'kl', Right: 'kr', Up: 'ku', Down: 'kd' };
const KEY_MARK = '\x80';

/**
 * Las teclas de una macro como el texto que guarda su registro, igual que en Vim: Esc es `\x1b`, Enter es `\r` y
 * Ctrl+w es `\x17`. Así `"ap` pega la macro, y lo pegado y corregido se puede volver a copiar y correr.
 */
export function keysToText(keys: string[]): string {
  return keys
    .map((key) => {
      if (isCharKey(key)) return key;
      if (key === 'Esc') return '\x1b';
      if (key === 'CR') return '\r';
      if (key === 'Tab') return '\t';
      if (key in KEY_CODES) return KEY_MARK + KEY_CODES[key];
      return String.fromCharCode(key.toUpperCase().charCodeAt(2) & 0x1f);
    })
    .join('');
}

/** Lo inverso de `keysToText`: las teclas que `@` lee de un registro. «<Esc>» escrito son cinco letras, no Esc. */
export function textToKeys(text: string): string[] {
  const keys: string[] = [];
  const chars = Array.from(text);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === KEY_MARK) {
      const code = (chars[i + 1] ?? '') + (chars[i + 2] ?? '');
      const named = Object.keys(KEY_CODES).find((k) => KEY_CODES[k] === code);
      if (named) {
        keys.push(named);
        i += 2;
        continue;
      }
    }
    if (ch === '\t') keys.push('Tab');
    else keys.push(ch < ' ' ? ctrlKey(String.fromCharCode(ch.charCodeAt(0) | 0x40)) : ch);
  }
  return keys;
}

/** Cuántas teclas tiene una secuencia en notación de Vim. */
export function keyCount(notation: string): number {
  return parseKeys(notation).length;
}

/** Traduce un evento de teclado del navegador a una tecla del editor, o null si no le interesa. */
export function keyFromEvent(e: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}): string | null {
  if (e.metaKey || e.altKey) return null;
  if (e.ctrlKey) return /^[a-z[]$/i.test(e.key) ? ctrlKey(e.key) : null;
  switch (e.key) {
    case 'Escape':
      return 'Esc';
    case 'Enter':
      return 'CR';
    case 'Backspace':
      return 'BS';
    case 'Tab':
      return 'Tab';
    case 'Delete':
      return 'Del';
    case 'ArrowLeft':
      return 'Left';
    case 'ArrowRight':
      return 'Right';
    case 'ArrowUp':
      return 'Up';
    case 'ArrowDown':
      return 'Down';
  }
  return isCharKey(e.key) ? e.key : null;
}
