// La bahía de cultivo en 3D: bandejas de metal con tierra, camas de sombra hundidas para los hongos, pilares que son
// postes de luz, el riego como tierra mojada con un charco que se seca, las plantas que crecen de brote a maduras
// (cada cultivo con su forma, y un rombo que gira encima cuando están listas), la plaga como bichos magenta y el bot
// como un dron con hélices que vuela sobre las bandejas mirando hacia donde fue. Es una función pura de la bahía: la reproducción solo vuelve a llamarla en cada paso.

import { celda, type Efecto, type Escena, type Pieza } from '../mundo3d/escena';
import { GROW, type Bay, type Cell, type Dir } from './sim';

const ALTO_BANDEJA = 0.2;
const ALTO_SOMBRA = 0.12;
/** A qué altura vuela el dron: alto para no tapar la planta de su casilla. */
export const VUELO = 0.95;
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

/** El rojo de un tomate maduro: el `--vim-red` del tema es salmón y, con la luz fría, se leía como durazno. */
const ROJO_TOMATE = '#e8432f';
/** La plaga: un magenta saturado que no tiene ninguna planta, para que se vea de lejos. */
const MAGENTA_PLAGA = '#e13bd2';

function planta(piezas: Pieza[], clave: string, cell: Cell, x: number, y: number, z: number, bajoDron: boolean) {
  if (!cell.crop) return;
  const progreso = Math.min(1, cell.age / GROW[cell.crop]);
  const madura = progreso >= 1 && !cell.pest;
  const s = 0.38 + 0.62 * progreso;
  const base = `${clave}-${cell.crop}`;
  // La plaga enferma a la planta: amarillenta y apagada, además de los bichos.
  const verde = cell.pest ? 'vim-amber' : 'vim-green';
  const tono = cell.pest ? 0.45 : madura ? 1.1 : 0.8;
  const brillo = madura ? 0.22 : 0;
  let alto = 0.3 * s;
  if (cell.crop === 'lettuce') {
    // Una roseta baja y ancha: hojas aplanadas alrededor de un cogollo claro.
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.4;
      piezas.push({
        clave: `${base}-hoja-${k}`,
        malla: 'esfera',
        pos: [x + Math.cos(a) * 0.17 * s, y, z + Math.sin(a) * 0.17 * s],
        escala: [0.3 * s, 0.13 * s, 0.22 * s],
        giro: -a,
        color: verde,
        tono: tono * 0.75,
        brillo,
        anim: 'mece',
      });
    }
    piezas.push({ clave: `${base}-cogollo`, malla: 'esfera', pos: [x, y + 0.01, z], escala: [0.24 * s, 0.2 * s, 0.24 * s], color: verde, tono: tono * 1.25, brillo });
    alto = 0.2 * s;
  } else if (cell.crop === 'tomato') {
    // Una mata alta: tallo, follaje arriba y tomates colgando por fuera, que se ponen rojos al madurar.
    piezas.push({ clave: `${base}-tallo`, malla: 'cilindro', pos: [x, y, z], escala: [0.05, 0.5 * s, 0.05], color: verde, tono: tono * 0.5 });
    piezas.push({ clave: `${base}-follaje`, malla: 'esfera', pos: [x, y + 0.3 * s, z], escala: [0.34 * s, 0.26 * s, 0.34 * s], color: verde, tono: tono * 0.55, brillo: brillo * 0.5, anim: 'mece' });
    const frutos = progreso < 0.35 ? 0 : progreso < 0.7 ? 2 : 3;
    for (let k = 0; k < frutos; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.9;
      piezas.push({
        clave: `${base}-tomate-${k}`,
        malla: 'esfera',
        pos: [x + Math.cos(a) * 0.2 * s, y + 0.16 * s, z + Math.sin(a) * 0.2 * s],
        escala: 0.14 + 0.06 * progreso,
        color: madura ? ROJO_TOMATE : cell.pest ? 'vim-muted' : 'vim-amber',
        tono: cell.pest ? 0.5 : 1,
        brillo: madura ? 0.25 : 0.05,
      });
    }
    alto = 0.56 * s;
  } else {
    // Un hongo: pie claro bien visible y un sombrero café, chato y ancho, con pintas claras.
    piezas.push({ clave: `${base}-pie`, malla: 'cilindro', pos: [x, y, z], escala: [0.13 * s, 0.3 * s, 0.13 * s], color: 'vim-fg', tono: tono * 0.85 });
    piezas.push({ clave: `${base}-sombrero`, malla: 'esfera', pos: [x, y + 0.24 * s, z], escala: [0.48 * s, 0.17 * s, 0.48 * s], color: cell.pest ? 'vim-amber' : '#8a4d2c', tono: cell.pest ? 0.45 : 1, brillo });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      piezas.push({
        clave: `${base}-pinta-${k}`,
        malla: 'esfera',
        pos: [x + Math.cos(a) * 0.11 * s, y + 0.37 * s, z + Math.sin(a) * 0.11 * s],
        escala: 0.06 * s,
        color: 'vim-fg',
        tono: tono,
      });
    }
    alto = 0.41 * s;
  }
  if (madura && !bajoDron) {
    // Lista para cosechar: un rombo grande que gira encima de la planta, como el brillo del tablero en 2D. Donde
    // está el dron no va (lo atravesaría): el dron ya está ahí.
    piezas.push({ clave: `${base}-lista`, malla: 'diamante', pos: [x, y + alto + 0.1, z], escala: [0.22, 0.3, 0.22], color: 'vim-yellow', brillo: 1.1, anim: 'gira', sombra: false });
  }
  if (cell.pest) {
    // Tres bichos magenta posados en la planta (su sombra cae en ella): se ven antes que la planta.
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.3;
      piezas.push({
        clave: `${base}-plaga-${k}`,
        malla: 'esfera',
        pos: [x + Math.cos(a) * 0.17, y + alto * 0.75 + (k % 2) * 0.05, z + Math.sin(a) * 0.17],
        escala: [0.15, 0.12, 0.19],
        giro: a,
        color: MAGENTA_PLAGA,
        brillo: 0.55,
        anim: 'mece',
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
        piezas.push({ clave: `${clave}-tierra`, malla: 'caja', pos: [x, 0, z], escala: [0.8, ALTO_BANDEJA + 0.015, 0.8], color: '#3a2a20', tono: riego && cell.water > 0 ? 0.6 : 1 });
      }
      const piso = suelo(cell) + 0.015;
      if (riego && cell.water > 0) {
        // Tierra mojada: un charco centrado que se achica parejo a medida que se seca (como la barra del 2D).
        const f = 0.35 + 0.65 * Math.min(1, cell.water * 0.2);
        piezas.push({
          clave: `${clave}-agua`,
          malla: 'cilindro',
          pos: [x, piso - 0.006, z],
          escala: [0.74 * f, 0.012, 0.74 * f],
          color: 'vim-blue',
          tono: 0.6,
          brillo: 0.3,
          material: 'agua',
          sombra: false,
        });
      }
      planta(piezas, clave, cell, x, piso, z, gx === bay.x && gy === bay.y);
    }
  }

  // El muelle: un aro azul acostado alrededor de la casilla donde el bot empieza y recarga el agua.
  const { x: mx, y: my } = bay.def.start;
  const [dx, , dz] = celda(mx, my, ancho, fondo);
  piezas.push({ clave: 'muelle', malla: 'anillo', pos: [dx, ALTO_BANDEJA + 0.02, dz + 0.5], escala: [1.02, 1.02, 0.5], inclina: -Math.PI / 2, color: 'vim-blue', brillo: 0.7, sombra: false });

  // El dron: un cuerpo chato con visor y dos ojos, cuatro brazos con sus hélices y una luz arriba. Vuela alto (se ve
  // aire entre él y la bandeja) y mira hacia donde se movió.
  const mira = mirandoA(bay);
  const g = GIRO[mira];
  const [bx, , bz] = celda(bay.x, bay.y, ancho, fondo);
  const rot = (ox: number, oz: number): [number, number] => [bx + ox * Math.cos(g) + oz * Math.sin(g), bz - ox * Math.sin(g) + oz * Math.cos(g)];
  const vivo = bay.status !== 'out';
  const partes: Pieza[] = [
    { clave: 'bot-cuerpo', malla: 'esfera', pos: [bx, VUELO, bz], escala: [0.4, 0.2, 0.4], color: 'vim-fg', tono: 0.85 },
    { clave: 'bot-visor', malla: 'caja', pos: [...ins(rot(0, 0.17), VUELO + 0.04)], escala: [0.24, 0.1, 0.06], color: 'vim-bar', tono: 1.2 },
    { clave: 'bot-ojo-i', malla: 'esfera', pos: [...ins(rot(-0.05, 0.2), VUELO + 0.06)], escala: 0.06, color: vivo ? 'vim-green' : 'vim-red', brillo: 1.2 },
    { clave: 'bot-ojo-d', malla: 'esfera', pos: [...ins(rot(0.05, 0.2), VUELO + 0.06)], escala: 0.06, color: vivo ? 'vim-green' : 'vim-red', brillo: 1.2 },
    { clave: 'bot-luz', malla: 'esfera', pos: [bx, VUELO + 0.17, bz], escala: 0.07, color: 'vim-blue', brillo: 1.4 },
  ];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const [hx, hz] = rot(Math.cos(a) * 0.3, Math.sin(a) * 0.3);
    const [mx2, mz2] = rot(Math.cos(a) * 0.16, Math.sin(a) * 0.16);
    partes.push({ clave: `bot-brazo-${k}`, malla: 'caja', pos: [mx2, VUELO + 0.08, mz2], escala: [0.05, 0.04, 0.26], giro: g - a + Math.PI / 2, color: 'vim-muted', tono: 0.8 });
    partes.push({ clave: `bot-helice-${k}`, malla: 'cilindro', pos: [hx, VUELO + 0.11, hz], escala: [0.24, 0.015, 0.24], color: 'vim-muted', tono: 0.75, sombra: false });
  }
  for (const p of partes) piezas.push({ ...p, giro: p.giro ?? g, anim: bay.status === 'won' ? 'flota' : undefined });

  // Lo que pasó en la última acción, una vez.
  const ultimo = bay.last;
  if (ultimo) {
    const n = `${corrida(bay)}-${bay.used}`;
    const aqui: [number, number, number] = [bx, ALTO_BANDEJA + 0.1, bz];
    if (ultimo.action.kind === 'harvest' && ultimo.reply.startsWith('ok')) efectos.push({ clave: `cosecha-${n}`, tipo: 'chispas', pos: aqui, color: 'vim-green' });
    else if (ultimo.action.kind === 'harvest' && ultimo.reply === 'pest') efectos.push({ clave: `plaga-${n}`, tipo: 'chispas', pos: aqui, color: 'vim-rose' });
    else if (ultimo.action.kind === 'harvest' && ultimo.reply === 'lost') efectos.push({ clave: `perdida-${n}`, tipo: 'choque', pos: aqui, color: 'vim-amber' });
    else if (ultimo.action.kind === 'water' && ultimo.reply === 'ok') {
      // El riego cae del dron a la tierra de su casilla.
      const piso = suelo(bay.at(bay.x, bay.y)!) + 0.02;
      efectos.push({ clave: `riego-${n}`, tipo: 'gotas', pos: [bx, piso, bz], color: 'vim-blue' });
    }
    else if (ultimo.action.kind === 'move' && ultimo.reply === 'blocked') {
      const [px, pz] = PASO[ultimo.action.dir];
      const [cx, , cz] = celda(bay.x + px * 0.5, bay.y + pz * 0.5, ancho, fondo);
      efectos.push({ clave: `choque-${n}`, tipo: 'choque', pos: [cx, VUELO, cz], color: 'vim-red' });
    }
  }

  return { ancho, fondo, mundo: `bahia:${bay.def.rows.join('/')}`, piezas, efectos, acento: 'vim-green', pasoMs };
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
