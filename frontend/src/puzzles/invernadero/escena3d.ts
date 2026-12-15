// La bahía de cultivo en 3D: bandejas de metal con tierra, camas de sombra hundidas para los hongos, pilares que son
// postes de luz, el agua como una lámina que brilla, las plantas que crecen de brote a maduras (con un rombo que
// gira encima cuando están listas), la plaga como bichos rosados y el bot como un dron que vuela sobre las bandejas
// mirando hacia donde fue. Es una función pura de la bahía: la reproducción solo vuelve a llamarla en cada paso.

import { celda, type Efecto, type Escena, type Pieza } from '../mundo3d/escena';
import { GROW, type Bay, type Cell, type Dir } from './sim';

const ALTO_BANDEJA = 0.2;
const ALTO_SOMBRA = 0.12;
/** A qué altura vuela el dron: alto para no tapar la planta de su casilla. */
export const VUELO = 0.66;
export const ALTO_PILAR = 0.92;

const GIRO: Record<Dir, number> = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 };
const PASO: Record<Dir, [number, number]> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };

// Cada bahía (una corrida) tiene su número: los efectos de una corrida nueva se vuelven a ver.
const corridas = new WeakMap<Bay, number>();
let siguiente = 1;
function corrida(bay: Bay): number {
  let n = corridas.get(bay);
  if (n === undefined) {
    n = siguiente++;
    corridas.set(bay, n);
  }
  return n;
}

/** Hacia dónde mira el bot: hacia donde se movió la última vez (al comienzo, hacia la cámara). */
export function mirandoA(bay: Bay): Dir {
  for (let i = bay.actions.length - 1; i >= 0; i--) {
    const a = bay.actions[i];
    if (a.kind === 'move') return a.dir;
  }
  return 'south';
}

/** Lo alto de lo que está sobre el piso de una casilla: la tierra de una bandeja o la de una cama de sombra. */
function suelo(cell: Cell): number {
  return cell.floor === 'dark' ? ALTO_SOMBRA : ALTO_BANDEJA;
}

function planta(piezas: Pieza[], clave: string, cell: Cell, x: number, y: number, z: number) {
  if (!cell.crop) return;
  const progreso = Math.min(1, cell.age / GROW[cell.crop]);
  const madura = progreso >= 1 && !cell.pest;
  const s = 0.38 + 0.62 * progreso;
  const base = `${clave}-${cell.crop}`;
  // La plaga apaga el color: la planta se ve enferma, además de los bichos.
  const tono = cell.pest ? 0.5 : madura ? 1.1 : 0.8;
  const brillo = madura ? 0.22 : 0;
  if (cell.crop === 'lettuce') {
    // Una roseta: hojas aplanadas alrededor de un cogollo.
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.4;
      piezas.push({
        clave: `${base}-hoja-${k}`,
        malla: 'esfera',
        pos: [x + Math.cos(a) * 0.13 * s, y, z + Math.sin(a) * 0.13 * s],
        escala: [0.3 * s, 0.2 * s, 0.3 * s],
        color: 'vim-green',
        tono: tono * 0.8,
        brillo,
        anim: 'mece',
      });
    }
    piezas.push({ clave: `${base}-cogollo`, malla: 'esfera', pos: [x, y + 0.02, z], escala: [0.26 * s, 0.26 * s, 0.26 * s], color: 'vim-green', tono, brillo });
  } else if (cell.crop === 'tomato') {
    // Una mata: tallo, follaje y tomates que aparecen al crecer y se ponen rojos al madurar.
    piezas.push({ clave: `${base}-tallo`, malla: 'cilindro', pos: [x, y, z], escala: [0.06, 0.46 * s, 0.06], color: 'vim-green', tono: tono * 0.5 });
    piezas.push({ clave: `${base}-follaje`, malla: 'esfera', pos: [x, y + 0.24 * s, z], escala: [0.42 * s, 0.3 * s, 0.42 * s], color: 'vim-green', tono: tono * 0.6, brillo: brillo * 0.5, anim: 'mece' });
    const frutos = progreso < 0.35 ? 0 : progreso < 0.7 ? 2 : 3;
    for (let k = 0; k < frutos; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.9;
      piezas.push({
        clave: `${base}-tomate-${k}`,
        malla: 'esfera',
        pos: [x + Math.cos(a) * 0.16 * s, y + 0.2 * s, z + Math.sin(a) * 0.16 * s],
        escala: 0.15 + 0.05 * progreso,
        color: madura ? 'vim-red' : 'vim-amber',
        tono: cell.pest ? 0.5 : 1,
        brillo: madura ? 0.3 : 0.05,
      });
    }
  } else {
    // Un hongo: pie claro y sombrero ancho.
    piezas.push({ clave: `${base}-pie`, malla: 'cilindro', pos: [x, y, z], escala: [0.13 * s, 0.26 * s, 0.13 * s], color: 'vim-fg', tono: tono * 0.75 });
    piezas.push({ clave: `${base}-sombrero`, malla: 'esfera', pos: [x, y + 0.17 * s, z], escala: [0.44 * s, 0.24 * s, 0.44 * s], color: 'vim-amber', tono: tono * 0.85, brillo });
  }
  if (madura) {
    // Lista para cosechar: un rombo que gira encima, como el brillo del tablero en 2D.
    piezas.push({ clave: `${base}-lista`, malla: 'diamante', pos: [x, y + 0.5, z], escala: [0.13, 0.18, 0.13], color: 'vim-yellow', brillo: 0.9, anim: 'gira', sombra: false });
  }
  if (cell.pest) {
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.3;
      piezas.push({
        clave: `${base}-plaga-${k}`,
        malla: 'esfera',
        pos: [x + Math.cos(a) * 0.24, y + 0.06 + (k % 2) * 0.14, z + Math.sin(a) * 0.24],
        escala: 0.09,
        color: 'vim-rose',
        brillo: 0.7,
        anim: 'flota',
      });
    }
  }
}

/** La bahía en 3D; `pasoMs` es cuánto dura cada paso de la reproducción (lo que tarda el dron de una casilla a otra). */
export function escenaBahia(bay: Bay, pasoMs?: number): Escena {
  const { width: ancho, height: fondo } = bay;
  const piezas: Pieza[] = [];
  const efectos: Efecto[] = [];
  const riego = Boolean(bay.def.rules?.water);

  piezas.push({ clave: 'suelo', malla: 'plano', pos: [0, -0.002, 0], escala: [ancho + 60, 1, fondo + 60], color: 'vim-bg', tono: 0.9, material: 'suelo' });

  for (let gy = 0; gy < fondo; gy++) {
    for (let gx = 0; gx < ancho; gx++) {
      const cell = bay.at(gx, gy)!;
      const [x, , z] = celda(gx, gy, ancho, fondo);
      const clave = `c-${gx}-${gy}`;
      if (cell.floor === 'pillar') {
        // Un poste de luz: base, columna y una lámpara verde arriba.
        piezas.push({ clave: `${clave}-base`, malla: 'caja', pos: [x, 0, z], escala: [0.78, 0.1, 0.78], color: 'vim-wall', tono: 1.2 });
        piezas.push({ clave: `${clave}-pilar`, malla: 'cilindro', pos: [x, 0.1, z], escala: [0.42, ALTO_PILAR - 0.16, 0.42], color: 'vim-edge', tono: 0.9, solido: true });
        piezas.push({ clave: `${clave}-lampara`, malla: 'cilindro', pos: [x, ALTO_PILAR - 0.06, z], escala: [0.5, 0.08, 0.5], color: 'vim-green', brillo: 0.8 });
        continue;
      }
      if (cell.floor === 'dark') {
        // La cama de sombra: más baja, de tierra violácea y con un borde oscuro.
        piezas.push({ clave: `${clave}-borde`, malla: 'caja', pos: [x, 0, z], escala: [0.95, ALTO_SOMBRA, 0.95], color: 'vim-bar', tono: 1.4 });
        piezas.push({ clave: `${clave}-tierra`, malla: 'caja', pos: [x, 0, z], escala: [0.8, ALTO_SOMBRA + 0.015, 0.8], color: '#2d2338', tono: 1 });
      } else {
        piezas.push({ clave: `${clave}-bandeja`, malla: 'caja', pos: [x, 0, z], escala: [0.95, ALTO_BANDEJA, 0.95], color: 'vim-wall', tono: 1.25 });
        piezas.push({ clave: `${clave}-tierra`, malla: 'caja', pos: [x, 0, z], escala: [0.8, ALTO_BANDEJA + 0.015, 0.8], color: '#3a2a20', tono: 1 });
      }
      const piso = suelo(cell) + 0.015;
      if (riego && cell.water > 0) {
        // La lámina de agua cubre la tierra según cuánto riego le queda, como la barra del tablero en 2D.
        const f = Math.min(1, cell.water * 0.2);
        piezas.push({
          clave: `${clave}-agua`,
          malla: 'caja',
          pos: [x - 0.4 + 0.4 * f, piso - 0.008, z],
          escala: [0.8 * f, 0.02, 0.8],
          color: 'vim-blue',
          tono: 0.55,
          brillo: 0.25,
          material: 'agua',
          sombra: false,
        });
      }
      planta(piezas, clave, cell, x, piso, z);
    }
  }

  // El muelle: un aro azul acostado alrededor de la casilla donde el bot empieza y recarga el agua.
  const { x: mx, y: my } = bay.def.start;
  const [dx, , dz] = celda(mx, my, ancho, fondo);
  piezas.push({ clave: 'muelle', malla: 'anillo', pos: [dx, ALTO_BANDEJA + 0.02, dz + 0.5], escala: [1.02, 1.02, 0.5], inclina: -Math.PI / 2, color: 'vim-blue', brillo: 0.7, sombra: false });

  // El dron: cuerpo, visor con dos ojos, antena y su sombra de luz en el piso. Mira hacia donde se movió.
  const mira = mirandoA(bay);
  const g = GIRO[mira];
  const [bx, , bz] = celda(bay.x, bay.y, ancho, fondo);
  const rot = (ox: number, oz: number): [number, number] => [bx + ox * Math.cos(g) + oz * Math.sin(g), bz - ox * Math.sin(g) + oz * Math.cos(g)];
  const vivo = bay.status !== 'out';
  const partes: Pieza[] = [
    { clave: 'bot-cuerpo', malla: 'caja', pos: [bx, VUELO, bz], escala: [0.52, 0.3, 0.52], color: 'vim-fg', tono: 0.85 },
    { clave: 'bot-visor', malla: 'caja', pos: [...ins(rot(0, 0.24), VUELO + 0.08)], escala: [0.4, 0.15, 0.08], color: 'vim-bar', tono: 1.2 },
    { clave: 'bot-ojo-i', malla: 'esfera', pos: [...ins(rot(-0.09, 0.28), VUELO + 0.1)], escala: 0.08, color: vivo ? 'vim-green' : 'vim-red', brillo: 1.2 },
    { clave: 'bot-ojo-d', malla: 'esfera', pos: [...ins(rot(0.09, 0.28), VUELO + 0.1)], escala: 0.08, color: vivo ? 'vim-green' : 'vim-red', brillo: 1.2 },
    { clave: 'bot-antena', malla: 'cilindro', pos: [bx, VUELO + 0.3, bz], escala: [0.03, 0.16, 0.03], color: 'vim-muted' },
    { clave: 'bot-luz', malla: 'esfera', pos: [bx, VUELO + 0.44, bz], escala: 0.09, color: 'vim-blue', brillo: 1.4 },
  ];
  for (const p of partes) piezas.push({ ...p, giro: g, anim: bay.status === 'won' ? 'flota' : undefined });

  // Lo que pasó en la última acción, una vez.
  const ultimo = bay.last;
  if (ultimo) {
    const n = `${corrida(bay)}-${bay.used}`;
    const aqui: [number, number, number] = [bx, ALTO_BANDEJA + 0.1, bz];
    if (ultimo.action.kind === 'harvest' && ultimo.reply.startsWith('ok')) efectos.push({ clave: `cosecha-${n}`, tipo: 'chispas', pos: aqui, color: 'vim-green' });
    else if (ultimo.action.kind === 'harvest' && ultimo.reply === 'pest') efectos.push({ clave: `plaga-${n}`, tipo: 'chispas', pos: aqui, color: 'vim-rose' });
    else if (ultimo.action.kind === 'harvest' && ultimo.reply === 'lost') efectos.push({ clave: `perdida-${n}`, tipo: 'choque', pos: aqui, color: 'vim-amber' });
    else if (ultimo.action.kind === 'water' && ultimo.reply === 'ok') efectos.push({ clave: `riego-${n}`, tipo: 'chispas', pos: aqui, color: 'vim-blue' });
    else if (ultimo.action.kind === 'move' && ultimo.reply === 'blocked') {
      const [px, pz] = PASO[ultimo.action.dir];
      const [cx, , cz] = celda(bay.x + px * 0.5, bay.y + pz * 0.5, ancho, fondo);
      efectos.push({ clave: `choque-${n}`, tipo: 'choque', pos: [cx, VUELO, cz], color: 'vim-red' });
    }
  }

  return { ancho, fondo, piezas, efectos, acento: 'vim-green', pasoMs };
}

const ins = ([x, z]: [number, number], y: number): [number, number, number] => [x, y, z];

/** Lo que tiene que verse desde la cámara: cada planta y el bot. Lo usan las pruebas. */
export function puntosBahia(bay: Bay): { nombre: string; punto: [number, number, number] }[] {
  const out: { nombre: string; punto: [number, number, number] }[] = [];
  for (let gy = 0; gy < bay.height; gy++) {
    for (let gx = 0; gx < bay.width; gx++) {
      const cell = bay.at(gx, gy)!;
      const [x, , z] = celda(gx, gy, bay.width, bay.height);
      if (cell.crop) out.push({ nombre: `la planta de x ${gx}, y ${gy}`, punto: [x, suelo(cell) + 0.2, z] });
    }
  }
  const [x, , z] = celda(bay.x, bay.y, bay.width, bay.height);
  out.push({ nombre: 'el bot', punto: [x, VUELO + 0.3, z] });
  return out;
}
