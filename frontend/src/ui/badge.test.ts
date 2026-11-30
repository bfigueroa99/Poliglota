// La tinta del glifo en las insignias de pista: oscura por omisión, blanca donde la oscura no llega a 4.5:1.

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { badgeInk } from './common';

const seeds = fileURLToPath(new URL('../../../backend/content/seeds/', import.meta.url));

describe('badgeInk', () => {
  it('deja la tinta oscura del CSS en los colores claros', () => {
    expect(badgeInk('#3fb950')).toBeUndefined(); // Vim
    expect(badgeInk('#f7df1e')).toBeUndefined(); // JavaScript
  });

  it('pasa a blanco en los azules de Python y TypeScript', () => {
    expect(badgeInk('#3776ab')).toBe('#ffffff');
    expect(badgeInk('#3178c6')).toBe('#ffffff');
  });

  it('no toca lo que no es un hex de seis cifras', () => {
    expect(badgeInk('var(--accent)')).toBeUndefined();
    expect(badgeInk('#abc')).toBeUndefined();
  });

  it('cada pista del contenido llega a 4.5:1 con la tinta que le toca', () => {
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const lum = (c: number[]) => {
      const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: number[], b: number[]) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    const colors = readdirSync(seeds)
      .filter((f) => f.endsWith('.json') && f !== 'order.json')
      .map((f) => (JSON.parse(readFileSync(seeds + f, 'utf8')) as { color: string }).color);
    expect(colors.length).toBeGreaterThan(5);
    for (const color of colors) {
      const bg = rgb(color);
      const ink = badgeInk(color);
      const fg = ink ? rgb(ink) : bg.map((v) => v * 0.22);
      expect(ratio(bg, fg), color).toBeGreaterThanOrEqual(4.5);
    }
  });
});
