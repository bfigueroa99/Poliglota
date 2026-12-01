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
