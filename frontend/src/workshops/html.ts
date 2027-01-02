// El «corredor» de los talleres de HTML y CSS, que no corre nada: lee la página del jugador con `DOMParser` (un documento
// sin ventana, donde un `<script>` o un `onerror` no se ejecutan) y las reglas de sus `<style>` con un lector propio, y
// las pruebas preguntan por lo que quedó: qué elementos hay y qué valor le da la cascada a una propiedad. Sin red ni
// worker: cabe en la página y en las pruebas (con el `DOMParser` de jsdom). La vista previa es otra cosa: un `iframe`
// con `sandbox` vacío (screens/Workshops.tsx).

import type { OutLine } from '../puzzles/codigo/run';
import type { StepRun } from './types';

/** Una declaración: `display: flex`. La propiedad va en minúscula. */
export interface CssDecl {
  prop: string;
  value: string;
  important: boolean;
}

/** Una regla de la hoja: sus selectores (separados por comas), sus declaraciones y el `@media` que la envuelve, si hay. */
export interface CssRule {
  selectors: string[];
  decls: CssDecl[];
  media: string | null;
}

/** La página como la leen las pruebas. */
export interface PageRun {
  doc: Document;
  rules: CssRule[];
}

/** El ancho con que se mira la página si la prueba no dice otro: el de un computador. */
export const DESKTOP = 1024;

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, ' ');

/** Parte en las comas (o en los `;`) que no están dentro de paréntesis ni de comillas. */
function splitTop(text: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote = '';
  let cur = '';
  for (const ch of text) {
    if (quote) {
      if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    else if (ch === sep && depth === 0) {
      out.push(cur);
      cur = '';
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out;
}

function parseDecls(body: string, problems: string[]): CssDecl[] {
  const out: CssDecl[] = [];
  for (const raw of splitTop(body, ';')) {
    const text = raw.trim();
    if (!text) continue;
    const colon = text.indexOf(':');
    if (colon <= 0) {
      problems.push(`En tu CSS, «${text.replace(/\s+/g, ' ').slice(0, 40)}» no tiene la forma \`propiedad: valor\`.`);
      continue;
    }
    let value = text.slice(colon + 1).trim();
    const important = /!\s*important\s*$/i.test(value);
    if (important) value = value.replace(/!\s*important\s*$/i, '').trim();
    out.push({ prop: text.slice(0, colon).trim().toLowerCase(), value, important });
  }
  return out;
}

/**
 * Las reglas de una hoja de estilos, en el orden en que aparecen, con las de `@media` marcadas. Las demás reglas con `@`
 * (`@keyframes`, `@font-face`…) y las anidadas se saltan: no cambian lo que miran las pruebas. Lo que no se entiende
 * (una llave sin cerrar, una declaración sin `:`) va a `problems`, con palabras para el jugador.
 */
export function parseCss(css: string, problems: string[] = []): CssRule[] {
  const src = stripComments(css);
  const rules: CssRule[] = [];
  type Frame = { kind: 'rule'; selectors: string[] } | { kind: 'media'; media: string } | { kind: 'skip' };
  const stack: Frame[] = [];
  let buf = '';
  let quote = '';
  const media = () => {
    const m = stack.filter((f): f is { kind: 'media'; media: string } => f.kind === 'media').map((f) => f.media);
    return m.length === 0 ? null : m.join(' and ');
  };
  for (const ch of src) {
    if (quote) {
      if (ch === quote) quote = '';
      buf += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      buf += ch;
    } else if (ch === '{') {
      const prelude = buf.trim();
      buf = '';
      const inside = stack.some((f) => f.kind !== 'media');
      if (inside) stack.push({ kind: 'skip' });
      else if (/^@media\b/i.test(prelude)) stack.push({ kind: 'media', media: prelude.slice(6).trim() });
      else if (prelude.startsWith('@')) stack.push({ kind: 'skip' });
      else {
        const selectors = splitTop(prelude, ',').map((s) => s.trim().replace(/\s+/g, ' ')).filter(Boolean);
        if (selectors.length === 0) problems.push('En tu CSS hay una `{` sin selector antes.');
        stack.push({ kind: 'rule', selectors });
      }
    } else if (ch === '}') {
      const top = stack.pop();
      if (!top) problems.push('En tu CSS sobra una `}`.');
      else if (top.kind === 'rule' && top.selectors.length > 0) rules.push({ selectors: top.selectors, decls: parseDecls(buf, problems), media: media() });
      buf = '';
    } else if (ch === ';' && stack.length === 0) {
      // `@import` o `@charset`, afuera de toda regla.
      buf = '';
    } else buf += ch;
  }
  if (stack.length > 0) problems.push('En tu CSS falta cerrar una `{` con su `}`.');
  else if (buf.trim()) problems.push(`En tu CSS, «${buf.trim().replace(/\s+/g, ' ').slice(0, 40)}» quedó fuera de toda regla.`);
  return rules;
}

/** Un largo de una consulta de `@media` en px (`rem` y `em` valen 16 px, el tamaño de letra de partida). */
function px(len: string): number {
  const m = /^(\d+(?:\.\d+)?)(px|rem|em)$/.exec(len.trim());
  if (!m) return NaN;
  return Number(m[1]) * (m[2] === 'px' ? 1 : 16);
}

/** Una condición de `@media` con ancho: `(min-width: 600px)`, `(width >= 600px)`. Lo que no entiende no vale. */
function feature(f: string, width: number): boolean {
  const m = /^\(\s*(min-width|max-width)\s*:\s*([^)]+)\)$/.exec(f);
  if (m) return m[1] === 'min-width' ? width >= px(m[2]) : width <= px(m[2]);
  const r = /^\(\s*width\s*(>=|<=|>|<)\s*([^)]+)\)$/.exec(f);
  if (!r) return false;
  const n = px(r[2]);
  return { '>=': width >= n, '<=': width <= n, '>': width > n, '<': width < n }[r[1] as '>=' | '<=' | '>' | '<'];
}

/** Si una consulta de `@media` vale en una pantalla de este ancho. Entiende `screen`, `all`, `and`, `,` y los anchos. */
export function mediaMatches(media: string, width: number): boolean {
  return splitTop(media, ',').some((q) => {
    const parts = q.trim().toLowerCase().replace(/^only\s+/, '').split(/\s+and\s+/);
    return parts.every((p) => (p === 'screen' || p === 'all' ? true : feature(p.trim(), width)));
  });
}

/** La especificidad de un selector, como `[ids, clases, etiquetas]`. Alcanza para los selectores que enseña la pista. */
export function specificity(selector: string): [number, number, number] {
  let a = 0;
  let b = 0;
  let c = 0;
  let s = selector.replace(/"[^"]*"|'[^']*'/g, '""');
  // `:is()`, `:not()` y `:has()` valen lo que su argumento más específico; `:where()`, nada.
  s = s.replace(/:(is|not|has|where)\(([^()]*)\)/gi, (_, fn: string, arg: string) => {
    if (fn.toLowerCase() !== 'where') {
      const best = splitTop(arg, ',').map(specificity).sort((x, y) => y[0] - x[0] || y[1] - x[1] || y[2] - x[2])[0];
      a += best[0];
      b += best[1];
      c += best[2];
    }
    return ' ';
  });
  s = s.replace(/\[[^\]]*\]/g, () => (b++, ' '));
  s = s.replace(/::[\w-]+/g, () => (c++, ' '));
  s = s.replace(/#[\w-]+/g, () => (a++, ' '));
  s = s.replace(/\.[\w-]+/g, () => (b++, ' '));
  s = s.replace(/:[\w-]+(\([^)]*\))?/g, () => (b++, ' '));
  c += (s.match(/(^|[\s>+~])[a-zA-Z][\w-]*/g) ?? []).length;
  return [a, b, c];
}

/** `el.matches`, pero un selector que el navegador no entiende no calza con nada (en vez de lanzar). */
function matches(el: Element, selector: string): boolean {
  try {
    return el.matches(selector);
  } catch {
    return false;
  }
}

/**
 * El valor que la cascada le da a una propiedad de un elemento en una pantalla de `width` px: la declaración de las
 * reglas que calzan (y las de su `@media`, si vale) que gana por `!important`, por el atributo `style`, por
 * especificidad y, a igualdad, por ser la última. Sin herencia ni valores por omisión: `undefined` si nadie la declara.
 */
export function cascaded(page: PageRun, el: Element, prop: string, width = DESKTOP): string | undefined {
  let best: { key: number[]; value: string } | undefined;
  const consider = (decls: CssDecl[], spec: number[], order: number) => {
    for (const d of decls) {
      if (d.prop !== prop) continue;
      const key = [d.important ? 1 : 0, ...spec, order];
      if (!best || compare(key, best.key) >= 0) best = { key, value: d.value };
    }
  };
  page.rules.forEach((r, i) => {
    if (r.media !== null && !mediaMatches(r.media, width)) return;
    const specs = r.selectors.filter((s) => matches(el, s)).map(specificity);
    if (specs.length === 0) return;
    const spec = specs.sort((x, y) => y[0] - x[0] || y[1] - x[1] || y[2] - x[2])[0];
    consider(r.decls, [0, ...spec], i);
  });
  const inline = el.getAttribute('style');
  if (inline) consider(parseDecls(inline, []), [1, 0, 0, 0], page.rules.length);
  return best?.value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function compare(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/** Lo que dice la consola después de leer la página: cuánto se leyó y lo que no se entendió. */
function summary(doc: Document, rules: CssRule[], problems: string[]): OutLine[] {
  const count = doc.body ? doc.body.querySelectorAll('*').length : 0;
  const lines: OutLine[] = [{ kind: 'out', text: `Leí tu página: ${count === 1 ? '1 elemento' : `${count} elementos`} en el <body> y ${rules.length === 1 ? '1 regla' : `${rules.length} reglas`} de CSS.` }];
  if (doc.querySelector('script') || [...doc.querySelectorAll('*')].some((el) => [...el.attributes].some((a) => /^on/i.test(a.name)))) {
    lines.push({ kind: 'out', text: 'Aquí no corre JavaScript: los <script> y los atributos como onclick se quedan sin correr.' });
  }
  if (doc.querySelector('link[rel~="stylesheet" i]')) {
    lines.push({ kind: 'out', text: 'Un <link> a otra hoja no se baja aquí: la página es un solo archivo, así que el CSS va en un <style>.' });
  }
  for (const p of problems) lines.push({ kind: 'err', text: p });
  return lines;
}

/** Lee la página del jugador. `parser` es el `DOMParser` de la página (o el de jsdom en las pruebas). */
export function runHtmlStep(code: string, parser: DOMParser): StepRun {
  const doc = parser.parseFromString(code, 'text/html');
  const problems: string[] = [];
  const rules = [...doc.querySelectorAll('style')].flatMap((s) => parseCss(s.textContent ?? '', problems));
  return { output: summary(doc, rules, problems), error: null, vars: {}, calls: [], page: { doc, rules } };
}

/**
 * La vista previa: la página del jugador con una CSP propia que no deja bajar nada (ni imágenes de afuera, ni otras
 * hojas, ni scripts), para el `srcdoc` de un `iframe` con `sandbox` vacío. Va justo después del `<!doctype>` (antes, la
 * página se vería en modo «quirks») y antes que todo lo demás: una CSP en `<meta>` vale para lo que viene después. Una
 * segunda CSP del jugador solo puede sumar restricciones.
 */
export const PREVIEW_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:";
export function previewDoc(code: string): string {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}">`;
  const doctype = /^\s*<!doctype[^>]*>/i.exec(code);
  return doctype ? `${doctype[0]}${meta}${code.slice(doctype[0].length)}` : `${meta}${code}`;
}

// ── Ayudas para escribir las pruebas ─────────────────────────────────────────

/** La página leída. Una prueba de HTML sin página (no debería pasar) lanza, y `gradeStep` la cuenta como no cumplida. */
export function pageOf(run: StepRun): PageRun {
  if (!run.page) throw new Error('el paso no es de HTML');
  return run.page;
}

/** Los elementos que calzan con un selector, en el orden de la página. */
export const all = (run: StepRun, selector: string): Element[] => [...pageOf(run).doc.querySelectorAll(selector)];

/** El texto de un elemento como se lee: con los espacios juntados y sin los de las puntas. */
export const textOf = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** El valor de un atributo sin espacios en las puntas, o null si no está. */
export const attr = (el: Element | null | undefined, name: string) => el?.getAttribute(name)?.trim() ?? null;

/** El valor que la cascada le da a una propiedad del primer elemento que calza con `selector` (ver `cascaded`). */
export function styleOf(run: StepRun, selector: string, prop: string, width = DESKTOP): string | undefined {
  const el = pageOf(run).doc.querySelector(selector);
  return el ? cascaded(pageOf(run), el, prop, width) : undefined;
}

/** Si `a` va antes que `b` en la página. */
export const before = (a: Element | null | undefined, b: Element | null | undefined) =>
  !!a && !!b && (a.compareDocumentPosition(b) & 4) !== 0; // Node.DOCUMENT_POSITION_FOLLOWING, sin depender de `Node`

/** Los campos que se llenan: los `input` (menos los ocultos y los botones), los `select` y los `textarea`. */
export const fields = (run: StepRun) =>
  all(run, 'input, select, textarea').filter((el) => !/^(hidden|submit|button|reset|image)$/i.test(attr(el, 'type') ?? ''));

/** El `<label>` de un campo: el que lo envuelve o el que lo nombra con `for`, si tiene texto. */
export function labelOf(run: StepRun, field: Element): Element | undefined {
  const id = attr(field, 'id');
  const found = field.closest('label') ?? (id ? all(run, 'label').find((l) => attr(l, 'for') === id) : undefined);
  return found && textOf(found) !== '' ? found : undefined;
}
