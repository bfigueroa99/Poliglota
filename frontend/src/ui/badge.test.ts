// La insignia de una pista es una pantallita oscura con el logo en el color de la pista: cada color del contenido
// tiene que llegar a 3:1 contra esa pantalla (un gráfico que identifica la pista, WCAG 1.4.11), en los dos temas,
// porque la pantalla no cambia con el tema.

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const seeds = fileURLToPath(new URL('../../../backend/content/seeds/', import.meta.url));
const css = readFileSync(fileURLToPath(new URL('../styles.css', import.meta.url)), 'utf8');

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (c: number[]) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => (Math.max(lum(rgb(a)), lum(rgb(b))) + 0.05) / (Math.min(lum(rgb(a)), lum(rgb(b))) + 0.05);

/** El valor de una variable de :root (la primera vez que aparece en styles.css). */
function token(name: string): string {
  const m = new RegExp(`${name}:\\s*(#[0-9a-f]{6})\\s*;`, 'i').exec(css);
  if (!m) throw new Error(`No está ${name} en styles.css`);
  return m[1];
}

describe('las insignias de pista', () => {
  it('la pantalla de la insignia no cambia con el tema: solo se declara una vez', () => {
    expect(css.match(/--screen:\s/g)).toHaveLength(1);
  });

  it('cada logo del contenido llega a 3:1 contra la pantalla', () => {
    const screen = token('--screen');
    const colors = readdirSync(seeds)
      .filter((f) => f.endsWith('.json') && f !== 'order.json')
      .map((f) => (JSON.parse(readFileSync(seeds + f, 'utf8')) as { color: string }).color);
    expect(colors.length).toBeGreaterThan(5);
    for (const color of colors) expect(ratio(color, screen), color).toBeGreaterThanOrEqual(3);
  });

  it('el cian y el magenta de las insignias de Práctica y Puzzles también', () => {
    const screen = token('--screen');
    expect(ratio(token('--neon-cyan'), screen)).toBeGreaterThanOrEqual(3);
    expect(ratio(token('--neon-magenta'), screen)).toBeGreaterThanOrEqual(3);
  });
});
