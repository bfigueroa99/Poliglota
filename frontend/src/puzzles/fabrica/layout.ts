// El código de la fábrica: lo que armó un programa, en una línea para pegar en el puzzle. Una fábrica es su lista de
// edificios; como el simulador es determinista, el navegador la vuelve a armar y la corre para verificarla, sin
// creerle a quien la armó (el puente, con un programa en cualquier lenguaje).
//
// Formato: `fab1.<puzzle>.<cuántos edificios>.<edificios>`, separados por `;`. Cada edificio es una letra de tipo
// (`b` cinta, `s` horno, `p` prensa, `m` mezcladora), la casilla `x,y`, la dirección (`n`, `s`, `e`, `w`) y, en una
// mezcladora, su receta (`a` aleación, `m` módulo): `b3,0e`, `m5,2ea`.

import { Factory, type Dir, type FactoryDef, type Kind, type MixRecipe, type Placement } from './sim';

const PREFIX = 'fab1';
const KIND_LETTER: Record<Kind, string> = { belt: 'b', smelter: 's', press: 'p', mixer: 'm' };
const DIR_LETTER: Record<Dir, string> = { north: 'n', south: 's', east: 'e', west: 'w' };
const RECIPE_LETTER: Record<MixRecipe, string> = { alloy: 'a', module: 'm' };
const invert = <K extends string>(o: Record<K, string>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k])) as Record<string, K>;
const KIND_OF = invert(KIND_LETTER);
const DIR_OF = invert(DIR_LETTER);
const RECIPE_OF = invert(RECIPE_LETTER);

export class LayoutError extends Error {}

export function encodeLayout(puzzleId: string, layout: readonly Placement[]): string {
  const parts = layout.map((p) => `${KIND_LETTER[p.kind]}${p.x},${p.y}${DIR_LETTER[p.dir]}${p.recipe ? RECIPE_LETTER[p.recipe] : ''}`);
  return `${PREFIX}.${puzzleId}.${layout.length}.${parts.join(';')}`;
}

/** Lee un código pegado (con saltos de línea o espacios en medio, como queda al copiarlo de una terminal). */
export function decodeLayout(code: string): { puzzleId: string; layout: Placement[] } {
  const clean = code.replace(/\s+/g, '');
  const parts = clean.split('.');
  if (parts.length !== 4 || parts[0] !== PREFIX) throw new LayoutError('no parece un código de la Fábrica: empieza con «fab1.»');
  const [, puzzleId, count, body] = parts;
  if (!/^[a-z0-9-]+$/.test(puzzleId)) throw new LayoutError('el nombre del puzzle no es válido');
  if (!/^\d+$/.test(count)) throw new LayoutError('falta el número de edificios');
  const entries = body === '' ? [] : body.split(';');
  if (entries.length > 10_000) throw new LayoutError('demasiados edificios');
  const layout = entries.map((entry, i) => {
    const m = /^([bspm])(\d+),(\d+)([nsew])([am]?)$/.exec(entry);
    if (!m) throw new LayoutError(`el edificio ${i + 1} («${entry}») no se entiende`);
    const kind = KIND_OF[m[1]];
    const placement: Placement = { kind, x: Number(m[2]), y: Number(m[3]), dir: DIR_OF[m[4]] };
    if (m[5]) placement.recipe = RECIPE_OF[m[5]];
    return placement;
  });
  if (layout.length !== Number(count)) throw new LayoutError(`dice ${count} edificios y trae ${layout.length}: ¿se cortó al copiarlo?`);
  return { puzzleId, layout };
}

/** Arma la fábrica de un código con las mismas reglas que al construir: un edificio que no se puede poner, no pasa. */
export function buildFactory(def: FactoryDef, layout: readonly Placement[]): Factory {
  const factory = new Factory(def);
  for (const p of layout) {
    const reply = factory.place(p.kind, p.x, p.y, p.dir, p.recipe);
    if (reply !== 'ok') throw new LayoutError(`el edificio de (${p.x}, ${p.y}) no se puede poner ahí (${reply})`);
  }
  return factory;
}
