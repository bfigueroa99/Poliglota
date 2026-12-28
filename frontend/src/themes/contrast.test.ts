// El alto contraste (#317), con los colores de themes/atlas.css tal como están escritos: los textos a 7:1 sobre cada
// fondo donde van y los bordes de los controles a 3:1 (WCAG 1.4.6 y 1.4.11), en claro y en oscuro.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const css = readFileSync(fileURLToPath(new URL('./atlas.css', import.meta.url)), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Los colores de cada bloque de alto contraste, por su selector. */
const blocks = [...css.matchAll(/(:root\[data-skin='atlas'\]\[data-contrast='more'\][^{\s]*)\s*\{([^}]*)\}/g)].map(
  (m) => [m[1].trim(), Object.fromEntries([...m[2].matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)].map((d) => [d[1], d[2]]))] as const,
);

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const [dark, auto, light] = blocks;
const VIM = Object.keys(dark[1]).filter((k) => /^(vim|screen)/.test(k));

/** `[tinta, fondos, mínimo]`: cada par que se ve junto. */
const PAGE = ['bg', 'surface', 'surface-2'];
const SOFT = ['accent-soft', 'good-soft', 'bad-soft', 'special-soft'];
const PAIRS: [string[], string[], number][] = [
  [['text', 'muted', 'accent-text', 'special-text', 'good-text', 'bad-text', 'gold-text', 'fire-text'], [...PAGE, ...SOFT], 7],
  [['tok-kw', 'tok-type', 'tok-str', 'tok-num', 'tok-com'], ['code-bg', 'surface-2'], 7],
  [['accent-ink'], ['accent-fill', 'accent'], 7],
  [['good-ink'], ['good'], 7],
  [['bad-ink'], ['bad'], 7],
  [['special-ink'], ['special'], 7],
  [['border', 'border-strong', 'accent', 'good', 'bad', 'special', 'gold', 'fire'], PAGE, 3],
];

describe('el alto contraste', () => {
  it('claro, según el sistema y elegido, definen los mismos colores, y el oscuro también', () => {
    expect(blocks.map(([selector]) => selector.replace(":root[data-skin='atlas'][data-contrast='more']", ''))).toEqual(['', ":not([data-theme='dark'])", "[data-theme='light']"]);
    expect(auto[1]).toEqual(light[1]);
    expect(Object.keys(dark[1]).filter((k) => !VIM.includes(k))).toEqual(Object.keys(light[1]));
  });

  it.each([['oscuro', dark[1]], ['claro', light[1]]])('%s: los textos llegan a 7:1 y los bordes a 3:1', (_, colors) => {
    const low = PAIRS.flatMap(([inks, grounds, min]) =>
      inks.flatMap((ink) => grounds.filter((g) => !(ratio(colors[ink], colors[g]) >= min)).map((g) => `${ink} sobre ${g}: ${ratio(colors[ink], colors[g]).toFixed(2)} < ${min}`)),
    );
    expect(low).toEqual([]);
  });

  it('el editor Vim y el teclado: el texto a 7:1; el borde, el cursor y las teclas a 3:1', () => {
    const c = dark[1];
    for (const ink of ['vim-fg', 'vim-muted']) for (const g of ['vim-bg', 'vim-line', 'vim-sel', 'vim-bar']) {
      // Lo apagado nunca va dentro de lo seleccionado.
      if (ink === 'vim-muted' && g === 'vim-sel') continue;
      expect(ratio(c[ink], c[g]), `${ink} sobre ${g}`).toBeGreaterThanOrEqual(7);
    }
    expect(ratio(c['vim-bar-fg'], c['vim-bar'])).toBeGreaterThanOrEqual(7);
    for (const edge of ['vim-edge', 'vim-key-edge', 'vim-rule']) expect(ratio(c[edge], c['vim-bg']), edge).toBeGreaterThanOrEqual(3);
  });
});
