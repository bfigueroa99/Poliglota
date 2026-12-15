// Las escenas 3D de los puzzles, sin GPU: que estén bien armadas (claves únicas, mallas, colores y caracteres que el
// motor conoce) y que se puedan jugar mirando: desde el encuadre con que empiezan, ninguna moneda, planta, pieza ni
// máquina queda detrás de una pared, en ningún momento de la solución de referencia.

import { describe, expect, it } from 'vitest';
import { buildFactory } from '../fabrica/layout';
import { escenaFabrica, puntosFabrica } from '../fabrica/escena3d';
import { FABRICA } from '../fabrica/puzzles';
import { runFactoryProgram } from '../fabrica/run';
import { Factory } from '../fabrica/sim';
import { escenaCarrera } from '../fantasma/escena3d';
import { GHOST_PUZZLES } from '../fantasma/puzzles';
import { escenaBahia, puntosBahia } from '../invernadero/escena3d';
import { INVERNADERO } from '../invernadero/puzzles';
import { runProgram } from '../invernadero/run';
import { Bay } from '../invernadero/sim';
import { LABERINTOS } from '../laberinto/data';
import { escenaLaberinto, puntosClave } from '../laberinto/escena3d';
import { allCoins, parseMaze, press, startRun } from '../laberinto/logic';
import { indiceGlifo } from './atlas';
import { tapados } from './camara';
import { MALLAS, MATERIALES, TINTAS, type Escena } from './escena';
import { cargarPoses } from './dev-poses';

/** Lo que toda escena cumple, venga del puzzle que venga. */
function bienArmada(e: Escena) {
  const claves = e.piezas.map((p) => p.clave);
  expect(new Set(claves).size).toBe(claves.length);
  expect(e.piezas.length).toBeLessThanOrEqual(1024);
  for (const p of e.piezas) {
    expect(MALLAS).toContain(p.malla);
    expect(MATERIALES).toContain(p.material ?? 'liso');
    // Un color es `#rrggbb` o un token del tema que el motor sabe leer aunque la hoja de estilos no esté.
    expect(p.color.startsWith('#') ? /^#[0-9a-f]{6}$/i.test(p.color) : p.color in TINTAS, `color «${p.color}» de ${p.clave}`).toBe(true);
    if (p.glifo !== undefined && p.glifo !== '?') expect(indiceGlifo(p.glifo), `glifo «${p.glifo}» de ${p.clave}`).not.toBe(indiceGlifo('?'));
    for (const v of p.pos) expect(Number.isFinite(v)).toBe(true);
  }
  for (const ef of e.efectos ?? []) expect(ef.color in TINTAS || ef.color.startsWith('#')).toBe(true);
}

describe('el Laberinto en 3D', () => {
  it.each(LABERINTOS.map((l) => [l.id, l] as const))('%s: bien armado y nada tapado en toda la solución', (_id, def) => {
    const maze = parseMaze(def);
    let run = startRun(maze);
    const revisar = () => {
      const e = escenaLaberinto({ maze, run, choque: null, vuelta: 0 });
      bienArmada(e);
      expect(tapados(e, puntosClave(maze, run))).toEqual([]);
      // Y también en un lienzo de teléfono, más alto que ancho.
      expect(tapados(e, puntosClave(maze, run), 4 / 3.4)).toEqual([]);
    };
    revisar();
    for (const k of def.solution) {
      run = press(maze, def.allowed, run, k).run;
      revisar();
    }
    expect(run.got).toBe(allCoins(maze));
  });

  it('una moneda recogida echa chispas una vez, y un choque se ve con su número', () => {
    const def = LABERINTOS[0];
    const maze = parseMaze(def);
    let run = startRun(maze);
    for (const k of def.solution) run = press(maze, def.allowed, run, k).run;
    const e = escenaLaberinto({ maze, run, choque: { pos: [0, 0], n: 3 }, vuelta: 2 });
    const claves = (e.efectos ?? []).map((ef) => ef.clave);
    expect(claves.filter((c) => c.startsWith('moneda-'))).toHaveLength(maze.coins.length);
    expect(claves).toContain('choque-2-3');
  });
});

describe('el Invernadero en 3D', () => {
  it.each(INVERNADERO.map((p) => [p.id, p] as const))('%s: bien armado y nada tapado en toda la solución', async (_id, def) => {
    const { actions } = await runProgram(def, 'javascript', def.solution);
    const bay = new Bay(def);
    const revisar = () => {
      const e = escenaBahia(bay);
      bienArmada(e);
      expect(tapados(e, puntosBahia(bay))).toEqual([]);
    };
    revisar();
    for (const a of actions) {
      bay.act(a);
      revisar();
    }
  });
});

describe('la Fábrica en 3D', () => {
  it.each(FABRICA.map((p) => [p.id, p] as const))('%s: bien armada y nada tapado mientras corre', async (_id, def) => {
    const { layout } = await runFactoryProgram(def, 'javascript', def.solution);
    bienArmada(escenaFabrica(new Factory(def)));
    const f = buildFactory(def, layout);
    for (let k = 0; k < 400; k++) {
      const e = escenaFabrica(f, 120);
      bienArmada(e);
      expect(tapados(e, puntosFabrica(f))).toEqual([]);
      if (f.step() !== 'running') break;
    }
  });

  it('cada pieza conserva su clave mientras viaja por la cinta', async () => {
    const def = FABRICA[0];
    const { layout } = await runFactoryProgram(def, 'javascript', def.solution);
    const f = buildFactory(def, layout);
    for (let k = 0; k < 3; k++) f.step();
    const antes = new Set(escenaFabrica(f).piezas.filter((p) => p.clave.startsWith('pieza-')).map((p) => p.clave));
    expect(antes.size).toBeGreaterThan(0);
    f.step();
    const despues = new Set(escenaFabrica(f).piezas.filter((p) => p.clave.startsWith('pieza-')).map((p) => p.clave));
    expect([...antes].some((c) => despues.has(c))).toBe(true);
  });
});

describe('la carrera del fantasma en 3D', () => {
  it.each(GHOST_PUZZLES.map((p) => [p.id, p] as const))('%s: la pista tiene una baldosa por carácter y la meta al final', (_id, p) => {
    const largo = p.text.length;
    for (const pos of [0, Math.floor(largo / 2), largo]) {
      const e = escenaCarrera({ text: p.text, pos, ghostAt: Math.min(largo, pos + 3), lastError: false, errors: 0, vuelta: 0 });
      bienArmada(e);
      // Lo que se dibuja alcanza para ver lo que viene: la baldosa que toca escribir y las que siguen.
      for (let i = pos; i < Math.min(largo, pos + 10); i++) expect(e.piezas.some((q) => q.clave === `baldosa-${i}`)).toBe(true);
      if (largo - pos < 30) expect(e.piezas.some((q) => q.clave === 'meta-arco')).toBe(true);
    }
  });

  it('lo escrito es verde, lo que toca se enciende (rojo tras un error) y cada error sacude una vez', () => {
    const text = 'hola mundo';
    const e = escenaCarrera({ text, pos: 3, ghostAt: 5, lastError: true, errors: 2, vuelta: 1 });
    const color = (clave: string) => e.piezas.find((p) => p.clave === clave)?.color;
    expect(color('baldosa-0')).toBe('vim-green');
    expect(color('baldosa-3')).toBe('vim-red');
    expect(color('baldosa-4')).toBe('vim-line');
    // El espacio no lleva letra; el resto sí.
    expect(e.piezas.some((p) => p.clave === 'letra-4')).toBe(false);
    expect(e.piezas.find((p) => p.clave === 'letra-5')?.glifo).toBe('m');
    expect(e.efectos?.map((ef) => ef.clave)).toEqual(['error-1-2']);
    const sinError = escenaCarrera({ text, pos: 3, ghostAt: 5, lastError: false, errors: 0, vuelta: 1 });
    expect(sinError.piezas.find((p) => p.clave === 'baldosa-3')?.color).toBe('vim-blue');
    expect(sinError.efectos).toEqual([]);
  });

  it('un salto de línea se ve como ↵', () => {
    const e = escenaCarrera({ text: 'a\nb', pos: 0, ghostAt: 0, lastError: false, errors: 0, vuelta: 0 });
    expect(e.piezas.find((p) => p.clave === 'letra-1')?.glifo).toBe('↵');
  });
});

describe('las poses del banco de pruebas', () => {
  it('cargan y están bien armadas', async () => {
    const poses = await cargarPoses();
    expect(new Set(poses.map((p) => p.nombre)).size).toBe(poses.length);
    for (const pose of poses) {
      bienArmada(pose.escena());
      if (pose.paso) for (let k = 0; k < 5; k++) bienArmada(pose.paso(k));
    }
  });
});
