// El tema oscuro se declara dos veces en styles.css: según el sistema (@media prefers-color-scheme) y forzado con
// data-theme="dark", que pone desde afuera el visor de artefactos donde también se publica la app. CSS no deja
// juntar una consulta de medios y un selector en una sola regla, así que los dos bloques se copian a mano: esta
// prueba avisa si se separan.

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

const SYSTEM_DARK = ":root:not([data-theme='light'])";
const FORCED_DARK = ":root[data-theme='dark']";

describe('styles.css: los dos bloques del tema oscuro', () => {
  it('declaran las mismas variables con los mismos valores', () => {
    const system = tokensOf(css, SYSTEM_DARK);
    const forced = tokensOf(css, FORCED_DARK);
    expect(system.size).toBeGreaterThan(20);
    expect(Object.fromEntries(forced)).toEqual(Object.fromEntries(system));
  });

  it('solo redefinen variables que el tema claro ya declara', () => {
    const light = tokensOf(css, ':root');
    const missing = [...tokensOf(css, SYSTEM_DARK).keys()].filter((k) => !light.has(k));
    expect(missing).toEqual([]);
  });

  it('la comparación nota una variable que falta o un valor distinto', () => {
    const a = tokensOf(':root:x { --a: #fff; --b: 1px; }', ':root:x');
    const b = tokensOf(':root:y { --a: #ffffff; }', ':root:y');
    expect(Object.fromEntries(b)).not.toEqual(Object.fromEntries(a));
  });
});
