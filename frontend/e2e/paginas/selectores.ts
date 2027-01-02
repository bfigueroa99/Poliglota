// Selectores contra el navegador de verdad: árboles de HTML y selectores al azar (con una semilla fija), y lo que
// `document.querySelectorAll` de Chromium toma de cada árbol. Lo usa la e2e de Selectores para comparar el motor
// (src/puzzles/selectores/selector.ts) con Chromium; la app no lo usa: el tablero elige con el motor, sin el navegador.

import type { Page } from '@playwright/test';
import type { El } from '../../src/puzzles/selectores/selector';

/** Un generador con semilla (mulberry32): los mismos casos en cada corrida. */
export function azar(semilla: number) {
  let s = semilla >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (a: number, b: number) => a + Math.floor(next() * (b - a + 1));
  const pick = <T>(xs: readonly T[]): T => xs[int(0, xs.length - 1)];
  return { next, int, pick };
}

export type Azar = ReturnType<typeof azar>;

const TAGS = ['div', 'p', 'ul', 'li', 'span', 'section', 'a', 'em', 'article'];
const CLASSES = ['a', 'b', 'caja', 'Caja', 'fragil', 'x-y', '_z', '--v'];
const IDS = ['uno', 'dos', 'Tres', 'a-1'];
const ATTRS: readonly (readonly [string, readonly string[]])[] = [
  ['data-d', ['marte', 'marte-2', 'luna', 'a b', '', 'Marte', 'marte luna']],
  ['title', ['x', 'x y', 'x-y']],
  ['data-n', ['1', '10', '-1', '1-2']],
  // HTML compara sin mayúsculas el valor de `type` y `lang` (y de otros de una lista): el motor también.
  ['type', ['text', 'TEXT', 'Email', 'email']],
  ['lang', ['en', 'en-US', 'EN-us', 'es']],
];

/** Un árbol de hasta 3 niveles, con clases, ids (sin repetir) y atributos. */
export function arbolAlAzar(r: Azar): El[] {
  const ids = [...IDS];
  const uno = (depth: number): El => {
    const el: { -readonly [K in keyof El]: El[K] } = { tag: r.pick(TAGS) };
    if (ids.length && r.next() < 0.2) el.id = ids.splice(r.int(0, ids.length - 1), 1)[0];
    if (r.next() < 0.6) el.class = Array.from({ length: r.int(1, 3) }, () => r.pick(CLASSES)).join(' ');
    if (r.next() < 0.4) {
      const attrs = ATTRS.filter(() => r.next() < 0.5).map(([n, vs]) => [n, r.pick(vs)] as const);
      if (attrs.length) el.attrs = attrs;
    }
    if (depth < 3 && r.next() < 0.7) el.children = Array.from({ length: r.int(1, 4) }, () => uno(depth + 1));
    return el;
  };
  return Array.from({ length: r.int(1, 3) }, () => uno(0));
}

const caso = (r: Azar, s: string) => (r.next() < 0.15 ? s.toUpperCase() : s);
const sp = (r: Azar) => r.pick(['', '', '', ' ', '  ', '\t']);

function nthAlAzar(r: Azar): string {
  const a = r.int(-3, 3);
  const b = r.int(-3, 5);
  const n = caso(r, 'n');
  const sign = b < 0 ? '-' : '+';
  switch (r.int(0, 6)) {
    case 0:
      return caso(r, r.pick(['odd', 'even']));
    case 1:
      return `${r.next() < 0.3 && b >= 0 ? '+' : ''}${b}`;
    case 2:
      return `${a === 1 ? '' : a === -1 ? '-' : a}${n}`;
    default:
      return `${sp(r)}${a === 1 ? r.pick(['', '+', '1']) : a === -1 ? '-' : a}${n}${sp(r)}${sign}${sp(r)}${Math.abs(b)}${sp(r)}`;
  }
}

function simpleAlAzar(r: Azar, enNot: boolean): string {
  switch (r.int(0, enNot ? 5 : 6)) {
    case 0:
      return `.${r.pick(CLASSES)}`;
    case 1:
      return `#${r.pick(IDS)}`;
    case 2: {
      const [name, values] = r.pick(ATTRS);
      if (r.next() < 0.3) return `[${sp(r)}${caso(r, name)}${sp(r)}]`;
      const op = r.pick(['=', '=', '~=', '|=', '^=', '$=', '*=']);
      const v = r.pick([...values, 'mar', 'te', 'x', 'EN', 'Text']);
      const ident = /^-?[a-zA-Z_][a-zA-Z0-9_-]*$/.test(v) && !/^--?\d/.test(v);
      const q = !ident || r.next() < 0.6 ? r.pick(['"', "'"]) : '';
      return `[${sp(r)}${name}${sp(r)}${op}${sp(r)}${q}${v}${q}${sp(r)}]`;
    }
    case 3:
      return `:${caso(r, 'first-child')}`;
    case 4:
      return `:${caso(r, 'last-child')}`;
    case 5:
      return `:${caso(r, 'nth-child')}(${nthAlAzar(r)})`;
    default:
      return `:not(${Array.from({ length: r.int(1, 2) }, () => compuestoAlAzar(r, true)).join(`${sp(r)},${sp(r)}`)})`;
  }
}

function compuestoAlAzar(r: Azar, enNot = false): string {
  let out = '';
  if (r.next() < 0.5) out += r.next() < 0.15 ? '*' : caso(r, r.pick(TAGS));
  const n = r.int(out ? 0 : 1, 2);
  for (let k = 0; k < n; k++) out += simpleAlAzar(r, enNot);
  return out;
}

/** Un selector de los que acepta el motor, con espacios y mayúsculas al azar. */
export function selectorAlAzar(r: Azar): string {
  const complejo = () => {
    let out = compuestoAlAzar(r);
    const n = r.int(0, 2);
    for (let k = 0; k < n; k++) {
      const c = r.pick([' ', '>', '+', '~']);
      out += c === ' ' ? r.pick([' ', '  ', '\n']) : `${sp(r)}${c}${sp(r)}`;
      out += compuestoAlAzar(r);
    }
    return out;
  };
  const list = Array.from({ length: r.next() < 0.25 ? 2 : 1 }, complejo).join(`${sp(r)},${sp(r)}`);
  return `${sp(r)}${list}${sp(r)}`;
}

const RAROS = ['\u00a0', '\v', ' ', '.', '#', '[', ']', '(', ')', ':', ',', '>', '+', '~', '*', '=', '"', "'", '-', '0', '9', 'a', 'Z', '_', '!', '@', '|', '\\', '^', '$', '&', 'é', 'n'];

/** Un selector roto a propósito: se quita, se agrega o se cambia un carácter. */
export function mutado(r: Azar, s: string): string {
  const k = r.int(0, s.length);
  switch (r.int(0, 2)) {
    case 0:
      return s.slice(0, k) + s.slice(k + 1);
    case 1:
      return s.slice(0, k) + r.pick(RAROS) + s.slice(k);
    default:
      return s.slice(0, k) + r.pick(RAROS) + s.slice(k + 1);
  }
}

export interface CasoSelector {
  arbol: El[];
  selectores: string[];
}

/** Lo que toma Chromium de cada árbol con cada selector: los índices en el orden del HTML, o `null` si lo rechaza. */
export async function seleccionarEnChromium(page: Page, casos: CasoSelector[]): Promise<(number[] | null)[][]> {
  await page.setContent('<!doctype html><html><head></head><body></body></html>');
  return page.evaluate((casos) => {
    // Un documento propio, sin modo quirks: como el de la app.
    const doc = document.implementation.createHTMLDocument('');
    type Nodo = { tag: string; id?: string; class?: string; attrs?: [string, string][]; children?: Nodo[] };
    return casos.map(({ arbol, selectores }) => {
      const orden: Element[] = [];
      const armar = (el: Nodo): Element => {
        const e = doc.createElement(el.tag);
        if (el.id !== undefined) e.setAttribute('id', el.id);
        if (el.class !== undefined) e.setAttribute('class', el.class);
        for (const [n, v] of el.attrs ?? []) e.setAttribute(n, v);
        orden.push(e);
        for (const h of el.children ?? []) e.append(armar(h));
        return e;
      };
      doc.body.replaceChildren(...(arbol as Nodo[]).map(armar));
      return selectores.map((s) => {
        try {
          return [...doc.querySelectorAll(s)].map((e) => orden.indexOf(e)).filter((i) => i >= 0);
        } catch {
          return null;
        }
      });
    });
  }, casos);
}
