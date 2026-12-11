// La insignia de una pista lleva el logo de su lenguaje, y cada tema la dibuja a su manera. La regla de contraste
// depende de cómo:
// - «pantalla»: una pantallita oscura (--screen, igual en los dos modos) con el logo en el color de la pista. Cada
//   color del contenido tiene que llegar a 3:1 contra esa pantalla (un gráfico que identifica la pista, WCAG 1.4.11).
// - «relleno»: el color de la pista de fondo y el logo en su tinta: casi negra (el 22 % del color de la pista) o,
//   donde esa no llega a 4.5:1, la que elige badgeInk (ui/common.tsx).
// Cada capa nueva (themes/<id>.css) dice en BADGES cuál usa.

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { badgeInk } from './common';

const seeds = fileURLToPath(new URL('../../../backend/content/seeds/', import.meta.url));
const themesDir = fileURLToPath(new URL('../themes/', import.meta.url));
const layers = readdirSync(themesDir).filter((f) => f.endsWith('.css'));

const BADGES: Record<string, 'pantalla' | 'relleno'> = {
  'holograma.css': 'pantalla',
  'papel.css': 'relleno',
  'mision.css': 'relleno',
  'cristal.css': 'relleno',
  'atlas.css': 'relleno',
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (c: number[]) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: number[], b: number[]) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

/** El valor de una variable (la primera vez que aparece en la hoja). */
function token(css: string, name: string): string {
  const m = new RegExp(`${name}:\\s*(#[0-9a-f]{6})\\s*;`, 'i').exec(css);
  if (!m) throw new Error(`No está ${name}`);
  return m[1];
}

/** El color de cada pista del contenido. */
const trackColors = () =>
  readdirSync(seeds)
    .filter((f) => f.endsWith('.json') && f !== 'order.json')
    .map((f) => (JSON.parse(readFileSync(seeds + f, 'utf8')) as { color: string }).color);

it('cada capa de tema dice cómo dibuja la insignia', () => {
  expect(layers).toContain('holograma.css');
  for (const file of layers) expect(BADGES[file], file).toBeDefined();
});

describe('badgeInk', () => {
  it('deja la tinta oscura del CSS en los colores claros', () => {
    expect(badgeInk('#3fb950')).toBeUndefined(); // Vim
    expect(badgeInk('#f7df1e')).toBeUndefined(); // JavaScript
  });

  it('pasa a blanco en los azules de Python y TypeScript', () => {
    expect(badgeInk('#3776ab')).toBe('#ffffff');
    expect(badgeInk('#3178c6')).toBe('#ffffff');
  });

  it('pasa a negro en los violetas de Matemáticas y Algoritmos, donde ni la tinta oscura ni el blanco llegan', () => {
    expect(badgeInk('#6366f1')).toBe('#000000');
    expect(badgeInk('#8b5cf6')).toBe('#000000');
  });

  it('no toca lo que no es un hex de seis cifras', () => {
    expect(badgeInk('var(--accent)')).toBeUndefined();
    expect(badgeInk('#abc')).toBeUndefined();
  });
});

const drawnAs = (kind: 'pantalla' | 'relleno') => layers.filter((f) => BADGES[f] === kind);

describe.each(drawnAs('pantalla'))('las insignias de pista en themes/%s (pantalla)', (file) => {
  const css = readFileSync(themesDir + file, 'utf8');

  it('la pantalla de la insignia no cambia con el modo: solo se declara una vez', () => {
    expect(css.match(/--screen:\s/g)).toHaveLength(1);
  });

  it('cada logo del contenido llega a 3:1 contra la pantalla', () => {
    const screen = rgb(token(css, '--screen'));
    const colors = trackColors();
    expect(colors.length).toBeGreaterThan(5);
    for (const color of colors) expect(ratio(rgb(color), screen), color).toBeGreaterThanOrEqual(3);
  });

  it('el cian y el magenta de las insignias de Práctica y Puzzles también', () => {
    const screen = rgb(token(css, '--screen'));
    expect(ratio(rgb(token(css, '--neon-cyan')), screen)).toBeGreaterThanOrEqual(3);
    expect(ratio(rgb(token(css, '--neon-magenta')), screen)).toBeGreaterThanOrEqual(3);
  });
});

describe.each(drawnAs('relleno'))('las insignias de pista en themes/%s (relleno)', (file) => {
  it('la capa pinta el logo con la tinta de abajo: la de badgeInk o el 22 % del color de la pista', () => {
    const css = readFileSync(themesDir + file, 'utf8');
    expect(css).toContain('color: var(--track-ink, color-mix(in srgb, var(--track) 22%, black));');
  });

  it('cada pista del contenido llega a 4.5:1 con la tinta que le toca', () => {
    const colors = trackColors();
    expect(colors.length).toBeGreaterThan(5);
    for (const color of colors) {
      const bg = rgb(color);
      const ink = badgeInk(color);
      const fg = ink ? rgb(ink) : bg.map((v) => v * 0.22);
      expect(ratio(bg, fg), color).toBeGreaterThanOrEqual(4.5);
    }
  });
});
