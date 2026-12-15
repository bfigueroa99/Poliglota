// Las escenas 3D de los puzzles, sin GPU: que estén bien armadas (claves únicas, mallas, colores y caracteres que el
// motor conoce) y que se puedan jugar mirando: desde el encuadre con que empiezan, ninguna moneda, planta, pieza ni
// máquina queda detrás de una pared, en ningún momento de la solución de referencia.

import { describe, expect, it } from 'vitest';
import { buildFactory } from '../fabrica/layout';
import { escenaFabrica, FORMA, puntosFabrica, SILUETA } from '../fabrica/escena3d';
import { FABRICA } from '../fabrica/puzzles';
import { runFactoryProgram } from '../fabrica/run';
import { Factory, recipeOf } from '../fabrica/sim';
import { ERROR, escenaCarrera } from '../fantasma/escena3d';
import { GHOST_PUZZLES } from '../fantasma/puzzles';
import { AIRE_LISTA, AMARILLO_LISTA, BORDE_LISTA, BORDE_PLAGA, escenaBahia, puntosBahia, VUELO } from '../invernadero/escena3d';
import { INVERNADERO } from '../invernadero/puzzles';
import { runProgram } from '../invernadero/run';
import { Bay } from '../invernadero/sim';
import { LABERINTOS } from '../laberinto/data';
import { escenaLaberinto, puntosClave } from '../laberinto/escena3d';
import { allCoins, parseMaze, press, startRun } from '../laberinto/logic';
import { indiceGlifo } from './atlas';
import { tapados } from './camara';
import { celda, escala3, MALLAS, MATERIALES, TINTAS, type Escena } from './escena';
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

  it('la salida cerrada lleva una barra cruzada (no solo el color); abierta, no', () => {
    const def = LABERINTOS[0];
    const maze = parseMaze(def);
    let run = startRun(maze);
    const barra = () => escenaLaberinto({ maze, run, choque: null, vuelta: 0 }).piezas.some((p) => p.clave === 'salida-barra');
    expect(barra()).toBe(true);
    for (const k of def.solution) run = press(maze, def.allowed, run, k).run;
    expect(barra()).toBe(false);
  });

  it('el aro de la salida va echado hacia atrás, con su centro sobre el de la casilla y la barra cruzando el hueco', () => {
    const maze = parseMaze(LABERINTOS[0]);
    const e = escenaLaberinto({ maze, run: startRun(maze), choque: null, vuelta: 0 });
    const aro = e.piezas.find((p) => p.clave === 'salida')!;
    const barra = e.piezas.find((p) => p.clave === 'salida-barra')!;
    // Cerrada no lleva disco en el piso (oscuro parecía un agujero bajo la señal).
    expect(e.piezas.some((p) => p.clave === 'salida-disco')).toBe(false);
    const centro = celda(maze.exit[1], maze.exit[0], Math.max(...maze.lines.map((l) => l.length)), maze.lines.length);
    // Echado lejos de la cámara (que mira desde +z): el giro lleva su +z a (sen g, cos g).
    expect(Math.cos(aro.giro!) * Math.sin(aro.inclina!)).toBeLessThan(0);
    // El centro del aro (a 0,45 de su base, por su eje inclinado) cae sobre el centro de la casilla.
    const eje = (p: typeof aro, l: number) => [p.pos[0] + l * Math.sin(p.inclina!) * Math.sin(p.giro!), p.pos[2] + l * Math.sin(p.inclina!) * Math.cos(p.giro!)];
    const [cx, cz] = eje(aro, 0.45);
    expect(cx).toBeCloseTo(centro[0], 6);
    expect(cz).toBeCloseTo(centro[2], 6);
    // La barra, con la misma inclinación, tiene su centro en el del aro.
    expect([barra.giro, barra.inclina]).toEqual([aro.giro, aro.inclina]);
    const [bx, bz] = eje(barra, escala3(barra.escala)[1] / 2);
    expect(bx).toBeCloseTo(cx, 6);
    expect(bz).toBeCloseTo(cz, 6);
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

describe('lo que se ve en la bahía', () => {
  it('una planta con plaga lleva sus bichos, y una sana no', () => {
    const bay = new Bay(INVERNADERO.find((p) => p.id === 'plaga-en-la-bahia')!);
    const e = escenaBahia(bay);
    const enfermas = bay.cells.filter((c) => c.pest).length;
    expect(enfermas).toBeGreaterThan(0);
    // Tres bichos por planta, cada uno con cuerpo, cabeza y dos alas: un insecto, no una mancha.
    const bichos = e.piezas.filter((p) => /-plaga-\d+$/.test(p.clave));
    expect(bichos).toHaveLength(enfermas * 3);
    for (const b of bichos) {
      for (const parte of ['cabeza', 'ala-i', 'ala-d']) expect(e.piezas.some((p) => p.clave === `${b.clave}-${parte}`)).toBe(true);
    }
    // Y su bandeja se enciende del magenta de los bichos; la de una sana, no.
    for (let gy = 0; gy < bay.height; gy++) {
      for (let gx = 0; gx < bay.width; gx++) {
        const cell = bay.at(gx, gy)!;
        const borde = e.piezas.find((p) => p.clave === `c-${gx}-${gy}-bandeja` || p.clave === `c-${gx}-${gy}-borde`);
        if (!borde) continue;
        expect(borde.color === BORDE_PLAGA.color).toBe(Boolean(cell.pest));
      }
    }
  });

  it('los hongos van en mata de tres, inclinados lejos de la cámara para que se les vea el pie, sin salirse de la tierra', async () => {
    let matas = 0;
    for (const def of INVERNADERO) {
      const { actions } = await runProgram(def, 'javascript', def.solution);
      const bay = new Bay(def);
      for (const a of actions) bay.act(a);
      const e = escenaBahia(bay);
      for (let gy = 0; gy < bay.height; gy++) {
        for (let gx = 0; gx < bay.width; gx++) {
          if (bay.at(gx, gy)!.crop !== 'mushroom') continue;
          matas++;
          const base = `c-${gx}-${gy}-mushroom`;
          const tierra = e.piezas.find((p) => p.clave === `c-${gx}-${gy}-tierra`)!;
          const mitad = escala3(tierra.escala)[0] / 2;
          for (let k = 0; k < 3; k++) {
            const pie = e.piezas.find((p) => p.clave === `${base}-${k}-pie`)!;
            const sombrero = e.piezas.find((p) => p.clave === `${base}-${k}-sombrero`)!;
            expect(e.piezas.some((p) => p.clave === `${base}-${k}-laminillas`)).toBe(true);
            // Inclinado hacia atrás (-z, lejos de la cámara): el giro lleva su +z a (sen g, cos g).
            expect(Math.cos(pie.giro!) * Math.sin(pie.inclina!)).toBeLessThan(0);
            const r = escala3(sombrero.escala)[0] / 2;
            expect(Math.abs(sombrero.pos[0] - tierra.pos[0]) + r).toBeLessThanOrEqual(mitad);
            expect(Math.abs(sombrero.pos[2] - tierra.pos[2]) + r).toBeLessThanOrEqual(mitad);
          }
        }
      }
    }
    expect(matas).toBeGreaterThan(0);
  });

  it('el rombo de lo que está listo flota con aire sobre lo más alto de su planta, colgado de un hilo, y su bandeja se enciende', async () => {
    let rombos = 0;
    let bajoDron = 0;
    for (const def of INVERNADERO) {
      const { actions } = await runProgram(def, 'javascript', def.solution);
      const bay = new Bay(def);
      for (const a of [null, ...actions]) {
        if (a) bay.act(a);
        const e = escenaBahia(bay);
        // Bajo el dron no hay rombo (se le encimaba): la luz del dron se enciende del mismo amarillo.
        const abajo = bay.at(bay.x, bay.y)!;
        const listaAbajo = e.piezas.some((p) => p.clave.startsWith(`c-${bay.x}-${bay.y}-`) && p.clave.endsWith('-lista'));
        const luz = e.piezas.find((p) => p.clave === 'bot-luz')!;
        const borde = e.piezas.find((p) => p.clave === `c-${bay.x}-${bay.y}-bandeja` || p.clave === `c-${bay.x}-${bay.y}-borde`);
        const madura = Boolean(abajo.crop) && borde?.color === BORDE_LISTA.color;
        expect(listaAbajo).toBe(false);
        expect(luz.color === AMARILLO_LISTA, `luz del dron sobre ${bay.x},${bay.y}`).toBe(madura);
        if (madura) bajoDron++;
        for (const r of e.piezas.filter((p) => p.clave.endsWith('-lista'))) {
          const planta = r.clave.slice(0, -'-lista'.length);
          rombos++;
          // El borde de su bandeja se enciende de un ámbar más hondo, para que se sepa de cuál es sin fundirse con él.
          const casilla = planta.split('-').slice(0, 3).join('-');
          const borde = e.piezas.find((p) => p.clave === `${casilla}-bandeja` || p.clave === `${casilla}-borde`);
          expect(borde?.color, casilla).toBe(BORDE_LISTA.color);
          expect(r.color).not.toBe(BORDE_LISTA.color);
          const hilo = e.piezas.find((p) => p.clave === `${planta}-hilo`);
          // Las mallas se apoyan en su `pos`: lo más alto de una pieza es pos.y + su alto.
          const tope = Math.max(...e.piezas.filter((p) => p.clave.startsWith(`${planta}-`) && p !== r && p !== hilo).map((p) => p.pos[1] + escala3(p.escala)[1]));
          // Ninguna planta llega a la altura del dron, con aire de por medio.
          expect(tope, planta).toBeLessThan(VUELO - 0.25);
          expect(hilo, planta).toBeDefined();
          if (!hilo) continue;
          expect(r.pos[1] - tope, r.clave).toBeGreaterThanOrEqual(AIRE_LISTA - 1e-9);
          // Un hilo lo baja hasta la planta, sin entrar en ella.
          expect(hilo.pos[1]).toBeGreaterThanOrEqual(tope - 1e-9);
          expect(hilo.pos[1] + escala3(hilo.escala)[1]).toBeCloseTo(r.pos[1], 6);
        }
      }
    }
    expect(rombos).toBeGreaterThan(0);
    expect(bajoDron).toBeGreaterThan(0);
  });

  it('el dron no echa la sombra del sol: la suya va redonda justo debajo, dentro del marco de su bandeja', () => {
    const e = escenaBahia(new Bay(INVERNADERO[0]));
    const dron = e.piezas.filter((p) => p.clave.startsWith('bot-'));
    for (const p of dron) expect(p.sombra, p.clave).toBe(false);
    const [x, , z] = dron.find((p) => p.clave === 'bot-cuerpo')!.pos;
    const sombra = dron.find((p) => p.clave === 'bot-sombra')!;
    expect([sombra.pos[0], sombra.pos[2]]).toEqual([x, z]);
    const marco = dron.filter((p) => p.clave.startsWith('bot-marco-'));
    expect(marco).toHaveLength(4);
    for (const m of marco) expect(Math.max(Math.abs(m.pos[0] - x), Math.abs(m.pos[2] - z))).toBeCloseTo(0.5, 6);
  });

  it('los brazos del dron salen de la cáscara del cuerpo: no corren escondidos justo bajo ella', () => {
    const e = escenaBahia(new Bay(INVERNADERO[0]));
    const cuerpo = e.piezas.find((p) => p.clave === 'bot-cuerpo')!;
    const radio = escala3(cuerpo.escala)[0] / 2;
    const brazos = e.piezas.filter((p) => p.clave.startsWith('bot-brazo-'));
    expect(brazos).toHaveLength(4);
    for (const b of brazos) {
      const adentro = Math.hypot(b.pos[0] - cuerpo.pos[0], b.pos[2] - cuerpo.pos[2]) - escala3(b.escala)[2] / 2;
      expect(adentro, b.clave).toBeGreaterThanOrEqual(radio - 0.02);
    }
  });

  it('el charco de riego queda centrado en su casilla y se achica al secarse', async () => {
    const def = INVERNADERO.find((p) => p.id === 'turno-de-riego')!;
    const { actions } = await runProgram(def, 'javascript', def.solution);
    const bay = new Bay(def);
    const vistos: number[] = [];
    for (const a of actions) {
      bay.act(a);
      for (const p of escenaBahia(bay).piezas.filter((q) => q.clave.endsWith('-agua'))) {
        const [, gx, gy] = p.clave.split('-').map(Number);
        const tierra = escenaBahia(bay).piezas.find((q) => q.clave === `c-${gx}-${gy}-tierra`)!;
        expect(p.pos[0]).toBeCloseTo(tierra.pos[0], 5);
        expect(p.pos[2]).toBeCloseTo(tierra.pos[2], 5);
        vistos.push(escala3(p.escala)[0]);
      }
    }
    expect(vistos.length).toBeGreaterThan(0);
    expect(new Set(vistos.map((v) => v.toFixed(3))).size).toBeGreaterThan(1);
  });

  it('el charco, con sus lóbulos, no se sale de la tierra de su casilla', async () => {
    const def = INVERNADERO.find((p) => p.id === 'turno-de-riego')!;
    const { actions } = await runProgram(def, 'javascript', def.solution);
    const bay = new Bay(def);
    let lobulos = 0;
    for (const a of actions) {
      bay.act(a);
      const piezas = escenaBahia(bay).piezas;
      for (const p of piezas.filter((q) => /-agua(-lobulo-\d+)?$/.test(q.clave))) {
        const [, gx, gy] = p.clave.split('-').map(Number);
        const tierra = piezas.find((q) => q.clave === `c-${gx}-${gy}-tierra`)!;
        const [ex, , ez] = escala3(p.escala);
        const [tx, , tz] = escala3(tierra.escala);
        expect(Math.abs(p.pos[0] - tierra.pos[0]) + ex / 2).toBeLessThanOrEqual(tx / 2);
        expect(Math.abs(p.pos[2] - tierra.pos[2]) + ez / 2).toBeLessThanOrEqual(tz / 2);
        if (p.clave.includes('lobulo')) lobulos++;
      }
    }
    expect(lobulos).toBeGreaterThan(0);
  });

  it('el muelle es una H azul en la tierra de su casilla, con esquineros en el borde que ninguna planta tapa', () => {
    for (const def of INVERNADERO) {
      const bay = new Bay(def);
      const piezas = escenaBahia(bay).piezas;
      const esquineros = piezas.filter((p) => p.clave.startsWith('muelle-esquina-'));
      expect(esquineros).toHaveLength(8);
      const [cx, , cz] = celda(def.start.x, def.start.y, bay.width, bay.height);
      const tierra0 = piezas.find((p) => p.clave === `c-${def.start.x}-${def.start.y}-tierra`)!;
      const bandeja = piezas.find((p) => p.clave === `c-${def.start.x}-${def.start.y}-bandeja` || p.clave === `c-${def.start.x}-${def.start.y}-borde`)!;
      const [mitadTierra, mitadBandeja] = [escala3(tierra0.escala)[0] / 2, escala3(bandeja.escala)[0] / 2];
      for (const e of esquineros) {
        const [ex, , ez] = escala3(e.escala);
        const [ax, az] = [Math.abs(e.pos[0] - cx), Math.abs(e.pos[2] - cz)];
        // Dentro de la bandeja, y a lo largo del borde: fuera de la tierra, donde crece la planta.
        expect(ax + ex / 2).toBeLessThanOrEqual(mitadBandeja + 1e-9);
        expect(az + ez / 2).toBeLessThanOrEqual(mitadBandeja + 1e-9);
        expect(Math.max(ax - ex / 2, az - ez / 2)).toBeGreaterThanOrEqual(mitadTierra);
      }
      const muelle = piezas.filter((p) => p.clave.startsWith('muelle') && !p.clave.startsWith('muelle-esquina-'));
      expect(muelle).toHaveLength(3);
      const [x, , z] = celda(def.start.x, def.start.y, bay.width, bay.height);
      const tierra = piezas.find((p) => p.clave === `c-${def.start.x}-${def.start.y}-tierra`)!;
      for (const p of muelle) {
        expect(p.malla).toBe('caja');
        const [ex, , ez] = escala3(p.escala);
        expect(Math.abs(p.pos[0] - x) + ex / 2).toBeLessThanOrEqual(0.4);
        expect(Math.abs(p.pos[2] - z) + ez / 2).toBeLessThanOrEqual(0.4);
        // Apoyada en la tierra, sin hundirse en ella.
        expect(p.pos[1]).toBeCloseTo(tierra.pos[1] + escala3(tierra.escala)[1], 5);
      }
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

  it('la puerta de la bodega sale del muro lo bastante para no confundirse con él, sin despegarse', () => {
    let bodegas = 0;
    for (const def of FABRICA) {
      const e = escenaFabrica(new Factory(def));
      for (const bodega of e.piezas.filter((p) => p.clave.endsWith('-bodega'))) {
        const puerta = e.piezas.find((p) => p.clave === bodega.clave.replace(/-bodega$/, '-puerta'))!;
        const [bx, , bz] = escala3(bodega.escala);
        const [px, , pz] = escala3(puerta.escala);
        const dx = Math.abs(puerta.pos[0] - bodega.pos[0]);
        const dz = Math.abs(puerta.pos[2] - bodega.pos[2]);
        // Por el eje de la puerta: cuánto sobresale su cara de afuera y dónde queda la de adentro.
        const [d, grueso, mitad] = dx > dz ? [dx, px, bx / 2] : [dz, pz, bz / 2];
        expect(d + grueso / 2 - mitad, puerta.clave).toBeGreaterThanOrEqual(0.025);
        expect(d - grueso / 2, puerta.clave).toBeLessThanOrEqual(mitad);
        bodegas++;
      }
    }
    expect(bodegas).toBeGreaterThan(0);
  });

  it('la pieza que se consume una máquina se ve entrando por su boca un tic, y después ya no', async () => {
    const def = FABRICA.find((p) => p.id === 'el-primer-horno')!;
    const { layout } = await runFactoryProgram(def, 'javascript', def.solution);
    const f = buildFactory(def, layout);
    let antes = new Set(f.items().map((it) => it.id));
    escenaFabrica(f);
    let entradas = 0;
    let recienIdas: number[] = [];
    for (let k = 0; k < 60 && f.step() === 'running'; k++) {
      const ahora = new Set(f.items().map((it) => it.id));
      const claves = new Set(escenaFabrica(f).piezas.map((p) => p.clave));
      // Las que entraron el tic anterior ya no están.
      for (const id of recienIdas) expect(claves.has(`pieza-${id}`), `la pieza ${id} en el tic ${f.tick}`).toBe(false);
      recienIdas = [...antes].filter((id) => !ahora.has(id));
      for (const id of recienIdas) {
        expect(claves.has(`pieza-${id}`), `la pieza ${id} en el tic ${f.tick}`).toBe(true);
        entradas++;
      }
      // Volver a dibujar el mismo tic no cambia nada.
      expect(new Set(escenaFabrica(f).piezas.map((p) => p.clave))).toEqual(claves);
      antes = ahora;
    }
    expect(entradas).toBeGreaterThan(0);
  });

  it('la mezcladora muestra sobre su tapa lo que ya tiene cargado, lo que le falta y lo que está mezclando', async () => {
    let vistas = 0;
    for (const def of FABRICA) {
      const { layout } = await runFactoryProgram(def, 'javascript', def.solution);
      const f = buildFactory(def, layout);
      for (let k = 0; k < 60 && f.step() === 'running'; k++) {
        const e = escenaFabrica(f);
        for (let gy = 0; gy < f.height; gy++) {
          for (let gx = 0; gx < f.width; gx++) {
            const b = f.building(gx, gy);
            if (b?.kind !== 'mixer') continue;
            const estado = f.machineState(gx, gy)!;
            const clave = `m-${gx}-${gy}`;
            const mezcla = e.piezas.find((p) => p.clave.endsWith(`${gx}-${gy}-mezcla`));
            const cargas = e.piezas.filter((p) => p.clave.includes(`${gx}-${gy}-carga-`));
            const receta = recipeOf(b)!;
            // La que está mezclando, girando; las casillas de la receta, siempre (nada se encoge hasta ser una mota).
            if (estado.making) expect(mezcla?.malla, clave).toBe(FORMA[estado.making].malla);
            else expect(mezcla).toBeUndefined();
            expect(cargas).toHaveLength(receta.inputs.length);
            // A todo color y encendida la que ya tiene (y las dos en el tic en que empieza a mezclar); la que le
            // falta, una silueta oscura.
            const recien = estado.making !== null && estado.busy === receta.time;
            for (const c of cargas) {
              const item = c.clave.split('-carga-')[1] as keyof typeof FORMA;
              const tiene = recien || estado.inputs.includes(item);
              expect(c.color, `${clave} ${item}`).toBe(tiene ? FORMA[item].color : SILUETA);
              expect(c.brillo! > 0, `${clave} ${item}`).toBe(tiene);
            }
            vistas++;
          }
        }
      }
    }
    expect(vistas).toBeGreaterThan(0);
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
    expect(color('baldosa-3')).toBe(ERROR);
    expect(color('baldosa-4')).toBe('vim-line');
    // El espacio se ve como una barra espaciadora al centro de su baldosa, para que no parezca una letra que falta.
    const espacio = e.piezas.find((p) => p.clave === 'letra-4')!;
    expect(espacio.malla).toBe('caja');
    expect(espacio.glifo).toBeUndefined();
    expect(espacio.pos).toEqual(e.piezas.find((p) => p.clave === 'baldosa-4')!.pos.map((v, k) => (k === 1 ? 0.12 : v)));
    expect(e.piezas.find((p) => p.clave === 'letra-5')?.glifo).toBe('m');
    expect(e.efectos?.map((ef) => ef.clave)).toEqual(['error-1-2']);
    const sinError = escenaCarrera({ text, pos: 3, ghostAt: 5, lastError: false, errors: 0, vuelta: 1 });
    expect(sinError.piezas.find((p) => p.clave === 'baldosa-3')?.color).toBe('vim-blue');
    expect(sinError.efectos).toEqual([]);
  });

  it.each(GHOST_PUZZLES.map((p) => [p.id, p] as const))('%s: ni tú ni el fantasma tapan las letras que vienen', (_id, p) => {
    const largo = p.text.length;
    for (let pos = 0; pos <= largo; pos += 3) {
      for (const ventaja of [-4, 0, 2, 6]) {
        const ghostAt = Math.max(0, Math.min(largo, pos + ventaja));
        const e = escenaCarrera({ text: p.text, pos, ghostAt, lastError: false, errors: 0, vuelta: 0 });
        const letras = e.piezas
          .filter((q) => q.clave.startsWith('letra-') && Number(q.clave.slice(6)) >= pos && Number(q.clave.slice(6)) < pos + 10)
          // El centro y los dos bordes de cada letra: tapar media letra ya la hace ilegible.
          .flatMap((q) => [-0.3, 0, 0.3].map((dx) => ({ nombre: `${q.clave} (${dx})`, punto: [q.pos[0] + dx, q.pos[1] + 0.01, q.pos[2]] as const })));
        expect(tapados(e, letras), `en ${pos}, el fantasma en ${ghostAt}`).toEqual([]);
        expect(tapados(e, letras, 4 / 3.4)).toEqual([]);
      }
    }
  });

  it('un salto de línea se ve como ↵', () => {
    const e = escenaCarrera({ text: 'a\nb', pos: 0, ghostAt: 0, lastError: false, errors: 0, vuelta: 0 });
    expect(e.piezas.find((p) => p.clave === 'letra-1')?.glifo).toBe('↵');
  });

  it('el fantasma tiene ojos que miran a la cámara y flotan con él', () => {
    const e = escenaCarrera({ text: 'hola mundo', pos: 2, ghostAt: 4, lastError: false, errors: 0, vuelta: 0 });
    const fantasma = e.piezas.find((p) => p.clave === 'fantasma')!;
    const ojos = e.piezas.filter((p) => p.clave.startsWith('fantasma-'));
    expect(ojos).toHaveLength(4);
    for (const ojo of ojos) {
      // La misma animación y la misma fase que el cuerpo: si no, se le despegan al flotar.
      expect(ojo.anim).toBe(fantasma.anim);
      expect(ojo.grupo).toBe('fantasma');
      // Del lado de la cámara (más +z que el centro del fantasma) y en la cara, no en el faldón.
      expect(ojo.pos[2]).toBeGreaterThan(fantasma.pos[2] + 0.2);
      expect(ojo.pos[1]).toBeGreaterThan(fantasma.pos[1] + 0.4);
    }
  });

  it('la meta: los postes nacen en las puntas de la franja y el letrero va de poste a poste', () => {
    const text = 'hola';
    const e = escenaCarrera({ text, pos: 4, ghostAt: 3, lastError: false, errors: 0, vuelta: 0 });
    const pieza = (clave: string) => e.piezas.find((p) => p.clave === clave)!;
    const franja = pieza('meta-franja');
    const [a, b] = [pieza('meta-poste--1'), pieza('meta-poste-1')];
    const entrePostes = Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]);
    expect(entrePostes).toBeCloseTo(escala3(franja.escala)[0], 5);
    // El centro de la franja, entre los dos postes (antes quedaba corrida hacia un lado).
    expect((a.pos[0] + b.pos[0]) / 2).toBeCloseTo(franja.pos[0], 5);
    expect((a.pos[2] + b.pos[2]) / 2).toBeCloseTo(franja.pos[2], 5);
    expect(escala3(pieza('meta-arco').escala)[0]).toBeGreaterThanOrEqual(entrePostes);
    // A cuadros también arriba: un travesaño liso se leía como un arco de fútbol.
    expect(e.piezas.filter((p) => p.clave.startsWith('meta-bandera-')).length).toBeGreaterThanOrEqual(10);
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
