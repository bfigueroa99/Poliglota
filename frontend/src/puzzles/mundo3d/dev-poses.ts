// Las poses fijas del banco de pruebas (dev.ts): cada puzzle en un estado que muestra lo suyo, siempre igual (sin azar),
// para que las capturas de una iteración se comparen con las de la anterior. `paso` arma la escena k de una
// reproducción, para la secuencia y el recorrido. Las del Invernadero y la Fábrica corren antes la solución de
// referencia (en JavaScript), así que se cargan con `cargarPoses`.

import { buildFactory } from '../fabrica/layout';
import { escenaFabrica } from '../fabrica/escena3d';
import { FABRICA } from '../fabrica/puzzles';
import { runFactoryProgram } from '../fabrica/run';
import { escenaCarrera } from '../fantasma/escena3d';
import { GHOST_PUZZLES } from '../fantasma/puzzles';
import { escenaBahia } from '../invernadero/escena3d';
import { INVERNADERO } from '../invernadero/puzzles';
import { runProgram } from '../invernadero/run';
import { Bay, type Action } from '../invernadero/sim';
import { LABERINTOS } from '../laberinto/data';
import { escenaLaberinto } from '../laberinto/escena3d';
import { parseMaze, press, startRun, type Run } from '../laberinto/logic';
import type { Escena } from './escena';

export interface Pose {
  nombre: string;
  escena: () => Escena;
  orbita?: [number, number];
  zoom?: number;
  paso?: (k: number) => Escena;
}

/** El laberinto después de jugar esas teclas. */
function laberinto(id: string, teclas: string): { escena: Escena; run: Run } {
  const def = LABERINTOS.find((l) => l.id === id)!;
  const maze = parseMaze(def);
  let run = startRun(maze);
  for (const k of teclas) run = press(maze, def.allowed, run, k).run;
  return { escena: escenaLaberinto({ maze, run, choque: null, vuelta: 0 }), run };
}

const solucion = (id: string) => LABERINTOS.find((l) => l.id === id)!.solution;

/** La bahía después de las primeras `n` acciones de la solución. */
function bahia(id: string, acciones: Action[], n: number): Escena {
  const bay = new Bay(INVERNADERO.find((p) => p.id === id)!);
  for (const a of acciones.slice(0, n)) bay.act(a);
  return escenaBahia(bay, 120);
}

/** La fábrica de la solución, después de `n` pasos. */
function fabrica(id: string, layout: Awaited<ReturnType<typeof runFactoryProgram>>['layout'], n: number): Escena {
  const f = buildFactory(FABRICA.find((p) => p.id === id)!, layout);
  for (let k = 0; k < n && f.step() === 'running'; k++);
  return escenaFabrica(f, 120);
}

/**
 * La reproducción de una fábrica, paso a paso, con una sola fábrica que avanza (como en la app): así la escena ve
 * el tic anterior y muestra las piezas que entran a las máquinas. Si se pide un paso anterior, vuelve a empezar.
 */
function enMarcha(id: string, layout: Awaited<ReturnType<typeof runFactoryProgram>>['layout']): (k: number) => Escena {
  const def = FABRICA.find((p) => p.id === id)!;
  let f = buildFactory(def, layout);
  return (k) => {
    const n = k % 60;
    if (n < f.tick || f.status !== 'running') f = buildFactory(def, layout);
    while (f.tick < n && f.step() === 'running');
    return escenaFabrica(f, 120);
  };
}

/** La carrera con `pos` caracteres escritos y el fantasma un poco adelante. */
function carrera(id: string, pos: number, error = false): Escena {
  const { text } = GHOST_PUZZLES.find((p) => p.id === id)!;
  const p = Math.min(pos, text.length);
  return escenaCarrera({ text, pos: p, ghostAt: Math.min(text.length, Math.round(p * 1.15) + 2), lastError: error, errors: error ? 1 : 0, vuelta: 0 });
}

const LABERINTO: Pose[] = [
  {
    nombre: 'laberinto al comenzar',
    escena: () => laberinto('primeros-pasos', '').escena,
  },
  {
    nombre: 'laberinto a mitad, con monedas recogidas',
    escena: () => laberinto('cuenta-los-pasos', solucion('cuenta-los-pasos').slice(0, 6)).escena,
    paso: (k) => {
      const s = solucion('cuenta-los-pasos');
      return laberinto('cuenta-los-pasos', s.slice(0, k % (s.length + 1))).escena;
    },
  },
  {
    nombre: 'laberinto de cerca',
    escena: () => laberinto('primeros-pasos', 'jjkkll').escena,
    orbita: [0.45, -0.1],
    zoom: 1.35,
  },
];

const FANTASMA: Pose[] = [
  {
    nombre: 'carrera del fantasma a mitad',
    escena: () => carrera('haiku-del-bug', 14),
    paso: (k) => carrera('haiku-del-bug', k % 60),
  },
  {
    nombre: 'carrera con un error, cerca de la meta',
    escena: () => carrera('pato-de-goma', GHOST_PUZZLES.find((p) => p.id === 'pato-de-goma')!.text.length - 6, true),
  },
];

/** Todas las poses: las que necesitan correr una solución, ya corrida. */
export async function cargarPoses(): Promise<Pose[]> {
  const bahiaResuelta = (id: string) => {
    const def = INVERNADERO.find((p) => p.id === id)!;
    return runProgram(def, 'javascript', def.solution);
  };
  const fabricaResuelta = (id: string) => {
    const def = FABRICA.find((p) => p.id === id)!;
    return runFactoryProgram(def, 'javascript', def.solution);
  };
  const riego = await bahiaResuelta('turno-de-riego');
  const plagas = await bahiaResuelta('plaga-en-la-bahia');
  const hongos = await bahiaResuelta('hongos-a-la-sombra');
  // El momento de la reproducción con más casillas regadas: es la pose del riego.
  let masMojada = 0;
  let mojadas = -1;
  const bay = new Bay(INVERNADERO.find((p) => p.id === 'turno-de-riego')!);
  riego.actions.forEach((a, k) => {
    bay.act(a);
    const n = bay.cells.filter((c) => c.water > 0).length;
    if (n > mojadas) [mojadas, masMojada] = [n, k + 1];
  });
  // En la de plagas, el primer momento en que el dron va cerca del centro y todavía hay plaga: en el muelle, en la
  // esquina del fondo, era lo más chico de la imagen.
  let cercaDelCentro = 1;
  const conPlaga = new Bay(INVERNADERO.find((p) => p.id === 'plaga-en-la-bahia')!);
  for (let k = 0; k < plagas.actions.length; k++) {
    conPlaga.act(plagas.actions[k]);
    const [cx, cy] = [(conPlaga.width - 1) / 2, (conPlaga.height - 1) / 2];
    if (Math.abs(conPlaga.x - cx) + Math.abs(conPlaga.y - cy) <= 1 && conPlaga.cells.some((c) => c.pest)) {
      cercaDelCentro = k + 1;
      break;
    }
  }
  const aleacion = await fabricaResuelta('aleacion');
  const montaje = await fabricaResuelta('linea-de-montaje');
  const INVERNADERO_POSES: Pose[] = [
    {
      nombre: 'invernadero con riego, a mitad',
      escena: () => bahia('turno-de-riego', riego.actions, masMojada),
      paso: (k) => bahia('turno-de-riego', riego.actions, k % (riego.actions.length + 1)),
      zoom: 1.3,
    },
    {
      nombre: 'invernadero con plagas',
      escena: () => bahia('plaga-en-la-bahia', plagas.actions, cercaDelCentro),
    },
    {
      nombre: 'invernadero de hongos y lechugas',
      escena: () => bahia('hongos-a-la-sombra', hongos.actions, Math.floor(hongos.actions.length * 0.6)),
    },
  ];
  const FABRICA_POSES: Pose[] = [
    {
      nombre: 'fábrica de aleación en marcha',
      escena: () => fabrica('aleacion', aleacion.layout, 14),
      paso: enMarcha('aleacion', aleacion.layout),
    },
    {
      nombre: 'línea de montaje en marcha',
      escena: () => fabrica('linea-de-montaje', montaje.layout, 24),
    },
    {
      nombre: 'fábrica de cerca',
      escena: () => fabrica('aleacion', aleacion.layout, 20),
      orbita: [-0.5, -0.15],
      zoom: 1.5,
    },
  ];
  return [...LABERINTO, ...INVERNADERO_POSES, ...FABRICA_POSES, ...FANTASMA];
}
