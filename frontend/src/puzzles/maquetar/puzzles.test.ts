// Los puzzles de Maquetar: cada solución guardada deja cada caja en su marca con justo el par de declaraciones, y el par
// no se puede mejorar. En los de flexbox, la búsqueda es entera: todas las combinaciones con menos declaraciones, con
// todos los valores de cada propiedad (gap, en múltiplos de 10 px, y order, de -2 a 2: con dos cajas movidas bastan
// para cualquier orden). En los de grid, prueba todas las de una y dos declaraciones con plantillas de hasta tres
// pistas y líneas chicas: el par de «La bodega completa» (4) queda como el más corto que se conoce. Las soluciones que
// nombran las explicaciones también se prueban.

import { describe, expect, it } from 'vitest';
import { plural } from '../../ui/plural';
import type { PropId } from './css';
import { boxesOf, evaluate, MAQUETAR, type MaquetarDef } from './puzzles';

const byId = (id: string) => MAQUETAR.find((p) => p.id === id)!;

function solves(p: MaquetarDef, bodega: string, cajas: readonly string[] = []) {
  const r = evaluate(p, bodega, cajas);
  return { error: r.error, used: r.used, ok: r.error === null && r.inPlace.every(Boolean) };
}

/** Los valores que se prueban de cada propiedad. */
function candidates(prop: PropId, maxLine: number): string[] {
  switch (prop) {
    case 'flex-direction':
      return ['row', 'row-reverse', 'column', 'column-reverse'];
    case 'flex-wrap':
      return ['nowrap', 'wrap', 'wrap-reverse'];
    case 'justify-content':
      return ['flex-start', 'flex-end', 'center', 'space-between', 'space-around', 'space-evenly'];
    case 'align-items':
      return ['flex-start', 'flex-end', 'center', 'stretch'];
    case 'align-content':
      return ['flex-start', 'flex-end', 'center', 'space-between', 'space-around', 'space-evenly', 'stretch'];
    case 'gap': {
      const one = Array.from({ length: 21 }, (_, k) => `${k * 10}px`);
      const two = one.flatMap((a, i) => (i % 2 ? [] : one.filter((_, j) => j % 2 === 0).map((b) => `${a} ${b}`)));
      return [...one, ...two];
    }
    case 'order':
      return ['-2', '-1', '1', '2'];
    case 'grid-template-columns':
    case 'grid-template-rows': {
      const tracks = ['40px', '80px', '120px', '1fr', '2fr', '3fr'];
      const lists = [...tracks.map((a) => [a]), ...tracks.flatMap((a) => tracks.map((b) => [a, b])), ...tracks.flatMap((a) => tracks.flatMap((b) => tracks.map((c) => [a, b, c])))];
      const repeats = [1, 2, 3, 4, 5, 6].flatMap((n) => [`repeat(${n}, 1fr)`, `repeat(${n}, 40px)`]);
      return [...lists.map((l) => l.join(' ')), ...repeats];
    }
    case 'grid-column':
    case 'grid-row': {
      const lines = [...Array.from({ length: maxLine }, (_, k) => k + 1), -1, -2, -3];
      const spans = Array.from({ length: maxLine - 1 }, (_, k) => k + 1);
      return [
        ...lines.map(String),
        ...lines.flatMap((a) => lines.filter((b) => b !== a).map((b) => `${a} / ${b}`)),
        ...spans.map((n) => `span ${n}`),
        ...lines.flatMap((a) => spans.map((n) => `${a} / span ${n}`)),
        ...spans.flatMap((n) => lines.map((b) => `span ${n} / ${b}`)),
      ];
    }
  }
}

/** Dónde puede ir una declaración: la bodega (-1) o una caja, con su propiedad y los valores que se prueban. */
interface Slot {
  box: number;
  prop: PropId;
  values: string[];
}

function slotsOf(p: MaquetarDef, maxLine: number): Slot[] {
  const container: PropId[] = ['flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-content', 'gap', 'grid-template-columns', 'grid-template-rows'];
  const out: Slot[] = [];
  for (const prop of p.props) {
    if (container.includes(prop)) out.push({ box: -1, prop, values: candidates(prop, maxLine) });
    else for (let k = 0; k < boxesOf(p); k++) out.push({ box: k, prop, values: candidates(prop, maxLine) });
  }
  return out;
}

/** La primera solución con `size` declaraciones o menos (como mucho una por propiedad y caja), o null. */
function shorter(p: MaquetarDef, size: number, maxLine: number): string | null {
  const slots = slotsOf(p, maxLine);
  const chosen: { slot: Slot; value: string }[] = [];
  const attempt = (): string | null => {
    const bodega = chosen.filter((c) => c.slot.box < 0).map((c) => `${c.slot.prop}: ${c.value};`).join(' ');
    const cajas = Array.from({ length: boxesOf(p) }, (_, k) =>
      chosen
        .filter((c) => c.slot.box === k)
        .map((c) => `${c.slot.prop}: ${c.value};`)
        .join(' '),
    );
    return solves(p, bodega, cajas).ok ? `${bodega} | ${cajas.join(' | ')}` : null;
  };
  const search = (from: number, left: number): string | null => {
    const found = attempt();
    if (found || left === 0) return found;
    for (let s = from; s < slots.length; s++) {
      for (const value of slots[s].values) {
        chosen.push({ slot: slots[s], value });
        const r = search(s + 1, left - 1);
        chosen.pop();
        if (r) return r;
      }
    }
    return null;
  };
  return search(0, size);
}

describe('los puzzles de Maquetar', () => {
  it('son ocho, cinco de flexbox y tres de grid, con ids únicos y de fácil a difícil dentro de cada uno', () => {
    expect(MAQUETAR).toHaveLength(8);
    expect(new Set(MAQUETAR.map((p) => p.id)).size).toBe(8);
    expect(MAQUETAR.map((p) => p.mode)).toEqual(['flex', 'flex', 'flex', 'flex', 'flex', 'grid', 'grid', 'grid']);
    for (const mode of ['flex', 'grid']) {
      const d = MAQUETAR.filter((p) => p.mode === mode).map((p) => p.difficulty);
      expect([...d].sort(), mode).toEqual(d);
    }
  });

  it('cada puzzle acepta lo del anterior de su tipo y algo más', () => {
    for (const mode of ['flex', 'grid']) {
      const list = MAQUETAR.filter((p) => p.mode === mode);
      for (let k = 1; k < list.length; k++) {
        expect(list[k].props.slice(0, list[k - 1].props.length), list[k].id).toEqual(list[k - 1].props);
        expect(list[k].props.length, list[k].id).toBeGreaterThanOrEqual(list[k - 1].props.length);
      }
    }
  });

  it('sin escribir nada, ninguna caja está en su marca', () => {
    for (const p of MAQUETAR) {
      const r = evaluate(p, '', []);
      expect(r.error, p.id).toBeNull();
      expect(r.inPlace.some(Boolean), p.id).toBe(false);
    }
  });

  it('la solución guardada deja cada caja en su marca con justo el par de declaraciones', () => {
    for (const p of MAQUETAR) {
      expect(solves(p, p.solution.bodega, p.solution.cajas), p.id).toEqual({ error: null, used: p.par, ok: true });
    }
  });

  it('las otras soluciones que nombran las explicaciones también sirven, con el mismo par', () => {
    const also: [string, string, string[]?][] = [
      ['columna-a-la-derecha', 'flex-direction: column; gap: 40px; align-items: flex-end;'],
      ['orden-de-carga', 'flex-direction: row-reverse; align-items: flex-end;', ['', 'order: 1;', '']],
      ['columnas-a-medida', 'grid-template-columns: 1fr 3fr 1fr;'],
      ['una-caja-a-lo-ancho', '', ['grid-column: 2 / -1; grid-row: 5;', 'grid-row: 1 / 6;']],
    ];
    for (const [id, bodega, cajas] of also) expect(solves(byId(id), bodega, cajas), id).toEqual({ error: null, used: byId(id).par, ok: true });
  });

  it('lo que la explicación de «Dos filas» dice que pasa sin align-content: la segunda fila queda abajo', () => {
    const p = byId('dos-filas');
    expect(evaluate(p, 'flex-wrap: wrap; gap: 40px;', []).boxes.map((b) => b.y)).toEqual([0, 0, 0, 120, 120, 120]);
  });

  for (const p of MAQUETAR.filter((q) => q.mode === 'flex')) {
    it(`flexbox, «${p.title}»: ninguna combinación con menos de ${plural(p.par, 'declaración', 'declaraciones')} lo resuelve`, () => {
      expect(shorter(p, p.par - 1, 0)).toBeNull();
    });
  }

  // Cada una prueba unas 300 000 combinaciones: unos 3 s en una máquina quieta.
  for (const p of MAQUETAR.filter((q) => q.mode === 'grid')) {
    const size = Math.min(p.par - 1, 2);
    const what = size === 0 ? 'sin declaraciones no se resuelve' : `ninguna combinación de hasta ${plural(size, 'declaración', 'declaraciones')} lo resuelve`;
    it(`grid, «${p.title}»: ${what}`, () => {
      expect(shorter(p, size, p.id === 'una-caja-a-lo-ancho' ? 6 : 4)).toBeNull();
    }, 60_000);
  }
});

describe('una caja con una línea que el tablero no acepta', () => {
  const p = byId('una-caja-a-lo-ancho');

  it('sale de la grilla por la derecha: lo dice, y las demás cajas siguen en sus líneas', () => {
    const r = evaluate(p, '', ['grid-column: 2 / 7;', 'grid-row: 1 / 6;']);
    expect(r.error).toBe('En la caja A: esa caja se sale por la derecha de la grilla, que tiene 5 columnas. Aquí la grilla no agrega columnas: la última línea es la 6.');
    expect(r.inPlace).toEqual([false, true]);
  });

  it('cae antes de la primera: solo esa caja queda en el acomodo automático', () => {
    const r = evaluate(p, '', ['grid-row: 5;', 'grid-column: -8; grid-row: 1 / 6;']);
    expect(r.error).toBe('En la caja B: esa línea cae antes de la primera columna, y aquí la grilla no crece hacia atrás. Cuenta las líneas desde 1.');
    // A conserva su fila 5; B, sin sus líneas, queda en la primera celda libre.
    expect(r.boxes[0]).toMatchObject({ y: 160 });
    expect(r.boxes[1]).toMatchObject({ x: 0, y: 0, w: 40, h: 40 });
  });
});

describe('lo que enseña el jefe de CSS y Maquetar no acepta', () => {
  it('repeat(auto-fit, minmax(…)) se rechaza con un mensaje que dice qué vale', () => {
    const r = evaluate(byId('columnas-a-medida'), 'grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));', []);
    expect(r.error).toBe('En la bodega: «grid-template-columns: repeat(auto-fit, minmax(220px, 1fr))»: aquí valen solo pistas en px o fr, y repeat(n, pistas).');
  });
});
