// El diseño es una base común (styles.css: la estructura y los componentes, solo con tokens) más una capa por tema
// (themes/<id>.css) con su paleta, sus letras y sus detalles, todo bajo :root[data-skin='<id>']. Cada capa es oscura
// primero: su modo oscuro vive en :root[data-skin='<id>'] y el claro se declara dos veces, según el sistema (@media
// prefers-color-scheme: light) y forzado con data-theme="light", que pone desde afuera el visor de artefactos donde también
// se publica la app (o el jugador, si elige el modo). CSS no deja juntar una consulta de medios y un selector en una sola
// regla, así que los dos bloques se copian a mano: esta prueba avisa si se separan, en cada capa.

import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { THEMES } from '../core/cosmetics';

const THEMES_DIR = fileURLToPath(new URL('../themes/', import.meta.url));
const layers = readdirSync(THEMES_DIR).filter((f) => f.endsWith('.css'));

const read = (file: string) => readFileSync(`${THEMES_DIR}${file}`, 'utf8');
const base = readFileSync(fileURLToPath(new URL('../styles.css', import.meta.url)), 'utf8');
const uncommented = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, '');

/** Las variables (--nombre: valor) de la primera regla cuyo selector es `selector`, en el orden del archivo. */
function tokensOf(source: string, selector: string): Map<string, string> {
  const clean = uncommented(source);
  const at = clean.indexOf(`${selector} {`);
  if (at < 0) throw new Error(`No está la regla ${selector}`);
  const body = clean.slice(at + selector.length + 2, clean.indexOf('}', at));
  const tokens = new Map<string, string>();
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) tokens.set(m[1], m[2].trim().replace(/\s+/g, ' '));
  return tokens;
}

it('cada tema del catálogo tiene su capa en themes/', () => {
  for (const { id } of THEMES) expect(layers).toContain(`${id}.css`);
});

it('la base no declara el modo claro: eso es de cada capa', () => {
  const clean = uncommented(base);
  expect(clean).not.toContain('prefers-color-scheme');
  expect(clean).not.toContain('data-theme');
});

describe.each(layers)('themes/%s: los dos bloques del modo claro', (file) => {
  const css = read(file);
  const dark = `:root[data-skin='${file.replace(/\.css$/, '')}']`;
  const systemLight = `${dark}:not([data-theme='dark'])`;
  const forcedLight = `${dark}[data-theme='light']`;

  it('declaran las mismas variables con los mismos valores', () => {
    const system = tokensOf(css, systemLight);
    const forced = tokensOf(css, forcedLight);
    expect(system.size).toBeGreaterThan(20);
    expect(Object.fromEntries(forced)).toEqual(Object.fromEntries(system));
  });

  it('solo redefinen variables que el bloque oscuro del tema declara', () => {
    const own = tokensOf(css, dark);
    const missing = [...tokensOf(css, systemLight).keys()].filter((k) => !own.has(k));
    expect(missing).toEqual([]);
  });

  it('el del sistema está dentro de la consulta del modo claro', () => {
    const clean = uncommented(css);
    const media = clean.indexOf('@media (prefers-color-scheme: light) {');
    expect(media).toBeGreaterThanOrEqual(0);
    const next = clean.slice(media).replace(/\s+/g, ' ');
    expect(next.startsWith(`@media (prefers-color-scheme: light) { ${systemLight} {`)).toBe(true);
  });
});

// Las variables que leen la base, el CSS de los puzzles y las pantallas (var(--x) en un estilo en línea) y que ninguno
// declara: las declara cada tema. Si a una capa le falta una, lo que la usa se ve sin color (o con el del navegador).
const SRC = fileURLToPath(new URL('../', import.meta.url));
const sources = (re: RegExp) =>
  (readdirSync(SRC, { recursive: true }) as string[]).filter(
    (f) => re.test(f) && !f.startsWith('themes/') && !/\.test\./.test(f),
  );
const read_ = (f: string) => readFileSync(`${SRC}${f}`, 'utf8');

function themeTokens(): string[] {
  const css = sources(/\.css$/).map((f) => uncommented(read_(f)));
  const code = sources(/\.tsx?$/).map(read_);
  const used = new Set([...css, ...code].flatMap((t) => [...t.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1])));
  // Lo que se declara fuera de los temas: en el CSS (una variable de un componente) o desde el código (un estilo en
  // línea, un setProperty).
  const local = new Set([
    ...css.flatMap((t) => [...t.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1])),
    ...code.flatMap((t) => [...t.matchAll(/['"](--[\w-]+)['"]\s*[:,)]/g)].map((m) => m[1])),
  ]);
  return [...used].filter((v) => !local.has(v)).sort();
}

describe.each(layers)('themes/%s: los tokens', (file) => {
  it('declara (en su bloque oscuro) todos los que usan la base, los puzzles y las pantallas', () => {
    const own = tokensOf(read(file), `:root[data-skin='${file.replace(/\.css$/, '')}']`);
    const needed = themeTokens();
    expect(needed).toEqual(expect.arrayContaining(['--accent', '--glow', '--panel', '--vim-wall']));
    expect(needed.filter((v) => !own.has(v))).toEqual([]);
  });
});

it('la comparación nota una variable que falta o un valor distinto', () => {
  const a = tokensOf(':root:x { --a: #fff; --b: 1px; }', ':root:x');
  const b = tokensOf(':root:y { --a: #ffffff; }', ':root:y');
  expect(Object.fromEntries(b)).not.toEqual(Object.fromEntries(a));
});

// Las capas que se bajan a demanda (Holograma, Misión espacial y Cristal) ganan con el prefijo :root[data-skin='<id>'],
// que suma especificidad: una regla general de la capa sobre una pieza (.progress-fill) también le gana a los estados de
// la base sobre esa pieza (.quest.done .progress-fill), si no son más específicos. Por eso la capa repite el estado
// cuando pisa una propiedad que el estado cambia (o una variable que el estado usaría). En Papel solo cuentan las reglas
// con el prefijo entero (las que corrigen el CSS de los puzzles): las de :where(…) no suman especificidad.
type Rule = { selector: string; decls: Map<string, string>; media: string; body: string };

/** Separa por comas de primer nivel (no las de adentro de :not(…) o :is(…)). */
function splitTop(source: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current = '';
  for (const c of source) {
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ',' && depth === 0) {
      out.push(current);
      current = '';
    } else current += c;
  }
  return [...out, current].map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

/** Las reglas de una hoja, una por selector, con la consulta @media (o @supports, @container) que las envuelve. */
function rulesOf(css: string, media = ''): Rule[] {
  const rules: Rule[] = [];
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf('{', i);
    if (open < 0) break;
    const head = css.slice(i, open).trim();
    let depth = 1;
    let j = open + 1;
    for (; depth > 0; j++) depth += css[j] === '{' ? 1 : css[j] === '}' ? -1 : 0;
    const body = css.slice(open + 1, j - 1);
    if (/^@(media|supports|container)/.test(head)) rules.push(...rulesOf(body, `${media} ${head}`.trim()));
    else if (!head.startsWith('@')) {
      const decls = new Map([...body.matchAll(/([\w-]+)\s*:\s*([^;]+)/g)].map((m) => [m[1], m[2].trim()] as const));
      for (const selector of splitTop(head)) rules.push({ selector, decls, media, body });
    }
    i = j;
  }
  return rules;
}

const compare = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** La especificidad de un selector: [ids, clases y seudoclases, etiquetas y seudoelementos]. */
function specificity(selector: string): number[] {
  const s = [0, 0, 0];
  let i = 0;
  const word = () => {
    while (/[\w-]/.test(selector[i] ?? '')) i++;
  };
  while (i < selector.length) {
    const c = selector[i];
    if (c === '.' || c === '#') {
      s[c === '#' ? 0 : 1]++;
      i++;
      word();
    } else if (c === '[') {
      s[1]++;
      i = selector.indexOf(']', i) + 1;
    } else if (selector.startsWith('::', i)) {
      s[2]++;
      i += 2;
      word();
    } else if (c === ':') {
      const start = ++i;
      word();
      const name = selector.slice(start, i);
      if (selector[i] !== '(') {
        s[1]++;
        continue;
      }
      let depth = 1;
      let j = i + 1;
      for (; depth > 0; j++) depth += selector[j] === '(' ? 1 : selector[j] === ')' ? -1 : 0;
      const inner = selector.slice(i + 1, j - 1);
      i = j;
      if (name === 'where') continue;
      if (!['not', 'is', 'has'].includes(name)) {
        s[1]++;
        continue;
      }
      // :not, :is y :has valen lo que el más específico de sus argumentos.
      const best = splitTop(inner).map(specificity).sort(compare).pop() ?? [0, 0, 0];
      best.forEach((v, k) => (s[k] += v));
    } else if (/[a-z*]/i.test(c)) {
      s[2] += c === '*' ? 0 : 1;
      i++;
      word();
    } else i++;
  }
  return s;
}

/** El último compuesto de un selector: la pieza a la que se le aplica. */
function lastCompound(selector: string): string {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < selector.length; i++) {
    if (selector[i] === '(') depth++;
    if (selector[i] === ')') depth--;
    if (depth === 0 && /[ >+~]/.test(selector[i])) start = i + 1;
  }
  return selector.slice(start);
}

const classesOf = (compound: string): string[] => compound.replace(/:(not|has|is|where)\((?:[^()]|\([^()]*\))*\)/g, '').match(/\.[\w-]+/g) ?? [];
const pseudoElementOf = (compound: string) => compound.match(/::[\w-]+/)?.[0] ?? '';
/** Propiedades que se pisan entre sí: el fondo con sus partes, el borde con su color. */
const propertyGroup = (p: string) =>
  p.startsWith('background') ? 'background' : /^border(-(top|right|bottom|left))?(-color)?$/.test(p) ? 'border-color' : p;

/** Los estados de la base que una regla general (de una sola clase) de la capa tapa sin repetirlos. */
function hiddenStates(file: string): string[] {
  const prefix = `:root[data-skin='${file.replace(/\.css$/, '')}'] `;
  const layer = rulesOf(uncommented(read(file))).filter((r) => r.selector.startsWith(prefix));
  const baseRules = rulesOf(uncommented(base)).filter((r) => !r.selector.startsWith(':root'));
  const found = new Set<string>();
  for (const general of layer) {
    const piece = general.selector.slice(prefix.length);
    if (!/^\.[\w-]+(::[\w-]+)?$/.test(piece)) continue;
    const [pieceClass] = classesOf(piece);
    for (const state of baseRules) {
      const last = lastCompound(state.selector);
      if (pseudoElementOf(last) !== pseudoElementOf(piece) || !classesOf(last).includes(pieceClass)) continue;
      // La misma pieza sin estado no cuenta; en otra consulta (el celular), sí.
      if (state.selector === piece && (!state.media || state.media === general.media)) continue;
      if (compare(specificity(state.selector), specificity(general.selector)) > 0) continue;
      for (const [prop, value] of general.decls) {
        if (![...state.decls.keys()].some((p) => propertyGroup(p) === propertyGroup(prop))) continue;
        const reads = [...value.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]);
        const repeated = layer.some(
          (r) =>
            r.selector === prefix + state.selector &&
            r.media === state.media &&
            [...r.decls.keys()].some((p) => propertyGroup(p) === propertyGroup(prop) || reads.includes(p)),
        );
        if (!repeated) found.add(`${piece}${general.media ? ` [${general.media}]` : ''} tapa ${state.selector}${state.media ? ` [${state.media}]` : ''} (${prop})`);
      }
    }
  }
  return [...found].sort();
}

// Los que ya se sabe que faltan, anotados en la revisión de la Tarea 10 para arreglarlos aparte. Si uno se arregla,
// esta prueba pide sacarlo de aquí.
const KNOWN_HIDDEN: Record<string, string[]> = {
  'cristal.css': [
    '.btn tapa .btn.danger (--btn-line)',
    '.btn tapa .btn.success (--btn-line)',
    '.streak-badge tapa .streak-badge.lit (border-color)',
    '.track-card tapa .track-card:active (border-color)',
    '.track-card tapa .track-card:active (border-top-color)',
    '.world-head [@media (prefers-reduced-transparency: reduce)] tapa .world.is-current .world-head (background)',
    '.world-head [@media (prefers-reduced-transparency: reduce)] tapa .world.is-locked .world-head (background)',
  ],
};

describe.each(layers)('themes/%s: los estados de la base', (file) => {
  it('una regla general de la capa no tapa un estado de la base: si pisa lo que el estado cambia, lo repite', () => {
    expect(hiddenStates(file)).toEqual(KNOWN_HIDDEN[file] ?? []);
  });
});

// Cada capa escribe todas sus reglas bajo su prefijo, también dentro de @media y @supports y en cada parte de un
// selector con comas: Papel con :where(:root[data-skin='papel']) (sus bloques de tokens y las correcciones del CSS de
// los puzzles llevan el prefijo entero, :root[data-skin='papel']); las demás, con :root[data-skin='<id>']. Una regla
// fuera del prefijo se aplicaría con cualquier tema puesto. Y una capa mal escrita pierde reglas en silencio: un
// comentario sin cerrar, uno con otro «/*» adentro (el que cierra es el primer «*/» y lo que sigue queda suelto) o
// texto que cae en un selector o entre las declaraciones hacen que el navegador descarte esa regla. Así se perdió en
// 589a35d el panel del resultado de Holograma y de Misión espacial; las pruebas de arriba no lo vieron porque leen las
// capas sin comentarios y solo miran las reglas con el prefijo.
const prefixesOf = (file: string): string[] => {
  const id = file.replace(/\.css$/, '');
  return id === 'papel' ? [":where(:root[data-skin='papel'])", ":root[data-skin='papel']"] : [`:root[data-skin='${id}']`];
};

/** Separa las declaraciones de una regla por los «;» de primer nivel (no los de adentro de url(…) o de un texto). */
function declarationsOf(body: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote = '';
  let current = '';
  for (const c of body) {
    if (quote) {
      if (c === quote) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '(') depth++;
    else if (c === ')') depth--;
    if (c === ';' && depth === 0 && !quote) {
      out.push(current);
      current = '';
    } else current += c;
  }
  return [...out, current].map((d) => d.trim()).filter(Boolean);
}

/** Lo que una capa tiene mal escrito, con dónde: la lista vacía si no hay nada. */
function layerProblems(file: string, css: string): string[] {
  const problems: string[] = [];
  const lineOf = (i: number) => css.slice(0, i).split('\n').length;
  for (let i = css.indexOf('/*'); i >= 0; ) {
    const end = css.indexOf('*/', i + 2);
    if (end < 0) {
      problems.push(`línea ${lineOf(i)}: un comentario sin cerrar`);
      break;
    }
    if (css.slice(i + 2, end).includes('/*')) problems.push(`línea ${lineOf(i)}: un comentario con otro «/*» adentro`);
    i = css.indexOf('/*', end + 2);
  }
  const clean = uncommented(css);
  const stray = clean.indexOf('*/');
  if (stray >= 0) problems.push(`un «*/» fuera de un comentario, en «${clean.slice(Math.max(0, stray - 40), stray + 2).replace(/\s+/g, ' ').trim()}»`);
  let depth = 0;
  for (const c of clean) {
    depth += c === '{' ? 1 : c === '}' ? -1 : 0;
    if (depth < 0) break;
  }
  if (depth !== 0) problems.push(`las llaves no cierran (${depth > 0 ? 'faltan' : 'sobran'})`);
  if (depth !== 0) return problems;
  const prefixes = prefixesOf(file);
  for (const rule of rulesOf(clean)) {
    const where = `${rule.media ? `${rule.media} ` : ''}«${rule.selector.replace(/\s+/g, ' ').slice(0, 80)}»`;
    if (!prefixes.some((p) => rule.selector.startsWith(`${p} `) || rule.selector === p || rule.selector.startsWith(`${p}:`) || rule.selector.startsWith(`${p}[`))) {
      problems.push(`${where} no va bajo ${prefixes[0]}`);
    }
    for (const d of declarationsOf(rule.body)) {
      if (!/^(--[\w-]+|-?[a-z][\w-]*)\s*:[\s\S]*\S/.test(d)) problems.push(`${where}: «${d.replace(/\s+/g, ' ').slice(0, 60)}» no es una declaración`);
    }
  }
  return problems;
}

describe.each(layers)('themes/%s: lo escrito', (file) => {
  it('cada regla va bajo el prefijo del tema y nada queda suelto: comentarios cerrados, selectores y declaraciones', () => {
    expect(layerProblems(file, read(file))).toEqual([]);
  });
});

it('la revisión de lo escrito nota lo que el navegador descartaría', () => {
  const ok = ":root[data-skin='x'] .a, :root[data-skin='x'] .b:hover { color: red; background: url('a;b') }";
  expect(layerProblems('x.css', ok)).toEqual([]);
  expect(layerProblems('x.css', `@media (min-width: 1px) { ${ok} }`)).toEqual([]);
  // Lo de 589a35d: un encabezado de varias líneas que quedó abierto y se cerró con el comentario de la sección de abajo.
  const roto = "/* ── Resultado ──\n/* ── Trampas ── */\n:root[data-skin='x'] .t { a: b; }\n   Con aire de fiesta. */\n:root[data-skin='x'] .r { c: d; }";
  expect(layerProblems('x.css', roto)).toEqual([
    'línea 1: un comentario con otro «/*» adentro',
    "un «*/» fuera de un comentario, en «x'] .t { a: b; } Con aire de fiesta. */»",
    "«Con aire de fiesta. */ :root[data-skin='x'] .r» no va bajo :root[data-skin='x']",
  ]);
  expect(layerProblems('x.css', "/* sin cerrar\n:root[data-skin='x'] .a { b: c; }")).toContain('línea 1: un comentario sin cerrar');
  expect(layerProblems('x.css', ":root[data-skin='x'] .a { b: c; } }")).toEqual(['las llaves no cierran (sobran)']);
  expect(layerProblems('x.css', '.a { b: c; }')).toEqual(["«.a» no va bajo :root[data-skin='x']"]);
  expect(layerProblems('x.css', ":root[data-skin='x'] .a, .b { c: d; }")).toEqual(["«.b» no va bajo :root[data-skin='x']"]);
  expect(layerProblems('x.css', ":root[data-skin='x'] .a { b: c; texto suelto; d: e }")).toEqual([
    "«:root[data-skin='x'] .a»: «texto suelto» no es una declaración",
  ]);
  expect(layerProblems('papel.css', ":where(:root[data-skin='papel']) .a { b: c } :root[data-skin='papel'] .fg { d: e }")).toEqual([]);
  expect(layerProblems('papel.css', ":root[data-skin='mision'] .a { b: c }")).toEqual([
    "«:root[data-skin='mision'] .a» no va bajo :where(:root[data-skin='papel'])",
  ]);
});

it('la búsqueda de estados tapados nota un empate de especificidad y lo da por resuelto cuando la capa lo repite', () => {
  expect(specificity(":root[data-skin='x'] .progress-fill")).toEqual(specificity('.quest.done .progress-fill'));
  expect(specificity('.btn:not(.primary, .success)')).toEqual([0, 2, 0]);
  expect(specificity(':where(.a) .b::after')).toEqual([0, 1, 1]);
  expect(lastCompound('.quest.done > .progress-fill:hover')).toBe('.progress-fill:hover');
  expect(classesOf('.btn:not(.primary).big')).toEqual(['.btn', '.big']);
});
