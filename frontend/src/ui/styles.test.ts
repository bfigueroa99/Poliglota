// El diseño es oscuro primero: el tema oscuro vive en :root y el claro («laboratorio») se declara dos veces en
// styles.css: según el sistema (@media prefers-color-scheme: light) y forzado con data-theme="light", que pone desde
// afuera el visor de artefactos donde también se publica la app. CSS no deja juntar una consulta de medios y un
// selector en una sola regla, así que los dos bloques se copian a mano: esta prueba avisa si se separan.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const css = readFileSync(fileURLToPath(new URL('../styles.css', import.meta.url)), 'utf8');

/** Las variables (--nombre: valor) de la primera regla cuyo selector es `selector`, en el orden del archivo. */
function tokensOf(source: string, selector: string): Map<string, string> {
  const clean = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const at = clean.indexOf(`${selector} {`);
  if (at < 0) throw new Error(`No está la regla ${selector}`);
  const body = clean.slice(at + selector.length + 2, clean.indexOf('}', at));
  const tokens = new Map<string, string>();
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) tokens.set(m[1], m[2].trim().replace(/\s+/g, ' '));
  return tokens;
}

const SYSTEM_LIGHT = ":root:not([data-theme='dark'])";
const FORCED_LIGHT = ":root[data-theme='light']";

describe('styles.css: los dos bloques del tema claro', () => {
  it('declaran las mismas variables con los mismos valores', () => {
    const system = tokensOf(css, SYSTEM_LIGHT);
    const forced = tokensOf(css, FORCED_LIGHT);
    expect(system.size).toBeGreaterThan(20);
    expect(Object.fromEntries(forced)).toEqual(Object.fromEntries(system));
  });

  it('solo redefinen variables que el tema oscuro de :root ya declara', () => {
    const dark = tokensOf(css, ':root');
    const missing = [...tokensOf(css, SYSTEM_LIGHT).keys()].filter((k) => !dark.has(k));
    expect(missing).toEqual([]);
  });

  it('el del sistema está dentro de la consulta del tema claro', () => {
    const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const media = clean.indexOf('@media (prefers-color-scheme: light) {');
    expect(media).toBeGreaterThanOrEqual(0);
    const next = clean.slice(media).replace(/\s+/g, ' ');
    expect(next.startsWith(`@media (prefers-color-scheme: light) { ${SYSTEM_LIGHT} {`)).toBe(true);
  });

  it('la comparación nota una variable que falta o un valor distinto', () => {
    const a = tokensOf(':root:x { --a: #fff; --b: 1px; }', ':root:x');
    const b = tokensOf(':root:y { --a: #ffffff; }', ':root:y');
    expect(Object.fromEntries(b)).not.toEqual(Object.fromEntries(a));
  });
});
