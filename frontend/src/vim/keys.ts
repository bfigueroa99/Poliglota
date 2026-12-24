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
