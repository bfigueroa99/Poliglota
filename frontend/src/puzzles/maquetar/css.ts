// Las declaraciones que escribe el jugador en Maquetar, leídas sin el navegador: solo las propiedades que entiende el
// tablero y, de cada una, los valores que su modelo calcula igual que CSS (./layout.ts). Lo demás no se ignora en
// silencio, como haría el navegador: se rechaza con un mensaje que dice qué falta o qué vale (el issue #496 lo pide).

/** Las propiedades que entiende el tablero. Cada puzzle acepta algunas (`props` en ./puzzles.ts). */
export type PropId =
  | 'flex-direction'
  | 'flex-wrap'
  | 'justify-content'
  | 'align-items'
  | 'align-content'
  | 'gap'
  | 'order'
  | 'grid-template-columns'
  | 'grid-template-rows'
  | 'grid-column'
  | 'grid-row';

export type FlexDirection = 'row' | 'row-reverse' | 'column' | 'column-reverse';
export type FlexWrap = 'nowrap' | 'wrap' | 'wrap-reverse';
export type Justify = 'flex-start' | 'flex-end' | 'center' | 'space-between' | 'space-around' | 'space-evenly';
export type AlignItems = 'flex-start' | 'flex-end' | 'center' | 'stretch';
export type AlignContent = Justify | 'stretch';
/** Una pista de la grilla: píxeles fijos o una parte del espacio libre. */
export type Track = { px: number } | { fr: number };
/**
 * Dónde va una caja en un eje de la grilla, como se escribió: `3` es `{ start: 3 }`, `2 / 5` es `{ start: 2, end: 5 }`,
 * `span 2` es `{ span: 2 }`, `2 / span 3` es `{ start: 2, span: 3 }` y `span 2 / 4` es `{ end: 4, span: 2 }`. Las
 * líneas negativas cuentan desde el final de la grilla explícita.
 */
export interface Placement {
  start?: number;
  end?: number;
  span?: number;
}

/** El valor leído de cada propiedad. */
export interface Values {
  'flex-direction': FlexDirection;
  'flex-wrap': FlexWrap;
  'justify-content': Justify;
  'align-items': AlignItems;
  'align-content': AlignContent;
  /** Entre filas y entre columnas, en px (`gap: 10px` es `[10, 10]`; `gap: 10px 20px`, `[10, 20]`). */
  gap: [number, number];
  order: number;
  'grid-template-columns': Track[];
  'grid-template-rows': Track[];
  'grid-column': Placement;
  'grid-row': Placement;
}

/** Dónde va cada propiedad: en la bodega (el contenedor) o en una caja. */
export const WHERE: Readonly<Record<PropId, 'bodega' | 'caja'>> = {
  'flex-direction': 'bodega',
  'flex-wrap': 'bodega',
  'justify-content': 'bodega',
  'align-items': 'bodega',
  'align-content': 'bodega',
  gap: 'bodega',
  order: 'caja',
  'grid-template-columns': 'bodega',
  'grid-template-rows': 'bodega',
  'grid-column': 'caja',
  'grid-row': 'caja',
};

const KEYWORDS: Partial<Record<PropId, readonly string[]>> = {
  'flex-direction': ['row', 'row-reverse', 'column', 'column-reverse'],
  'flex-wrap': ['nowrap', 'wrap', 'wrap-reverse'],
  'justify-content': ['flex-start', 'flex-end', 'center', 'space-between', 'space-around', 'space-evenly'],
  'align-items': ['flex-start', 'flex-end', 'center', 'stretch'],
  'align-content': ['flex-start', 'flex-end', 'center', 'space-between', 'space-around', 'space-evenly', 'stretch'],
};

/** Lo que acepta cada propiedad, en una línea: se muestra en el puzzle y en los mensajes. */
export const ACCEPTS: Readonly<Record<PropId, string>> = {
  'flex-direction': KEYWORDS['flex-direction']!.join(', '),
  'flex-wrap': KEYWORDS['flex-wrap']!.join(', '),
  'justify-content': KEYWORDS['justify-content']!.join(', '),
  'align-items': KEYWORDS['align-items']!.join(', '),
  'align-content': KEYWORDS['align-content']!.join(', '),
  gap: 'una o dos medidas en px (entre filas y entre columnas), como 20px o 20px 40px',
  order: 'un número entero, como 1 o -1 (0 es el de todas)',
  'grid-template-columns': 'pistas en px o fr, como 40px 1fr o repeat(3, 1fr)',
  'grid-template-rows': 'pistas en px o fr, como 40px 1fr o repeat(3, 1fr)',
  'grid-column': 'líneas y tramos, como 2, 2 / 4, 1 / -1, span 2 o 2 / span 3',
  'grid-row': 'líneas y tramos, como 2, 2 / 4, 1 / -1, span 2 o 2 / span 3',
};

/** Los topes: más no hace falta en un tablero de 200 px, y así el modelo no crece sin fin. */
export const MAX_PX = 400;
export const MAX_FR = 12;
export const MAX_TRACKS = 12;
export const MAX_LINE = 12;
export const MAX_ORDER = 99;

type Parsed<T> = { ok: true; value: T } | { ok: false; why: string };
const bad = (why: string): { ok: false; why: string } => ({ ok: false, why });

function px(token: string): number | null {
  if (token === '0') return 0;
  const m = /^(\d+)px$/.exec(token);
  if (!m) return null;
  const n = Number(m[1]);
  return n <= MAX_PX ? n : null;
}

function tracks(value: string): Parsed<Track[]> {
  // repeat(n, …) se expande antes: adentro no puede haber otro repeat.
  const expanded: string[] = [];
  const re = /repeat\(\s*(\d+)\s*,\s*([^()]*)\)|(\S+)/g;
  for (const m of value.matchAll(re)) {
    if (m[3] !== undefined) {
      if (m[3].includes('(') || m[3].includes(')') || m[3].includes(',')) return bad('solo entiende pistas en px o fr, y repeat(n, pistas)');
      expanded.push(m[3]);
      continue;
    }
    const n = Number(m[1]);
    const inner = m[2].trim().split(/\s+/).filter(Boolean);
    if (n < 1 || n > MAX_TRACKS || inner.length === 0) return bad(`repeat pide cuántas veces (de 1 a ${MAX_TRACKS}) y qué pistas`);
    for (let k = 0; k < n; k++) expanded.push(...inner);
  }
  if (expanded.length === 0) return bad('le faltan las pistas');
  if (expanded.length > MAX_TRACKS) return bad(`son más de ${MAX_TRACKS} pistas`);
  const out: Track[] = [];
  for (const t of expanded) {
    const p = px(t);
    if (p !== null) {
      out.push({ px: p });
      continue;
    }
    const fr = /^(\d+)fr$/.exec(t);
    if (fr && Number(fr[1]) >= 1 && Number(fr[1]) <= MAX_FR) {
      out.push({ fr: Number(fr[1]) });
      continue;
    }
    return bad(`no entiende «${t}»: cada pista es una medida en px (hasta ${MAX_PX}) o en fr (de 1fr a ${MAX_FR}fr)`);
  }
  return { ok: true, value: out };
}

function line(token: string): number | null {
  if (!/^-?\d+$/.test(token)) return null;
  const n = Number(token);
  return n !== 0 && Math.abs(n) <= MAX_LINE ? n : null;
}

function span(token: string): number | null {
  const m = /^span\s+(\d+)$/.exec(token);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 && n <= MAX_LINE ? n : null;
}

function placement(value: string): Parsed<Placement> {
  const parts = value.split('/').map((s) => s.trim());
  const why = `no entiende «${value}»: se escribe como 2, 2 / 4, 1 / -1, span 2, 2 / span 3 o span 2 / 4 (las líneas no son 0 y van de -${MAX_LINE} a ${MAX_LINE})`;
  if (parts.length === 1) {
    const s = span(parts[0]);
    if (s !== null) return { ok: true, value: { span: s } };
    const a = line(parts[0]);
    return a === null ? bad(why) : { ok: true, value: { start: a } };
  }
  if (parts.length !== 2) return bad(why);
  const [a, b] = parts;
  const la = line(a);
  const lb = line(b);
  if (la !== null && lb !== null) return { ok: true, value: { start: la, end: lb } };
  const sb = span(b);
  if (la !== null && sb !== null) return { ok: true, value: { start: la, span: sb } };
  const sa = span(a);
  if (sa !== null && lb !== null) return { ok: true, value: { end: lb, span: sa } };
  return bad(why);
}

function parseValue<P extends PropId>(prop: P, value: string): Parsed<Values[P]> {
  const words = KEYWORDS[prop];
  if (words) return (words.includes(value) ? { ok: true, value } : bad(`acepta ${ACCEPTS[prop]}`)) as Parsed<Values[P]>;
  switch (prop) {
    case 'gap': {
      const tokens = value.split(/\s+/);
      const sizes = tokens.map(px);
      if (tokens.length > 2 || sizes.some((s) => s === null)) return bad(`acepta una o dos medidas en px, de 0 a ${MAX_PX}, como 20px o 20px 40px`) as Parsed<Values[P]>;
      const [row, col = row] = sizes as number[];
      return { ok: true, value: [row, col] } as Parsed<Values[P]>;
    }
    case 'order': {
      if (!/^-?\d+$/.test(value) || Math.abs(Number(value)) > MAX_ORDER) return bad(`acepta un número entero, de -${MAX_ORDER} a ${MAX_ORDER}`) as Parsed<Values[P]>;
      return { ok: true, value: Number(value) } as Parsed<Values[P]>;
    }
    case 'grid-template-columns':
    case 'grid-template-rows':
      return tracks(value) as Parsed<Values[P]>;
    case 'grid-column':
    case 'grid-row':
      return placement(value) as Parsed<Values[P]>;
  }
  return bad('no se entiende');
}

/** Una declaración leída: la propiedad, su valor y el texto como se escribió (para nombrarla en un mensaje). */
export type Decl = { [P in PropId]: { prop: P; value: Values[P]; text: string } }[PropId];

/** Lo que salió de leer una caja de texto: las declaraciones buenas y, si hubo, el primer problema. */
export interface Sheet {
  decls: Decl[];
  error: string | null;
}

const isProp = (p: string): p is PropId => p in WHERE;

/** El texto de la declaración, en una línea, para citarla. */
const quote = (s: string) => s.replace(/\s+/g, ' ').trim();

/**
 * Lee las declaraciones de una caja de texto (`propiedad: valor;`, una tras otra), para la bodega o para una caja. Solo
 * acepta las propiedades de `allowed` que van en `where`. Mayúsculas y espacios de más no importan, como en CSS; los
 * comentarios `/* … *\/` se saltan. Se queda con todas las buenas y con el primer problema, que dice qué corregir.
 */
export function parseSheet(text: string, where: 'bodega' | 'caja', allowed: readonly PropId[]): Sheet {
  const decls: Decl[] = [];
  const body = text.replace(/\/\*[\s\S]*?(\*\/|$)/g, ' ');
  if (/[{}]/.test(body)) {
    return { decls, error: 'Aquí van solo las declaraciones, sin el selector ni las llaves: el tablero ya los pone.' };
  }
  let error: string | null = null;
  const fail = (why: string) => {
    error ??= why;
  };
  for (const raw of body.split(';')) {
    const chunk = raw.trim();
    if (chunk === '') continue;
    const colon = chunk.indexOf(':');
    if (colon < 0) {
      fail(`Falta el «:» en «${quote(chunk)}»: cada declaración es «propiedad: valor;».`);
      continue;
    }
    const prop = chunk.slice(0, colon).trim().toLowerCase();
    const value = quote(chunk.slice(colon + 1)).toLowerCase();
    if (value.includes(':')) {
      // «a: b» y en la línea siguiente «c: d», sin «;» entre las dos.
      const first = quote(chunk.slice(0, chunk.indexOf('\n') > colon ? chunk.indexOf('\n') : chunk.length));
      fail(`Falta un «;» después de «${first}»: cada declaración termina en punto y coma.`);
      continue;
    }
    if (prop === '') {
      fail(`Falta la propiedad antes del «:» en «${quote(chunk)}».`);
      continue;
    }
    if (value === '') {
      fail(`A «${prop}» le falta su valor.`);
      continue;
    }
    if (value.includes('!important')) {
      fail(`Aquí no hace falta «!important»: en «${prop}», escribe solo el valor.`);
      continue;
    }
    const here = allowed.filter((p) => WHERE[p] === where);
    const list = here.length > 0 ? `aquí valen ${here.join(', ')}` : 'aquí no va ninguna';
    if (!isProp(prop) || !allowed.includes(prop)) {
      if (prop === 'display') fail(`«display» ya viene puesto: no hace falta escribirlo.`);
      else fail(`Este tablero no entiende «${prop}» en este puzzle: ${list}.`);
      continue;
    }
    if (WHERE[prop] !== where) {
      fail(where === 'bodega' ? `«${prop}» va en una caja, no en la bodega.` : `«${prop}» va en la bodega, no en una caja.`);
      continue;
    }
    const v = parseValue(prop, value);
    if (!v.ok) {
      fail(`«${prop}: ${value}»: ${v.why}.`);
      continue;
    }
    decls.push({ prop, value: v.value, text: `${prop}: ${value}` } as Decl);
  }
  return { decls, error };
}

/** El valor que queda de cada propiedad: como en CSS, si se repite gana la última. */
export function valuesOf(decls: readonly Decl[]): Partial<Values> {
  const out: Partial<Values> = {};
  for (const d of decls) (out as Record<string, unknown>)[d.prop] = d.value;
  return out;
}
