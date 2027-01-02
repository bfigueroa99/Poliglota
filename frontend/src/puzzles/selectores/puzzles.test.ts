// Los puzzles de Selectores: cada uno se resuelve con su selector de referencia, que cuesta el par; ninguno más corto
// lo resuelve; lo que toma de más o de menos no lo resuelve, y lo que no se lee no rompe nada. Y las trampas: una
// búsqueda por fuerza bruta arma los selectores que resuelven cada bodega hasta unos caracteres más que el par, y cada
// uno tiene que tomar lo mismo que el de referencia en otras bodegas (la misma, con elementos quitados, repetidos o
// cambiados de lugar). Uno que acierta aquí y allá no es un selector que toma lo marcado por casualidad.

import { describe, expect, it } from 'vitest';
import { buildDoc, parse, select, type Complex, type El } from './selector';
import { evaluate, marked, parOf, SELECTORES, selectoresResult, starsFor, type SelectoresDef } from './puzzles';

const byId = (id: string) => SELECTORES.find((p) => p.id === id)!;
const solves = (p: SelectoresDef, src: string) => {
  const e = evaluate(p, src);
  return e.ok && e.missing.length === 0 && e.extra.length === 0;
};

/** Un generador con semilla (mulberry32). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Otras bodegas: la del puzzle con un elemento quitado, repetido o cambiado de lugar (una o dos veces). */
function otherYards(tree: readonly El[], n: number, seed: number): El[][] {
  const r = rng(seed);
  const clone = (l: readonly El[]): El[] => l.map((e) => ({ ...e, ...(e.children ? { children: clone(e.children) } : {}) }));
  const lists = (l: El[], out: El[][]): El[][] => {
    out.push(l);
    for (const e of l) if (e.children) lists(e.children as El[], out);
    return out;
  };
  const out: El[][] = [];
  for (let k = 0; k < n; k++) {
    const t = clone(tree);
    for (let j = 0, times = 1 + Math.floor(r() * 2); j < times; j++) {
      const ls = lists(t, []).filter((l) => l !== t && l.length > 0);
      const l = ls[Math.floor(r() * ls.length)];
      const i = Math.floor(r() * l.length);
      const op = Math.floor(r() * 3);
      if (op === 0 && l.length > 1) l.splice(i, 1);
      else if (op === 1) l.splice(i + 1, 0, clone([l[i]])[0]);
      else l.splice(Math.floor(r() * l.length), 0, ...l.splice(i, 1));
    }
    out.push(t);
  }
  return out;
}

interface Found {
  src: string;
  cost: number;
}

/**
 * Los selectores que toman justo lo marcado, hasta `limit` caracteres: con las etiquetas, clases, ids y atributos de la
 * bodega, `:first-child`, `:last-child`, varias fórmulas de `:nth-child` y `:not` de uno de ellos; compuestos de una
 * etiqueta y hasta dos de esos, hasta tres compuestos con cualquier combinador, y listas de dos. Se busca por lo que toma
 * cada selector en el documento entero (también `<html>` y `<body>`), y se queda con los más cortos de cada resultado.
 */
function bruteForce(p: SelectoresDef, limit: number): Found[] {
  const full: El[] = [{ tag: 'html', children: [{ tag: 'head' }, { tag: 'body', children: p.tree }] }];
  const doc = buildDoc(full);
  // Padre y hermanos de cada nodo de `full`, en el orden de `doc.elements`.
  const parent: number[] = [];
  const prev: number[][] = [];
  const index = new Map(doc.elements.map((e, i) => [e, i]));
  for (const [i, e] of doc.elements.entries()) {
    const kids = e.children ?? [];
    kids.forEach((k, j) => {
      parent[index.get(k)!] = i;
      prev[index.get(k)!] = kids.slice(0, j).map((x) => index.get(x)!);
    });
  }
  parent[0] = -1;
  prev[0] = [];
  const n = doc.elements.length;

  const tags = new Set(['*', 'body']);
  const simple = new Set<string>([':first-child', ':last-child']);
  for (const e of doc.elements.slice(3)) {
    tags.add(e.tag);
    for (const c of (e.class ?? '').split(' ').filter(Boolean)) simple.add(`.${c}`);
    if (e.id) simple.add(`#${e.id}`);
    for (const [a, v] of e.attrs ?? []) {
      simple.add(`[${a}]`);
      // Sin comillas si el valor es un nombre: así cuesta dos menos.
      const value = /^-?[a-zA-Z_][a-zA-Z0-9_-]*$/.test(v) ? v : `"${v}"`;
      for (const op of ['=', '~=', '|=', '^=', '$=', '*=']) simple.add(`[${a}${op}${value}]`);
    }
  }
  for (const f of ['1', '2', '3', '4', 'odd', 'even', '2n', '3n', '3n+1', '3n+2', '4n+1', 'n+2', '-n+2']) simple.add(`:nth-child(${f})`);
  for (const s of [...simple]) if (!s.startsWith(':nth') && !s.includes('=')) simple.add(`:not(${s})`);
  for (const t of tags) if (t !== '*') simple.add(`:not(${t})`);

  type Best = Map<string, Found[]>;
  const keep = (map: Best, mask: boolean[], src: string, cost: number, k = 4) => {
    if (cost > limit || !mask.some(Boolean)) return;
    const key = mask.map((b) => (b ? 1 : 0)).join('');
    const list = map.get(key) ?? [];
    if (list.some((f) => f.src === src)) return;
    list.push({ src, cost });
    list.sort((a, b) => a.cost - b.cost);
    map.set(key, list.slice(0, k));
  };
  const maskOf = (src: string): { mask: boolean[]; cost: number } | null => {
    const r = parse(src);
    if (!r.ok) return null;
    const mask = Array<boolean>(n).fill(false);
    for (const i of select(doc, r.list as Complex[])) mask[i] = true;
    return { mask, cost: r.cost };
  };

  const compounds: Best = new Map();
  const simples = [...simple];
  for (const t of ['', ...tags]) {
    const try1 = (src: string) => {
      const m = maskOf(src);
      if (m) keep(compounds, m.mask, src, m.cost);
      return m;
    };
    if (t) try1(t);
    for (const [i, a] of simples.entries()) {
      if (!try1(t + a)) continue;
      for (const b of simples.slice(i + 1)) try1(t + a + b);
    }
  }
  const unmask = (key: string) => [...key].map((c) => c === '1');
  const combine = (a: boolean[], comb: string): boolean[] =>
    Array.from({ length: n }, (_, i) => {
      if (comb === '>') return parent[i] >= 0 && a[parent[i]];
      if (comb === ' ') {
        for (let q = parent[i]; q >= 0; q = parent[q]) if (a[q]) return true;
        return false;
      }
      if (comb === '+') return prev[i].length > 0 && a[prev[i][prev[i].length - 1]];
      return prev[i].some((j) => a[j]);
    });
  const levels: Best[] = [compounds];
  for (let level = 1; level < 3; level++) {
    const next: Best = new Map();
    for (const [ka, la] of levels[level - 1]) {
      for (const comb of [' ', '>', '+', '~']) {
        const fa = combine(unmask(ka), comb);
        if (!fa.some(Boolean)) continue;
        for (const [kb, lb] of compounds) {
          const mask = unmask(kb).map((b, i) => b && fa[i]);
          for (const a of la.slice(0, 2)) for (const b of lb.slice(0, 2)) keep(next, mask, `${a.src}${comb}${b.src}`, a.cost + b.cost + 1);
        }
      }
    }
    levels.push(next);
  }
  // Solo cuenta lo que toma dentro de la bodega.
  const inYard: Best = new Map();
  for (const level of levels) for (const [k, l] of level) for (const f of l) keep(inYard, unmask(k).map((b, i) => b && i >= 3), f.src, f.cost, 8);
  const target = doc.elements.map((e, i) => i >= 3 && e.mark === true);
  const key = target.map((b) => (b ? 1 : 0)).join('');
  const found = [...(inYard.get(key) ?? [])];
  const parts = [...inYard].filter(([k]) => [...k].every((c, i) => c === '0' || key[i] === '1'));
  for (const [i, [ka, la]] of parts.entries()) {
    for (const [kb, lb] of parts.slice(i + 1)) {
      if ([...key].every((c, j) => (c === '1') === (ka[j] === '1' || kb[j] === '1'))) found.push({ src: `${la[0].src},${lb[0].src}`, cost: la[0].cost + lb[0].cost + 1 });
    }
  }
  // La búsqueda mira el documento con un `<html>` de más: se confirma cada uno con el de verdad.
  return found.filter((f) => f.cost <= limit && solves(p, f.src)).sort((a, b) => a.cost - b.cost);
}

describe('los puzzles de Selectores', () => {
  it('son diez, de fácil a difícil, con ids únicos en kebab-case', () => {
    expect(SELECTORES).toHaveLength(10);
    expect(new Set(SELECTORES.map((p) => p.id)).size).toBe(10);
    for (const p of SELECTORES) expect(p.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    const d = SELECTORES.map((p) => p.difficulty);
    expect([...d].sort()).toEqual(d);
  });

  for (const p of SELECTORES) {
    describe(p.id, () => {
      it('el selector de referencia toma justo lo marcado y cuesta el par; hay marcados y sin marcar', () => {
        const e = evaluate(p, p.solution);
        expect(e).toMatchObject({ ok: true, missing: [], extra: [], cost: parOf(p) });
        const all = buildDoc(p.tree).elements.length;
        expect(marked(p).length).toBeGreaterThan(0);
        expect(marked(p).length).toBeLessThan(all);
      });

      it('lo que toma de más o de menos no lo resuelve, y lo que no se lee no rompe nada', () => {
        // De más: `*`, que toma todo. De menos: el de referencia con `:not(*)` al final, que deja sin nada a su última parte.
        expect(evaluate(p, '*')).toMatchObject({ ok: true, missing: [] });
        expect((evaluate(p, '*') as { extra: number[] }).extra.length).toBeGreaterThan(0);
        const less = evaluate(p, `${p.solution}:not(*)`);
        expect(less.ok && less.missing.length).toBeGreaterThan(0);
        for (const bad of ['', '>', `${p.solution},`, `${p.solution} >`, '[', 'li:hover', ':has(li)']) {
          expect(evaluate(p, bad)).toMatchObject({ ok: false });
        }
      });

      it('ningún selector más corto que el par lo resuelve', () => {
        expect(bruteForce(p, parOf(p) - 1)).toEqual([]);
      });

      it('lo que lo resuelve hasta tres caracteres sobre el par toma lo mismo que el de referencia en otras bodegas', () => {
        const ref = parse(p.solution);
        if (!ref.ok) throw new Error(ref.message);
        const yards = otherYards(p.tree, 60, 519).map(buildDoc);
        const found = bruteForce(p, parOf(p) + 3);
        expect(found.map((f) => f.src)).toContain(p.solution);
        const traps = found.filter((f) => {
          const r = parse(f.src);
          return !r.ok || yards.some((d) => select(d, r.list).join() !== select(d, ref.list).join());
        });
        expect(traps.map((f) => f.src)).toEqual([]);
      });
    });
  }
});

describe('las trampas que se cerraron al armar las bodegas', () => {
  /** [puzzle, selector]: tomaban lo marcado por casualidad en una versión anterior de la bodega, o se parecen a la idea. */
  const TRAPS: [string, string][] = [
    ['las-notas', 'section>p'],
    ['las-notas', '.nota'],
    ['lo-fragil', 'li.fragil'],
    ['lo-fragil', '.fragil,p'],
    ['lo-fragil', '[class*=fragil]'],
    ['el-estante-b', '#b *'],
    ['el-estante-b', '#b>li'],
    ['el-estante-b', 'p+* li'],
    ['el-estante-b', '#a~* li'],
    ['el-estante-b', 'ul+* li'],
    ['sueltas-en-el-estante', '.caja'],
    ['sueltas-en-el-estante', '.estante li'],
    ['sueltas-en-el-estante', 'section>ul>li'],
    ['justo-despues', '.fragil~*'],
    ['justo-despues', '.caja:nth-child(2)'],
    ['despues-de-la-linea', 'hr+*'],
    ['despues-de-la-linea', 'h2~*'],
    ['despues-de-la-linea', 'ul,hr~*'],
    ['despues-de-la-linea', 'p~p,hr~*'],
    ['rumbo-a-marte', '[data-destino^=marte]'],
    ['rumbo-a-marte', '[data-destino$=marte]'],
    ['rumbo-a-marte', '[data-destino*=marte]'],
    ['rumbo-a-marte', '[data-destino~=marte]'],
    ['rumbo-a-marte', '.marte'],
    ['las-puntas', ':first-child,:last-child'],
    ['las-puntas', 'li:not(:nth-child(2))'],
    ['las-puntas', 'li:last-child,li:nth-child(4n+1)'],
    ['cada-tercera', ':nth-child(3n)'],
    ['cada-tercera', '*+*>:nth-child(3n)'],
    ['cada-tercera', 'li:nth-child(3)'],
    ['menos-lo-fragil', 'li:not(.fragil)'],
    ['menos-lo-fragil', 'li+:not(.fragil)'],
    ['menos-lo-fragil', '*+.caja:not(.fragil)'],
    ['menos-lo-fragil', '.caja:nth-child(2n)'],
    ['menos-lo-fragil', '.caja:nth-child(odd)'],
  ];
  for (const [id, src] of TRAPS) {
    it(`${id}: ${src} no lo resuelve`, () => expect(solves(byId(id), src)).toBe(false));
  }

  /** Otras formas de la misma idea, que sí lo resuelven. */
  const ALSO: [string, string][] = [
    ['las-notas', 'P'],
    ['lo-fragil', '*.fragil'],
    ['el-estante-b', 'ul#b li'],
    ['el-estante-b', '#b .caja'],
    ['sueltas-en-el-estante', '.estante > li'],
    ['justo-despues', '.fragil + li'],
    ['despues-de-la-linea', 'hr ~ *'],
    ['rumbo-a-marte', '[data-destino="marte"]'],
    ['rumbo-a-marte', "li[data-destino='marte']"],
    ['las-puntas', 'li:first-child, li:last-child'],
    ['las-puntas', '.caja:first-child, .caja:last-child'],
    ['cada-tercera', 'li:nth-child(3n+3)'],
    ['cada-tercera', '.estante > :nth-child(3n)'],
    ['menos-lo-fragil', 'li:not(.fragil, .rotulo)'],
    ['menos-lo-fragil', '.estante > .caja:not(.fragil)'],
  ];
  for (const [id, src] of ALSO) {
    it(`${id}: ${src} lo resuelve`, () => expect(solves(byId(id), src)).toBe(true));
  }
});

describe('las estrellas', () => {
  it('tres en el par o menos, dos con unos pocos de más, una con más', () => {
    expect(starsFor(5, 5)).toBe(3);
    expect(starsFor(8, 5)).toBe(2);
    expect(starsFor(9, 5)).toBe(1);
    expect(starsFor(28, 28)).toBe(3);
    expect(starsFor(37, 28)).toBe(2);
    expect(starsFor(38, 28)).toBe(1);
    expect(selectoresResult(1, 1)).toEqual({ stars: 3, detail: '1 carácter (par 1)' });
    expect(selectoresResult(7, 5)).toEqual({ stars: 2, detail: '7 caracteres (par 5)' });
  });
});
