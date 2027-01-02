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

// ── Las declaraciones: cada atajo se abre en sus propiedades largas ─────────

/** Los valores que valen en cualquier propiedad. */
const WIDE = /^(inherit|initial|unset|revert|revert-layer)$/i;
/** Un largo, o lo que el navegador calcula (una función o una variable): no se revisa por dentro. */
const LENGTH = /^(0|[-+]?\d*\.?\d+(px|rem|em|%|vw|vh|vmin|vmax|svw|svh|dvw|dvh|lvw|lvh|ch|ex|lh|rlh|pt|pc|cm|mm|in|q)|auto|(calc|min|max|clamp|var|env)\(.*\))$/i;
const FONT_SIZE_WORDS = /^(xx-small|x-small|small|medium|large|x-large|xx-large|xxx-large|smaller|larger)$/i;
const BORDER_STYLES = new Set(['none', 'hidden', 'dotted', 'dashed', 'solid', 'double', 'groove', 'ridge', 'inset', 'outset']);
const BORDER_WIDTHS = /^(thin|medium|thick)$/i;
const DISPLAY_ONE = new Set([
  'block', 'inline', 'inline-block', 'flex', 'inline-flex', 'grid', 'inline-grid', 'flow-root', 'none', 'contents', 'list-item',
  'table', 'inline-table', 'table-row', 'table-cell', 'table-caption', 'table-column', 'table-row-group', 'table-header-group',
  'table-footer-group', 'table-column-group', 'ruby',
]);
/** Los valores de dos palabras de `display` (`block flex`) con su nombre de una (`flex`). */
const DISPLAY_TWO: Record<string, string> = {
  'block flow': 'block', 'inline flow': 'inline', 'inline flow-root': 'inline-block', 'block flex': 'flex', 'inline flex': 'inline-flex',
  'block grid': 'grid', 'inline grid': 'inline-grid', 'block flow-root': 'flow-root', 'block table': 'table', 'inline table': 'inline-table',
};
/** Las propiedades de palabras fijas que miran las pruebas: un valor que no está aquí, el navegador lo ignora. */
const KEYWORDS: Record<string, Set<string>> = {
  'box-sizing': new Set(['content-box', 'border-box']),
  'flex-direction': new Set(['row', 'row-reverse', 'column', 'column-reverse']),
  'flex-wrap': new Set(['nowrap', 'wrap', 'wrap-reverse']),
};
const SIDES = ['top', 'right', 'bottom', 'left'] as const;
type Side = (typeof SIDES)[number];
/** Las partes lógicas, para una página en español (de izquierda a derecha y de arriba abajo). */
const LOGICAL: Record<string, Side[]> = {
  block: ['top', 'bottom'], inline: ['left', 'right'], 'block-start': ['top'], 'block-end': ['bottom'], 'inline-start': ['left'], 'inline-end': ['right'],
};

/** Los valores separados por espacios, sin partir lo que está entre paréntesis. */
const words = (value: string) => splitTop(value.trim().replace(/\s+/g, ' '), ' ').filter(Boolean);
const balanced = (v: string) => [...v].reduce((d, ch) => (d < 0 ? d : ch === '(' ? d + 1 : ch === ')' ? d - 1 : d), 0) === 0;

/** De 1 a 4 valores, como en `padding: 1rem 2rem`: arriba, derecha, abajo, izquierda. */
function fourSides(value: string): string[] | null {
  const v = words(value);
  if (v.length < 1 || v.length > 4) return null;
  const [t, r = t, b = t, l = r] = v;
  return [t, r, b, l];
}

/** `border: 1px solid #888` en su ancho, su estilo y su color. Lo que falta toma su valor de partida, como en el navegador. */
function borderParts(value: string): { width: string; style: string; color: string } | null {
  let width: string | undefined;
  let style: string | undefined;
  let color: string | undefined;
  for (const w of words(value)) {
    const low = w.toLowerCase();
    if (style === undefined && BORDER_STYLES.has(low)) style = low;
    else if (width === undefined && (BORDER_WIDTHS.test(w) || (LENGTH.test(w) && !/^auto$/i.test(w)))) width = w;
    else if (color === undefined) color = w;
    else return null;
  }
  if (width === undefined && style === undefined && color === undefined) return null;
  return { width: width ?? 'medium', style: style ?? 'none', color: color ?? 'currentcolor' };
}

/** El tamaño de letra de un atajo `font` (`bold 1rem/1.5 system-ui`): el último largo antes de la familia. */
function fontSize(value: string): string | null {
  const m = /(?:^|\s)((?:[-+]?\d*\.?\d+(?:px|rem|em|%|pt|vw|vh|ch|ex))|xx-small|x-small|small|medium|large|x-large|xx-large|smaller|larger)(?:\s*\/\s*\S+)?\s+\S/i.exec(value);
  return m ? m[1] : null;
}

/**
 * Una declaración como la guarda el navegador: los atajos (`padding`, `gap`, `border`, `font`…) en sus propiedades
 * largas, y `display: block flex` como `flex`. `null` si el valor no vale: el navegador la ignora, y aquí también.
 */
function expand(prop: string, value: string): [string, string][] | null {
  if (value === '' || !balanced(value)) return null;
  const wide = WIDE.test(value) || /\bvar\(/i.test(value);
  const sides = (name: (s: Side) => string, list: Side[], vals: string[] | null, ok: (v: string) => boolean): [string, string][] | null =>
    vals && (wide || vals.every(ok)) ? list.map((s, i) => [name(s), vals[i]]) : null;
  const length = (v: string) => LENGTH.test(v);
  const box = /^(margin|padding)(?:-(block|inline|block-start|block-end|inline-start|inline-end|top|right|bottom|left))?$/.exec(prop);
  if (box) {
    const [, kind, part] = box;
    const name = (s: Side) => `${kind}-${s}`;
    if (!part) return sides(name, [...SIDES], wide ? [value, value, value, value] : fourSides(value), length);
    const list = LOGICAL[part] ?? [part as Side];
    const vals = wide ? list.map(() => value) : words(value);
    const full = list.length === 2 && vals.length === 1 ? [vals[0], vals[0]] : vals;
    return full.length === list.length ? sides(name, list, full, length) : null;
  }
  if (prop === 'gap' || prop === 'grid-gap') {
    const v = wide ? [value] : words(value);
    if (v.length < 1 || v.length > 2 || !(wide || v.every(length))) return null;
    return [['row-gap', v[0]], ['column-gap', v[1] ?? v[0]]];
  }
  if (prop === 'row-gap' || prop === 'column-gap' || prop === 'grid-row-gap' || prop === 'grid-column-gap') {
    return wide || length(value) ? [[prop.replace('grid-', ''), value]] : null;
  }
  const border = /^border(?:-(top|right|bottom|left|block|inline))?$/.exec(prop);
  if (border) {
    const list = border[1] ? (LOGICAL[border[1]] ?? [border[1] as Side]) : [...SIDES];
    const parts = wide ? { width: value, style: value, color: value } : borderParts(value);
    if (!parts) return null;
    return list.flatMap((s) => [[`border-${s}-width`, parts.width], [`border-${s}-style`, parts.style], [`border-${s}-color`, parts.color]] as [string, string][]);
  }
  const borderPart = /^border-(style|width|color)$/.exec(prop);
  if (borderPart) {
    const kind = borderPart[1];
    const ok = kind === 'style' ? (v: string) => BORDER_STYLES.has(v.toLowerCase()) : kind === 'width' ? (v: string) => BORDER_WIDTHS.test(v) || length(v) : () => true;
    return sides((s) => `border-${s}-${kind}`, [...SIDES], wide ? [value, value, value, value] : fourSides(value), ok);
  }
  const sidePart = /^border-(top|right|bottom|left)-(style|width|color)$/.exec(prop);
  if (sidePart) {
    const kind = sidePart[2];
    const ok = wide || (kind === 'style' ? BORDER_STYLES.has(value.toLowerCase()) : kind === 'width' ? BORDER_WIDTHS.test(value) || length(value) : true);
    return ok ? [[prop, value]] : null;
  }
  if (prop === 'font') {
    if (wide) return [['font-size', value]];
    const size = fontSize(value);
    return size ? [['font-size', size]] : null;
  }
  if (prop === 'font-size') return wide || length(value) || FONT_SIZE_WORDS.test(value) ? [[prop, value]] : null;
  if (prop === 'display') {
    const low = value.toLowerCase().replace(/\s+/g, ' ');
    if (wide) return [[prop, low]];
    if (DISPLAY_ONE.has(low)) return [[prop, low]];
    return DISPLAY_TWO[low] ? [[prop, DISPLAY_TWO[low]]] : null;
  }
  const keywords = KEYWORDS[prop];
  if (keywords) return wide || keywords.has(value.toLowerCase()) ? [[prop, value]] : null;
  return [[prop, value]];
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
    const prop = text.slice(0, colon).trim().toLowerCase();
    const longhands = prop.startsWith('--') ? [[prop, value] as [string, string]] : expand(prop, value);
    if (!longhands) {
      problems.push(`En tu CSS, \`${prop}: ${value.replace(/\s+/g, ' ').slice(0, 40)}\` no es un valor que el navegador entienda: la ignora, y aquí tampoco cuenta.`);
      continue;
    }
    for (const [p, v] of longhands) out.push({ prop: p, value: v, important });
  }
  return out;
}

/**
 * Las reglas de una hoja de estilos, en el orden en que aparecen, con las de `@media` marcadas. `@keyframes` y
 * `@font-face` se saltan: no cambian lo que miran las pruebas. Lo que no se lee (`@supports`, una regla dentro de otra,
 * una llave sin cerrar, una declaración sin `:`, un valor que no vale) va a `problems`, con palabras para el jugador.
 */
export function parseCss(css: string, problems: string[] = []): CssRule[] {
  const src = stripComments(css);
  const rules: CssRule[] = [];
  type Frame = { kind: 'rule'; selectors: string[]; before: string } | { kind: 'media'; media: string } | { kind: 'skip' };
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
      const top = stack.at(-1);
      if (top?.kind === 'rule') {
        // CSS anidado: lo de antes del bloque de adentro son declaraciones de la regla, y no se pierden.
        const cut = buf.lastIndexOf(';');
        top.before += `${buf.slice(0, cut + 1)}`;
        buf = '';
        problems.push('En tu CSS hay una regla dentro de otra: aquí no se lee. Escríbela aparte, con su selector completo.');
        stack.push({ kind: 'skip' });
        continue;
      }
      const prelude = buf.trim();
      buf = '';
      if (stack.some((f) => f.kind === 'skip')) stack.push({ kind: 'skip' });
      else if (/^@media\b/i.test(prelude)) stack.push({ kind: 'media', media: prelude.slice(6).trim() });
      else if (prelude.startsWith('@')) {
        const name = /^@[\w-]+/.exec(prelude)?.[0] ?? prelude;
        if (!/^@(keyframes|-webkit-keyframes|font-face|page)$/i.test(name)) problems.push(`En tu CSS, \`${name}\` no se lee aquí: las reglas de adentro no cuentan.`);
        stack.push({ kind: 'skip' });
      } else {
        const selectors = splitTop(prelude, ',').map((s) => s.trim().replace(/\s+/g, ' ')).filter(Boolean);
        if (selectors.length === 0) problems.push('En tu CSS hay una `{` sin selector antes.');
        stack.push({ kind: 'rule', selectors, before: '' });
      }
    } else if (ch === '}') {
      const top = stack.pop();
      if (!top) problems.push('En tu CSS sobra una `}`.');
      else if (top.kind === 'rule' && top.selectors.length > 0) rules.push({ selectors: top.selectors, decls: parseDecls(`${top.before};${buf}`, problems), media: media() });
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

const OPS: Record<string, (a: number, b: number) => boolean> = { '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b, '=': (a, b) => a === b };

/**
 * Una condición de `@media` con ancho: `(min-width: 600px)`, `(width >= 600px)`, `(600px <= width)` o
 * `(400px <= width < 800px)`. Lo que no entiende no vale.
 */
function feature(f: string, width: number): boolean {
  const m = /^\(\s*(min-width|max-width|width)\s*:\s*([^)]+)\)$/.exec(f);
  if (m) return m[1] === 'min-width' ? width >= px(m[2]) : m[1] === 'max-width' ? width <= px(m[2]) : width === px(m[2]);
  const LEN = String.raw`(\d+(?:\.\d+)?(?:px|rem|em))`;
  const OP = '(<=|>=|<|>|=)';
  const r = new RegExp(String.raw`^\(\s*(?:${LEN}\s*${OP}\s*)?width(?:\s*${OP}\s*${LEN})?\s*\)$`).exec(f);
  if (!r || (r[1] === undefined && r[3] === undefined)) return false;
  const left = r[1] === undefined || OPS[r[2]](px(r[1]), width);
  const right = r[3] === undefined || OPS[r[3]](width, px(r[4]));
  return left && right;
}

/** Si una consulta de `@media` vale en una pantalla de este ancho: `screen`, `all`, `print`, `not`, `only`, `and`, `,` y los anchos. */
export function mediaMatches(media: string, width: number): boolean {
  return splitTop(media, ',').some((q) => {
    let text = q.trim().toLowerCase();
    const not = /^not\s+/.test(text);
    text = text.replace(/^(not|only)\s+/, '');
    const parts = text.split(/\s+and\s+/);
    const yes = parts.every((p) => (p === 'screen' || p === 'all' ? true : p === 'print' || p === 'speech' ? false : feature(p.trim(), width)));
    return not ? !yes : yes;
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
  s = s.replace(/::[\w-]+|:(before|after|first-line|first-letter)\b/g, () => (c++, ' '));
  s = s.replace(/#[\w-]+/g, () => (a++, ' '));
  s = s.replace(/\.[\w-]+/g, () => (b++, ' '));
  s = s.replace(/:[\w-]+(\([^)]*\))?/g, () => (b++, ' '));
  c += (s.match(/(^|[\s>+~])[a-zA-Z][\w-]*/g) ?? []).length;
  return [a, b, c];
}

/** Un pseudoelemento (`::before`): el selector apunta a algo que no es un elemento de la página. */
const PSEUDO_ELEMENT = /::?(before|after|first-line|first-letter|marker|placeholder|selection|backdrop|file-selector-button)\b/gi;

/** Si el navegador entiende el selector. Uno con pseudoelemento se revisa sin él (jsdom no los acepta en `matches`). */
function validSelector(doc: Document, selector: string): boolean {
  try {
    doc.querySelector(selector.replace(PSEUDO_ELEMENT, '') || '*');
    return true;
  } catch {
    return false;
  }
}

function matches(el: Element, selector: string): boolean {
  if (new RegExp(PSEUDO_ELEMENT.source, 'i').test(selector)) return false;
  try {
    return el.matches(selector);
  } catch {
    return false;
  }
}

/**
 * El valor que la cascada le da a una propiedad larga de un elemento (`padding-top`, no `padding`) en una pantalla de
 * `width` px: la declaración de las reglas que calzan (y las de su `@media`, si vale) que gana por `!important`, por el
 * atributo `style`, por especificidad y, a igualdad, por ser la última. Sin herencia ni valores por omisión:
 * `undefined` si nadie la declara.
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
  const rules = [...doc.querySelectorAll('style')]
    .flatMap((s) => parseCss(s.textContent ?? '', problems))
    .filter((r) => {
      // Como en el navegador: un selector que no se entiende deja sin efecto la regla entera, con los demás de su lista.
      const bad = r.selectors.find((sel) => !validSelector(doc, sel));
      if (bad) problems.push(`En tu CSS, el selector «${bad.slice(0, 40)}» no se entiende, y el navegador ignora la regla entera.`);
      return !bad;
    });
  return { output: summary(doc, rules, problems), error: null, vars: {}, calls: [], page: { doc, rules } };
}

/**
 * La vista previa: la página del jugador para el `srcdoc` de un `iframe` con `sandbox` vacío, con una CSP propia que no
 * deja bajar nada (ni imágenes de afuera, ni otras hojas, ni scripts). Se arma con el `DOMParser`, no con texto:
 * - la CSP va primera en `<head>`, y vale para todo lo que viene después (una del jugador solo puede sumar restricciones);
 * - los enlaces no navegan: un documento `about:srcdoc` toma la dirección de la app como base, y `#ruta` cargaría la app
 *   dentro del marco (y `frame-ancestors 'none'` lo dejaría en una página de error). Su `href` pasa a `data-href` y se
 *   siguen viendo como enlaces. `<base>` y `<meta http-equiv="refresh">` se quitan por lo mismo;
 * - el `<!doctype>` se conserva si estaba: sin él, la página se ve en modo «quirks», como en un navegador.
 * La prueba del paso mira la página del jugador tal como la escribió, no esta.
 */
export const PREVIEW_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:";
const LINK_LOOK = ':where(a[data-href]) { color: LinkText; text-decoration: underline; cursor: pointer; }';
export function previewDoc(code: string, parser: DOMParser = new DOMParser()): string {
  const doc = parser.parseFromString(code, 'text/html');
  for (const a of doc.querySelectorAll('a[href], area[href]')) {
    a.setAttribute('data-href', a.getAttribute('href') ?? '');
    a.removeAttribute('href');
  }
  for (const el of doc.querySelectorAll('base, meta[http-equiv="refresh" i]')) el.remove();
  const csp = doc.createElement('meta');
  csp.setAttribute('http-equiv', 'Content-Security-Policy');
  csp.setAttribute('content', PREVIEW_CSP);
  const look = doc.createElement('style');
  look.textContent = LINK_LOOK;
  doc.head.prepend(csp, look);
  return `${doc.doctype ? `<!doctype ${doc.doctype.name}>` : ''}${doc.documentElement.outerHTML}`;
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
