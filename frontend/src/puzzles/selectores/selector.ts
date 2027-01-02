// El motor de Selectores: lee un selector de CSS y dice qué elementos de un árbol de HTML toma, sin el navegador. Nada
// se aplica a la página: el árbol es un dato y la vista se arma con elementos de React. Acepta una parte de Selectors 4
// (la que enseña HTML y CSS): etiqueta, `*`, clase, id, atributos (`[a]`, `=`, `~=`, `|=`, `^=`, `$=`, `*=`),
// `:first-child`, `:last-child`, `:nth-child(An+B)`, `:not(…)` con selectores sin combinadores, los cuatro combinadores
// (espacio, `>`, `+`, `~`) y la lista con coma. Lo que el navegador acepta y este motor no (`:hover`, `:has()`,
// pseudoelementos, escapes…) se rechaza con un mensaje que dice qué vale aquí.
//
// Se compara con `document.querySelectorAll` de Chromium (e2e/estatico/selectores.e2e.ts): miles de árboles y
// selectores al azar, también inválidos, tienen que dar lo mismo. El árbol vive dentro de `<body>` de un documento
// `<!doctype html>` (sin modo quirks: clases e ids distinguen mayúsculas), y solo se devuelven sus elementos.

/** Un elemento del árbol del puzzle. Sin texto suelto entre hermanos: `:first-child` mira solo elementos. */
export interface El {
  /** En minúsculas, como la escribe el HTML. */
  tag: string;
  id?: string;
  /** El atributo `class` tal como se escribe: clases separadas por un espacio. */
  class?: string;
  /** Otros atributos, en el orden en que se muestran. Los nombres en minúsculas. */
  attrs?: readonly (readonly [string, string])[];
  /** El texto de adentro, si lo tiene (se muestra; no cambia qué se toma). */
  text?: string;
  children?: readonly El[];
  /** Marcado: el puzzle pide tomarlo. */
  mark?: boolean;
}

export type Combinator = ' ' | '>' | '+' | '~';

export type Simple =
  | { t: 'class'; name: string }
  | { t: 'id'; name: string }
  | { t: 'attr'; name: string; op?: '=' | '~=' | '|=' | '^=' | '$=' | '*='; value?: string }
  | { t: 'first' }
  | { t: 'last' }
  | { t: 'nth'; a: number; b: number }
  | { t: 'not'; list: Compound[] };

export interface Compound {
  /** La etiqueta en minúsculas, `*` o nada. */
  tag?: string;
  simple: Simple[];
}

export interface Complex {
  compounds: Compound[];
  /** `combinators[k]` va entre `compounds[k]` y `compounds[k + 1]`. */
  combinators: Combinator[];
}

export type ParseResult =
  | { ok: true; list: Complex[]; cost: number }
  // `invalid`: el navegador también lo rechaza (la e2e lo comprueba). `unsupported`: puede que el navegador lo acepte,
  // pero este puzzle no.
  | { ok: false; kind: 'invalid' | 'unsupported'; message: string };

/** El tope de lo que se lee: un selector de puzzle cabe de sobra. */
export const MAX_LENGTH = 200;
/** El tope de los números de `:nth-child()`. */
export const MAX_NTH = 999;

const WS = /[ \t\n\r\f]/;
const NAME_START = /[a-zA-Z_]/;
const NAME = /[a-zA-Z0-9_-]/;
const DIGIT = /[0-9]/;

/** Un carácter para un mensaje: entre comillas, o dicho en palabras si no se ve. */
function show(c: string): string {
  if (c === '\u00a0' || c === '\u202f') return 'un espacio raro (no separable)';
  if (/[\v\u1680\u2000-\u200b\u2028\u2029\u205f\u3000\ufeff]/.test(c)) return 'un espacio raro';
  return `«${c}»`;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

class Fail extends Error {
  constructor(
    readonly kind: 'invalid' | 'unsupported',
    message: string,
  ) {
    super(message);
  }
}

const invalid = (message: string) => new Fail('invalid', message);
const unsupported = (message: string) => new Fail('unsupported', message);

const SUPPORTED_PSEUDO = 'Valen `:first-child`, `:last-child`, `:nth-child(…)` y `:not(…)`.';

class Parser {
  pos = 0;
  /** Lo que cuesta el selector: cada carácter, salvo los espacios que no son «dentro de». */
  cost = 0;

  constructor(readonly src: string) {}

  peek(k = 0): string {
    return this.src[this.pos + k] ?? '';
  }

  eat(): string {
    const c = this.src[this.pos++] ?? '';
    this.cost++;
    return c;
  }

  /** Salta espacios sin cobrarlos y dice cuántos saltó. */
  skipWs(): number {
    const start = this.pos;
    while (WS.test(this.peek()) && this.pos < this.src.length) this.pos++;
    return this.pos - start;
  }

  /** Un carácter que el CSS acepta en un nombre pero este puzzle no: una letra con tilde o un escape. */
  checkExotic(): void {
    const c = this.peek();
    if (c === '\\') throw unsupported('Aquí no valen los escapes con `\\`: los nombres del HTML no los necesitan.');
    if (c && c.charCodeAt(0) > 0x7f) throw unsupported(`Aquí no vale ${show(c)} en un nombre: los del HTML usan letras sin tilde, números, \`-\` y \`_\`.`);
  }

  startsIdent(k = 0): boolean {
    const c = this.peek(k);
    if (NAME_START.test(c)) return true;
    if (c === '-') {
      const d = this.peek(k + 1);
      // `-->` es otra cosa para CSS (el cierre de un comentario de HTML), no un nombre.
      if (d === '-' && this.peek(k + 2) === '>') return false;
      return NAME_START.test(d) || d === '-';
    }
    return false;
  }

  /** Un nombre de CSS (solo ASCII). `what` dice qué faltaba, para el mensaje. */
  ident(what: string): string {
    this.checkExotic();
    if (!this.startsIdent()) {
      if (this.peek() === '-' && this.peek(1) !== '') this.checkExoticAt(1);
      if (DIGIT.test(this.peek()) || (this.peek() === '-' && DIGIT.test(this.peek(1)))) {
        throw invalid(`${what[0].toUpperCase()}${what.slice(1)} no puede empezar con un número.`);
      }
      throw invalid(`Falta ${what}.`);
    }
    let out = '';
    while (NAME.test(this.peek()) && this.pos < this.src.length) out += this.eat();
    this.checkExotic();
    return out;
  }

  checkExoticAt(k: number): void {
    const save = this.pos;
    this.pos += k;
    try {
      this.checkExotic();
    } finally {
      this.pos = save;
    }
  }

  list(): Complex[] {
    const out: Complex[] = [];
    this.skipWs();
    if (this.pos >= this.src.length) throw invalid('Escribe un selector.');
    for (;;) {
      out.push(this.complex());
      this.skipWs();
      if (this.pos >= this.src.length) return out;
      if (this.peek() === ',') {
        this.eat();
        this.skipWs();
        if (this.pos >= this.src.length || this.peek() === ',') throw invalid('Después de la coma falta otro selector.');
        continue;
      }
      if (this.peek() === ')') throw invalid('Sobra un «)».');
      throw invalid(`${cap(show(this.peek()))} no va ahí.`);
    }
  }

  complex(): Complex {
    const compounds = [this.required('al comienzo')];
    const combinators: Combinator[] = [];
    for (;;) {
      const ws = this.skipWs();
      const c = this.peek();
      if (c === '>' || c === '+' || c === '~') {
        this.eat();
        this.skipWs();
        combinators.push(c);
        compounds.push(this.required(`después de «${c}»`));
        continue;
      }
      if (c === '' || c === ',' || c === ')') return { compounds, combinators };
      if (ws === 0) {
        this.checkExotic();
        if (c === '|') throw unsupported('Aquí no valen los espacios de nombres con `|`.');
        if (c === '&') throw unsupported('Aquí no vale `&`: es del CSS anidado.');
        throw invalid(`${cap(show(c))} no va ahí.`);
      }
      // Un espacio sin otro combinador es «dentro de»: cuesta un carácter.
      this.cost++;
      combinators.push(' ');
      compounds.push(this.required('después del espacio'));
    }
  }

  /** Un selector compuesto que tiene que estar. */
  required(where: string): Compound {
    const c = this.compound();
    if (c) return c;
    const ch = this.peek();
    if (ch === '') throw invalid(`Falta a quién ${where}.`);
    if (ch === ',') throw invalid('Antes de la coma falta un selector.');
    if (ch === '>' || ch === '+' || ch === '~') {
      throw invalid(where === 'al comienzo' ? `Antes de «${ch}» falta a quién.` : `Dos combinadores seguidos: falta a quién entre ellos.`);
    }
    this.checkExotic();
    if (ch === '|') throw unsupported('Aquí no valen los espacios de nombres con `|`.');
    if (ch === '&') throw unsupported('Aquí no vale `&`: es del CSS anidado.');
    if (DIGIT.test(ch)) throw invalid('Una etiqueta no puede empezar con un número.');
    throw invalid(`${cap(show(ch))} no va ahí.`);
  }

  compound(): Compound | null {
    if (this.peek() === '&') throw unsupported('Aquí no vale `&`: es del CSS anidado.');
    let tag: string | undefined;
    if (this.peek() === '*') {
      this.eat();
      tag = '*';
    } else if (this.startsIdent()) {
      tag = this.ident('la etiqueta').toLowerCase();
    }
    if (this.peek() === '|') throw unsupported('Aquí no valen los espacios de nombres con `|`.');
    const simple: Simple[] = [];
    for (;;) {
      const c = this.peek();
      if (c === '.') {
        this.eat();
        simple.push({ t: 'class', name: this.ident('el nombre de la clase después del punto') });
      } else if (c === '#') {
        this.eat();
        simple.push({ t: 'id', name: this.ident('el id después de «#»') });
      } else if (c === '[') {
        simple.push(this.attr());
      } else if (c === ':') {
        simple.push(this.pseudo());
      } else if (c === '&') {
        throw unsupported('Aquí no vale `&`: es del CSS anidado.');
      } else {
        break;
      }
    }
    if (tag === undefined && simple.length === 0) return null;
    return { tag, simple };
  }

  attr(): Simple {
    this.eat();
    this.skipWs();
    if (this.peek() === '*' || this.peek() === '|') throw unsupported('Aquí no valen los espacios de nombres con `|`.');
    const name = this.ident('el nombre del atributo después de «[»').toLowerCase();
    // Clases e ids tienen su forma: con `[class*=…]` se elegiría por pedazos de palabras, por casualidad.
    if (name === 'class') throw unsupported('Para elegir por clase usa el punto, como `.caja`: aquí `[class…]` no vale.');
    if (name === 'id') throw unsupported('Para elegir por id usa `#`, como `#b`: aquí `[id…]` no vale.');
    this.skipWs();
    if (this.peek() === '|' && this.peek(1) !== '=') throw unsupported('Aquí no valen los espacios de nombres con `|`.');
    if (this.peek() === ']') {
      this.eat();
      return { t: 'attr', name };
    }
    if (this.pos >= this.src.length) throw unsupported('Falta cerrar el «[» con «]».');
    let op: NonNullable<Extract<Simple, { t: 'attr' }>['op']>;
    if (this.peek() === '=') {
      this.eat();
      op = '=';
    } else if ('~|^$*'.includes(this.peek()) && this.peek(1) === '=') {
      op = `${this.eat()}${this.eat()}` as typeof op;
    } else {
      throw invalid(`En «[${name}…]» falta «]» o un «=» con el valor.`);
    }
    this.skipWs();
    let value: string;
    const q = this.peek();
    if (q === '"' || q === "'") {
      this.eat();
      value = '';
      for (;;) {
        const c = this.peek();
        if (c === '') throw unsupported(`Falta cerrar la comilla «${q}».`);
        if (c === '\\') throw unsupported('Aquí no valen los escapes con `\\`: los valores del HTML no los necesitan.');
        if (c === '\n' || c === '\r' || c === '\f') throw invalid('Un valor entre comillas no puede partirse en dos líneas.');
        this.eat();
        if (c === q) break;
        value += c;
      }
    } else {
      if (this.pos >= this.src.length) throw unsupported('Falta el valor y cerrar el «[» con «]».');
      if (DIGIT.test(this.peek()) || (this.peek() === '-' && DIGIT.test(this.peek(1)))) {
        throw invalid('Un valor sin comillas no puede empezar con un número: ponlo entre comillas.');
      }
      value = this.ident(`el valor después de «${op}»`);
    }
    this.skipWs();
    if (this.pos >= this.src.length) throw unsupported('Falta cerrar el «[» con «]».');
    if (this.peek() === ']') {
      this.eat();
      return { t: 'attr', name, op, value };
    }
    if (/^[iIsS][ \t\n\r\f]*\]/.test(this.src.slice(this.pos))) throw unsupported('Aquí no valen las marcas `i` ni `s` al final de un atributo.');
    throw invalid(`En «[${name}${op}…]» falta «]», o el valor lleva espacios y necesita comillas.`);
  }

  pseudo(): Simple {
    this.eat();
    if (this.peek() === ':') {
      throw unsupported('Aquí no valen los pseudoelementos como `::before`: toman una parte de un elemento, no el elemento.');
    }
    this.checkExotic();
    if (!this.startsIdent()) throw invalid('Después de «:» falta el nombre, como `first-child`.');
    const name = this.ident('el nombre después de «:»').toLowerCase();
    if (this.peek() === '(') {
      this.eat();
      if (name === 'nth-child') return this.nth();
      if (name === 'not') return this.not();
      throw unsupported(`Aquí no vale \`:${name}()\`. ${SUPPORTED_PSEUDO}`);
    }
    if (name === 'first-child') return { t: 'first' };
    if (name === 'last-child') return { t: 'last' };
    if (name === 'hover' || name === 'focus' || name === 'active' || name === 'visited' || name === 'focus-visible') {
      throw unsupported(`\`:${name}\` depende de lo que hace la persona, y aquí nadie toca nada: elige por lo que dice el HTML.`);
    }
    if (name === 'nth-child' || name === 'not') throw invalid(`\`:${name}\` necesita paréntesis: \`:${name}(…)\`.`);
    throw unsupported(`Aquí no vale \`:${name}\`. ${SUPPORTED_PSEUDO}`);
  }

  nth(): Simple {
    const start = this.pos;
    while (this.peek() !== ')' && this.pos < this.src.length) this.pos++;
    const inner = this.src.slice(start, this.pos);
    if (this.pos >= this.src.length) throw unsupported('Falta cerrar `:nth-child(` con «)».');
    this.pos++;
    // Solo los espacios de CSS: `trim()` también quitaría el espacio no separable, que CSS no cuenta como espacio.
    const text = inner.replace(/^[ \t\n\r\f]+|[ \t\n\r\f]+$/g, '').toLowerCase();
    // El costo: lo de adentro sin espacios, y los paréntesis.
    this.cost += text.replace(/[ \t\n\r\f]/g, '').length + 1;
    if (inner.includes('\\')) throw unsupported('Aquí no valen los escapes con `\\`.');
    if (/\bof\b/.test(text)) throw unsupported('Aquí no vale `of` dentro de `:nth-child()`.');
    const ab = parseAnB(text);
    if (!ab) throw invalid('`:nth-child(…)` lleva un número (`2`), `odd`, `even` o una fórmula como `2n+1`.');
    // Chromium se equivoca cerca de 2^31 (`2147483647n+1` no toma ni el primero): aquí los números son chicos.
    if (Math.abs(ab.a) > MAX_NTH || Math.abs(ab.b) > MAX_NTH) throw unsupported(`Aquí los números de \`:nth-child()\` van hasta ${MAX_NTH}.`);
    return { t: 'nth', ...ab };
  }

  not(): Simple {
    const list: Compound[] = [];
    for (;;) {
      this.skipWs();
      const c = this.compound();
      if (!c) {
        if (this.pos >= this.src.length) throw unsupported('Falta cerrar `:not(` con «)».');
        if (this.peek() === ')') throw invalid('`:not()` necesita un selector adentro.');
        if (this.peek() === ',') throw invalid('Dentro de `:not()`, antes de la coma falta un selector.');
        if ('>+~'.includes(this.peek())) throw unsupported('Dentro de `:not()` va un selector sin combinadores, como `.fragil` o `li:first-child`.');
        this.checkExotic();
        throw invalid(`${cap(show(this.peek()))} no va dentro de \`:not()\`.`);
      }
      list.push(c);
      const ws = this.skipWs();
      const n = this.peek();
      if (n === ')') {
        this.eat();
        return { t: 'not', list };
      }
      if (n === ',') {
        this.eat();
        continue;
      }
      if (n === '') throw unsupported('Falta cerrar `:not(` con «)».');
      if (n === '&') throw unsupported('Aquí no vale `&`: es del CSS anidado.');
      if ('>+~'.includes(n) || (ws > 0 && (n === '*' || n === '.' || n === '#' || n === '[' || n === ':' || this.startsIdent()))) {
        throw unsupported('Dentro de `:not()` va un selector sin espacios ni combinadores, como `.fragil` o `li:first-child`.');
      }
      this.checkExotic();
      throw invalid(`${cap(show(n))} no va dentro de \`:not()\`.`);
    }
  }
}

/** `odd`, `even`, `3`, `-n+3`, `2n - 1`… como los lee CSS (Syntax 3, «An+B»). Sin espacio entre el número y la `n`. */
export function parseAnB(text: string): { a: number; b: number } | null {
  if (text === 'odd') return { a: 2, b: 1 };
  if (text === 'even') return { a: 2, b: 0 };
  let m = /^([+-]?)(\d+)$/.exec(text);
  if (m) return { a: 0, b: Number(`${m[1]}${m[2]}`) };
  m = /^([+-]?)(\d*)n(?:[ \t\n\r\f]*([+-])[ \t\n\r\f]*(\d+))?$/.exec(text);
  if (!m) return null;
  const a = Number(`${m[1]}${m[2] === '' ? '1' : m[2]}`);
  const b = m[3] ? Number(`${m[3]}${m[4]}`) : 0;
  return { a, b };
}

export function parse(src: string): ParseResult {
  if (src.length > MAX_LENGTH) return { ok: false, kind: 'unsupported', message: `El selector pasa de ${MAX_LENGTH} caracteres.` };
  // CSS cambia el carácter nulo por «�» antes de leer: para Chromium es parte de un nombre, no un error.
  if (src.includes('\u0000')) return { ok: false, kind: 'unsupported', message: 'Aquí no vale el carácter nulo.' };
  if (src.includes('/*')) return { ok: false, kind: 'unsupported', message: 'Aquí no valen comentarios dentro del selector.' };
  const p = new Parser(src);
  try {
    const list = p.list();
    return { ok: true, list, cost: p.cost };
  } catch (e) {
    if (e instanceof Fail) return { ok: false, kind: e.kind, message: e.message };
    throw e;
  }
}

// ── El árbol y la coincidencia ───────────────────────────────────────────────

interface Node {
  el: El | null;
  tag: string;
  id: string | undefined;
  classes: readonly string[];
  attrs: ReadonlyMap<string, string>;
  parent: Node | null;
  /** Hermanos, elementos nada más, en orden (él incluido). */
  siblings: Node[];
  /** 1 el primero. */
  index: number;
}

export interface Doc {
  /** Los elementos del puzzle en el orden del HTML (en profundidad, el padre antes que sus hijos). */
  elements: readonly El[];
  nodes: readonly Node[];
}

const classesOf = (cls: string | undefined) => (cls ?? '').split(/[ \t\n\r\f]+/).filter(Boolean);

/** Arma `<html><head></head><body>…árbol…</body></html>` para que `body > …` y `:first-child` den lo del navegador. */
export function buildDoc(tree: readonly El[]): Doc {
  const elements: El[] = [];
  const nodes: Node[] = [];
  const make = (el: El | null, tag: string, parent: Node | null): Node => ({
    el,
    tag,
    id: el?.id,
    classes: classesOf(el?.class),
    attrs: new Map([...(el?.id !== undefined ? [['id', el.id] as const] : []), ...(el?.class !== undefined ? [['class', el.class] as const] : []), ...(el?.attrs ?? [])]),
    parent,
    siblings: [],
    index: 1,
  });
  const html = make(null, 'html', null);
  html.siblings = [html];
  const head = make(null, 'head', html);
  const body = make(null, 'body', html);
  const hs = [head, body];
  hs.forEach((n, k) => Object.assign(n, { siblings: hs, index: k + 1 }));
  // El orden del documento: cada elemento antes que sus hijos.
  const ordered = (list: readonly El[], parent: Node) => {
    const kids = list.map((el) => make(el, el.tag.toLowerCase(), parent));
    kids.forEach((n, k) => Object.assign(n, { siblings: kids, index: k + 1 }));
    for (const [k, el] of list.entries()) {
      elements.push(el);
      nodes.push(kids[k]);
      ordered(el.children ?? [], kids[k]);
    }
  };
  ordered(tree, body);
  return { elements, nodes };
}

/**
 * Los atributos cuyo valor un selector compara sin distinguir mayúsculas en un documento HTML (HTML, «Case-sensitivity
 * of selectors»). Solo letras ASCII: `toLowerCase` no cambia otra cosa en estos valores de puzzle.
 */
const CASE_INSENSITIVE = new Set(
  'accept accept-charset align alink axis bgcolor charset checked clear codetype color compact declare defer dir direction disabled enctype face frame hreflang http-equiv lang language link media method multiple nohref noresize noshade nowrap readonly rel rev rules scope scrolling selected shape target text type valign valuetype vlink'.split(' '),
);

function matchesNth(index: number, a: number, b: number): boolean {
  if (a === 0) return index === b;
  const n = (index - b) / a;
  return Number.isInteger(n) && n >= 0;
}

function matchesSimple(node: Node, s: Simple): boolean {
  switch (s.t) {
    case 'class':
      return node.classes.includes(s.name);
    case 'id':
      return node.id === s.name;
    case 'attr': {
      const raw = node.attrs.get(s.name);
      if (raw === undefined) return false;
      // HTML compara sin mayúsculas el valor de algunos atributos (`type`, `lang`…), como Chromium.
      const fold = CASE_INSENSITIVE.has(s.name);
      const v = fold ? raw.toLowerCase() : raw;
      const want = fold ? (s.value ?? '').toLowerCase() : (s.value ?? '');
      switch (s.op) {
        case undefined:
          return true;
        case '=':
          return v === want;
        case '~=':
          return want !== '' && !/[ \t\n\r\f]/.test(want) && classesOf(v).includes(want);
        case '|=':
          return v === want || v.startsWith(`${want}-`);
        case '^=':
          return want !== '' && v.startsWith(want);
        case '$=':
          return want !== '' && v.endsWith(want);
        case '*=':
          return want !== '' && v.includes(want);
      }
      return false;
    }
    case 'first':
      return node.index === 1;
    case 'last':
      return node.index === node.siblings.length;
    case 'nth':
      return matchesNth(node.index, s.a, s.b);
    case 'not':
      return !s.list.some((c) => matchesCompound(node, c));
  }
}

function matchesCompound(node: Node, c: Compound): boolean {
  if (c.tag !== undefined && c.tag !== '*' && c.tag !== node.tag) return false;
  return c.simple.every((s) => matchesSimple(node, s));
}

/** ¿`node` cumple `compounds[0..k]`, con `compounds[k]` en él? De derecha a izquierda, probando cada camino. */
function matchesFrom(node: Node, sel: Complex, k: number): boolean {
  if (!matchesCompound(node, sel.compounds[k])) return false;
  if (k === 0) return true;
  const comb = sel.combinators[k - 1];
  switch (comb) {
    case '>':
      return node.parent !== null && matchesFrom(node.parent, sel, k - 1);
    case ' ':
      for (let p = node.parent; p; p = p.parent) if (matchesFrom(p, sel, k - 1)) return true;
      return false;
    case '+':
      return node.index > 1 && matchesFrom(node.siblings[node.index - 2], sel, k - 1);
    case '~':
      for (let j = node.index - 2; j >= 0; j--) if (matchesFrom(node.siblings[j], sel, k - 1)) return true;
      return false;
  }
}

/** Qué elementos del árbol toma la lista, en el orden del HTML (índices de `doc.elements`). */
export function select(doc: Doc, list: readonly Complex[]): number[] {
  const out: number[] = [];
  doc.nodes.forEach((node, i) => {
    if (list.some((sel) => matchesFrom(node, sel, sel.compounds.length - 1))) out.push(i);
  });
  return out;
}
