// La bahía de cultivo en 3D: bandejas de metal con tierra, camas de sombra hundidas para los hongos, pilares que son
// postes de luz, el riego como tierra mojada con un charco que se seca, las plantas que crecen de brote a maduras
// (cada cultivo con su forma, y un rombo que gira encima cuando están listas), la plaga como bichos magenta y el bot
// como un dron con hélices que vuela sobre las bandejas mirando hacia donde fue. Es una función pura de la bahía: la reproducción solo vuelve a llamarla en cada paso.

import { celda, escala3, type Efecto, type Escena, type Pieza } from '../mundo3d/escena';
import { GROW, type Bay, type Cell, type Dir } from './sim';

const ALTO_BANDEJA = 0.2;
const ALTO_SOMBRA = 0.12;
/**
 * A qué altura vuela el dron: con aire sobre la planta más alta de su casilla, pero no tanto que en pantalla caiga
 * sobre la bandeja de atrás.
 */
export const VUELO = 1.05;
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
/** Si la planta de la casilla está lista para cosechar. */
function lista(cell: Cell): boolean {
  return Boolean(cell.crop) && !cell.pest && cell.age >= GROW[cell.crop!];
}

/** El diámetro del charco de una casilla regada: se achica parejo a medida que se seca. */
function diametroCharco(cell: Cell): number {
  return 0.74 * (0.35 + 0.65 * Math.min(1, cell.water * 0.2));
}

function suelo(cell: Cell): number {
  return cell.floor === 'dark' ? ALTO_SOMBRA : ALTO_BANDEJA;
}

/** El rojo de un tomate maduro: el `--vim-red` del tema es salmón y, con la luz fría, se leía como durazno. */
const ROJO_TOMATE = '#e8432f';
/** La plaga: un magenta saturado que no tiene ninguna planta, para que se vea de lejos. */
const MAGENTA_PLAGA = '#e13bd2';
const CABEZA_PLAGA = '#2a0b28';
const ALA_PLAGA = '#f4c4ee';
/** El muelle, azul saturado (el `--vim-blue` es tan claro que con brillo se ve blanco). */
const AZUL_MUELLE = '#2f86ff';
/** Dónde van los esquineros del muelle: sobre el borde de la bandeja, fuera de la tierra donde crece la planta. */
export const ESQUINA_MUELLE = 0.4375;
/** El agua: un azul verdoso apagado (saturada parecía una ficha de plástico), con los reflejos que le pone `agua`. */
const AGUA = '#1f5966';
/** La sombra del dron sobre el agua: oscurece lo que tiene debajo, suave hacia el borde. */
const SOMBRA_EN_AGUA = '#061518';
/** Los dos lóbulos que le quitan al charco la forma de disco: hacia qué lado y cuánto, en diámetros del charco. */
const LOBULOS: [number, number, number][] = [
  [0, 0.2, 0.62],
  [2.3, 0.21, 0.5],
];
/** Las gotas del riego: celeste agua, no blancas (blancas se confundían con los tomates sin madurar). */
const GOTAS = '#5fcbe0';
/** El rombo de «lista para cosechar». */
const ROMBO: [number, number, number] = [0.28, 0.34, 0.28];
/** Cuánto aire queda entre lo más alto de una planta lista y su rombo. */
export const AIRE_LISTA = 0.42;
/** El rombo de «lista para cosechar»: un amarillo saturado, que no se confunda con un tomate verde. */
export const AMARILLO_LISTA = '#ffd21f';
/** El borde de la bandeja de una planta lista: se enciende del amarillo del rombo, que así queda atado a su casilla. */
// Un ámbar más hondo y apagado que el rombo: del mismo amarillo, un rombo sobre la bandeja de atrás se fundía con su
// borde encendido.
export const BORDE_LISTA = { color: '#e39a12', tono: 0.6, brillo: 0.08 };
/** El de una planta con plaga, del magenta de los bichos: entre tantas listas, lo urgente no se pierde. */
export const BORDE_PLAGA = { color: MAGENTA_PLAGA, tono: 0.55, brillo: 0.15 };

/** El borde de la bandeja: encendido si su planta está lista o tiene plaga; si no, el de siempre. */
function borde(cell: Cell, deSiempre: { color: string; tono: number }): { color: string; tono: number; brillo?: number } {
  if (cell.pest) return BORDE_PLAGA;
  return lista(cell) ? BORDE_LISTA : deSiempre;
}
/** El follaje del tomate: matas de distinto tamaño y altura alrededor del tallo (x, alto, z y tamaño). */
const MATAS_TOMATE: readonly (readonly [number, number, number, number])[] = [
  [0, 0.28, 0, 0.26],
  [0.1, 0.2, 0.05, 0.2],
  [-0.1, 0.22, -0.04, 0.21],
  [0.02, 0.17, -0.11, 0.18],
  [-0.05, 0.33, 0.07, 0.16],
];
/** Las hojas de la lechuga: ángulo, distancia al centro, tamaño y capa (0 afuera, 1 adentro). */
const HOJAS_LECHUGA: readonly (readonly [number, number, number, number])[] = [
  [0.2, 0.16, 1.05, 0],
  [1.0, 0.17, 0.9, 0],
  [1.75, 0.15, 1.1, 0],
  [2.6, 0.17, 0.95, 0],
  [3.4, 0.16, 1.05, 0],
  [4.2, 0.17, 0.9, 0],
  [5.0, 0.15, 1.0, 0],
  [5.7, 0.16, 0.95, 0],
  [0.6, 0.07, 1.0, 1],
  [1.9, 0.08, 0.9, 1],
  [3.1, 0.07, 1.05, 1],
  [4.4, 0.08, 0.95, 1],
  [5.5, 0.07, 1.0, 1],
];
/**
 * La mata de hongos: dónde va cada uno (respecto del centro), hacia dónde se inclina (el giro lleva su +z a
 * (sen g, cos g): con g cerca de π, hacia atrás, lejos de la cámara) y cuánto, el alto del pie y el ancho del sombrero.
 */
const HONGOS: readonly (readonly [number, number, number, number, number, number])[] = [
  [0, -0.05, Math.PI, 0.3, 0.26, 0.42],
  [0.17, 0.13, Math.PI - 0.7, 0.5, 0.17, 0.24],
  [-0.16, 0.15, Math.PI + 0.8, 0.45, 0.14, 0.2],
];

/** Un punto de una pieza (relativo a su base) con su giro e inclinación, como los aplica el motor. */
function inclinado(lx: number, ly: number, lz: number, g: number, i: number): [number, number, number] {
  const [qy, qz] = [ly * Math.cos(i) - lz * Math.sin(i), ly * Math.sin(i) + lz * Math.cos(i)];
  return [lx * Math.cos(g) + qz * Math.sin(g), qy, -lx * Math.sin(g) + qz * Math.cos(g)];
}

/** Las pintas del sombrero del hongo: ángulo, distancia al centro y tamaño. */
const PINTAS: readonly (readonly [number, number, number])[] = [
  [0.5, 0.12, 0.07],
  [2.2, 0.15, 0.05],
  [3.4, 0.07, 0.045],
  [4.6, 0.14, 0.06],
  [5.6, 0.04, 0.035],
];

function planta(piezas: Pieza[], clave: string, cell: Cell, x: number, y: number, z: number, bajoDron: boolean) {
  if (!cell.crop) return;
  const progreso = Math.min(1, cell.age / GROW[cell.crop]);
  const madura = lista(cell);
  const s = 0.38 + 0.62 * progreso;
  const base = `${clave}-${cell.crop}`;
  // La plaga enferma a la planta: amarillenta (cada cultivo pasa sus verdes a ámbar) y apagada, además de los bichos.
  const tono = cell.pest ? 0.45 : madura ? 1.1 : 0.8;
  const brillo = madura ? 0.22 : 0;
  const desde = piezas.length;
  if (cell.crop === 'lettuce') {
    // Una lechuga: dos capas de hojas que se tocan, de tamaños distintos y abiertas hacia afuera como un cuenco, y un
    // corazón claro. Verdes de hoja, saturados: hojas iguales, separadas y de un solo menta parecían pétalos.
    const [afuera, adentro, corazon] = cell.pest ? ['vim-amber', 'vim-amber', 'vim-amber'] : ['#3a8f37', '#6cbf45', '#b9e070'];
    for (let k = 0; k < HOJAS_LECHUGA.length; k++) {
      const [a, r, t, capa] = HOJAS_LECHUGA[k];
      const fuera = capa === 0;
      // El giro lleva el +z de la hoja hacia afuera; inclinada hacia -x, su punta exterior sube.
      const g = Math.atan2(Math.cos(a), Math.sin(a));
      piezas.push({
        clave: `${base}-hoja-${k}`,
        malla: 'esfera',
        pos: [x + Math.cos(a) * r * s, y + (fuera ? 0.05 : 0.08) * s, z + Math.sin(a) * r * s],
        escala: fuera ? [0.24 * t * s, 0.07 * s, 0.32 * t * s] : [0.17 * t * s, 0.06 * s, 0.23 * t * s],
        giro: g,
        inclina: fuera ? -0.5 : -0.85,
        color: fuera ? afuera : adentro,
        tono: cell.pest ? tono * (fuera ? 0.7 : 0.9) : tono,
        brillo,
        anim: 'mece',
      });
    }
    piezas.push({ clave: `${base}-cogollo`, malla: 'esfera', pos: [x, y + 0.05 * s, z], escala: [0.15 * s, 0.13 * s, 0.15 * s], color: corazon, tono: cell.pest ? tono * 1.2 : tono, brillo });
  } else if (cell.crop === 'tomato') {
    // Una mata: tallo, un follaje de matas de distinto tamaño en dos verdes, hojas que salen hacia afuera abajo y
    // tomates chicos colgando por fuera, cada uno con su cáliz verde, que se ponen rojos al madurar (una esfera lisa
    // con frutos pegados parecía un modelo de moléculas).
    const [oscuro, claro] = cell.pest ? ['vim-amber', 'vim-amber'] : ['#2b6f2e', '#3f9a3a'];
    piezas.push({ clave: `${base}-tallo`, malla: 'cilindro', pos: [x, y, z], escala: [0.05, 0.4 * s, 0.05], color: oscuro, tono: tono * 0.8 });
    for (let k = 0; k < MATAS_TOMATE.length; k++) {
      const [ox, oy, oz, t] = MATAS_TOMATE[k];
      piezas.push({ clave: `${base}-follaje-${k}`, malla: 'esfera', pos: [x + ox * s, y + oy * s, z + oz * s], escala: [t * s, t * 0.85 * s, t * s], color: k % 2 ? claro : oscuro, tono, brillo: brillo * 0.5 });
    }
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.5;
      piezas.push({
        clave: `${base}-hoja-${k}`,
        malla: 'esfera',
        pos: [x + Math.cos(a) * 0.1 * s, y + 0.1 * s, z + Math.sin(a) * 0.1 * s],
        escala: [0.12 * s, 0.03 * s, 0.26 * s],
        giro: Math.atan2(Math.cos(a), Math.sin(a)),
        inclina: -0.3,
        color: oscuro,
        tono,
        brillo: brillo * 0.5,
      });
    }
    const frutos = progreso < 0.35 ? 0 : progreso < 0.7 ? 2 : 3;
    const r = 0.1 + 0.04 * progreso;
    for (let k = 0; k < frutos; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.9;
      const [fx, fy, fz] = [x + Math.cos(a) * 0.2 * s, y + (0.1 + 0.05 * (k % 2)) * s, z + Math.sin(a) * 0.2 * s];
      piezas.push({
        clave: `${base}-tomate-${k}`,
        malla: 'esfera',
        pos: [fx, fy, fz],
        escala: r,
        color: madura ? ROJO_TOMATE : cell.pest ? 'vim-muted' : 'vim-amber',
        tono: cell.pest ? 0.5 : 1,
        brillo: madura ? 0.25 : 0.05,
      });
      piezas.push({ clave: `${base}-caliz-${k}`, malla: 'esfera', pos: [fx, fy + r * 0.9, fz], escala: [r * 0.55, r * 0.2, r * 0.55], color: claro, tono });
    }
  } else {
    // Hongos: una mata de tres, inclinados hacia atrás y hacia los lados, para que desde la cámara alta se les vea el
    // pie y las laminillas claras bajo el sombrero (uno solo y derecho se veía como una bola café). El grande lleva
    // pintas claras de distinto tamaño (dos iguales parecerían ojos).
    for (let k = 0; k < HONGOS.length; k++) {
      const [ox, oz, g, inc, pie, ancho] = HONGOS[k];
      const b: [number, number, number] = [x + ox * s, y, z + oz * s];
      const en = (lx: number, ly: number, lz: number): [number, number, number] => {
        const [dx, dy, dz] = inclinado(lx, ly, lz, g, inc);
        return [b[0] + dx, b[1] + dy, b[2] + dz];
      };
      const [h, c, t] = [pie * s, ancho * s, ancho * 0.36 * s];
      const clave = `${base}-${k}`;
      const pose = { giro: g, inclina: inc };
      piezas.push({ ...pose, clave: `${clave}-pie`, malla: 'cilindro', pos: b, escala: [c * 0.28, h, c * 0.28], color: 'vim-fg', tono: tono * 0.85 });
      piezas.push({ ...pose, clave: `${clave}-laminillas`, malla: 'cilindro', pos: en(0, h - 0.03 * s, 0), escala: [c * 0.84, 0.022 * s, c * 0.84], color: '#d8c3a0', tono });
      const sombrero = en(0, h - 0.3 * t, 0);
      piezas.push({ ...pose, clave: `${clave}-sombrero`, malla: 'esfera', pos: sombrero, escala: [c, t, c], color: cell.pest ? 'vim-amber' : '#6b3a22', tono: cell.pest ? 0.45 : 1, brillo });
      if (k > 0) continue;
      for (let j = 0; j < PINTAS.length; j++) {
        const [a, r, tam] = PINTAS[j];
        const [pr, pt] = [r * (ancho / 0.48) * s, tam * (ancho / 0.48) * s];
        // Sobre la cara de arriba del sombrero, a esa distancia del centro.
        const arriba = h - 0.3 * t + t * (0.5 + 0.5 * Math.sqrt(Math.max(0, 1 - ((2 * pr) / c) ** 2))) - pt * 0.25;
        piezas.push({ ...pose, clave: `${clave}-pinta-${j}`, malla: 'esfera', pos: en(Math.cos(a) * pr, arriba, Math.sin(a) * pr), escala: [pt, pt * 0.5, pt], color: 'vim-fg', tono });
      }
    }
  }
  // Lo más alto de la planta, con lo que sube una pieza inclinada: ahí se posan los bichos y sobre eso flota el rombo.
  let alto = 0;
  for (let k = desde; k < piezas.length; k++) {
    const p = piezas[k];
    const [, ey, ez] = escala3(p.escala);
    const i = p.inclina ?? 0;
    alto = Math.max(alto, p.pos[1] - y + Math.max(ey, ey * Math.cos(i) + (ez / 2) * Math.abs(Math.sin(i))));
  }
  // Bajo el dron no lleva rombo: en la planta lo taparía el dron, y encima de él, desde la cámara alta, se le encimaba
  // como una bandera clavada. La luz del dron se enciende del mismo amarillo (y el borde de la bandeja sigue encendido).
  if (madura && !bajoDron) {
    // Lista para cosechar: un rombo grande que gira encima de la planta, como el brillo del tablero en 2D.
    // Va con aire de por medio sobre lo más alto de la planta (si no, desde la cámara alta se ve clavado en ella).
    // Tan alto, en pantalla cae sobre la bandeja de atrás: un hilo amarillo lo baja hasta su planta, y el borde
    // encendido de la bandeja lo ata a la suya.
    piezas.push({ clave: `${base}-lista`, malla: 'diamante', pos: [x, y + alto + AIRE_LISTA, z], escala: ROMBO, color: AMARILLO_LISTA, brillo: 0.8, anim: 'gira', sombra: false });
    // Fino: más grueso, desde arriba se leía como el mástil de una banderita.
    piezas.push({ clave: `${base}-hilo`, malla: 'cilindro', pos: [x, y + alto + 0.03, z], escala: [0.018, AIRE_LISTA - 0.03, 0.018], color: AMARILLO_LISTA, brillo: 0.5, sombra: false });
  }
  if (cell.pest) {
    // Tres bichos magenta posados en la planta, caminando a su alrededor: cuerpo, cabeza oscura adelante y dos alas
    // claras abiertas, para que se lean como insectos y no como pétalos. Se ven antes que la planta.
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.3;
      // El giro g lleva el +z de la pieza a (sen g, cos g): con g = -a el bicho mira en el sentido de la vuelta.
      const g = -a;
      const [fx, fz] = [-Math.sin(a), Math.cos(a)];
      const [lx, lz] = [Math.cos(a), Math.sin(a)];
      const [bx, by, bz] = [x + lx * 0.17, y + alto * 0.75 + (k % 2) * 0.05, z + lz * 0.17];
      const clave = `${base}-plaga-${k}`;
      piezas.push({ clave, malla: 'esfera', pos: [bx, by, bz], escala: [0.13, 0.11, 0.19], giro: g, color: MAGENTA_PLAGA, brillo: 0.6 });
      piezas.push({ clave: `${clave}-cabeza`, malla: 'esfera', pos: [bx + fx * 0.1, by + 0.015, bz + fz * 0.1], escala: 0.075, color: CABEZA_PLAGA });
      for (const lado of [-1, 1]) {
        piezas.push({
          clave: `${clave}-ala-${lado < 0 ? 'i' : 'd'}`,
          malla: 'esfera',
          pos: [bx + lx * lado * 0.055 - fx * 0.025, by + 0.06, bz + lz * lado * 0.055 - fz * 0.025],
          // Chicas y rosadas: blancas y grandes, el bicho se veía más blanco que magenta.
          escala: [0.07, 0.02, 0.12],
          giro: g - lado * 0.45,
          color: ALA_PLAGA,
          tono: 0.9,
          brillo: 0.15,
        });
      }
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
        piezas.push({ clave: `${clave}-borde`, malla: 'caja', pos: [x, 0, z], escala: [0.95, ALTO_SOMBRA, 0.95], ...borde(cell, { color: 'vim-bar', tono: 1.4 }) });
        piezas.push({ clave: `${clave}-tierra`, malla: 'caja', pos: [x, 0, z], escala: [0.8, ALTO_SOMBRA + 0.015, 0.8], color: '#2d2338', tono: 1 });
      } else {
        piezas.push({ clave: `${clave}-bandeja`, malla: 'caja', pos: [x, 0, z], escala: [0.95, ALTO_BANDEJA, 0.95], ...borde(cell, { color: 'vim-wall', tono: 1.25 }) });
        piezas.push({ clave: `${clave}-tierra`, malla: 'caja', pos: [x, 0, z], escala: [0.8, ALTO_BANDEJA + 0.015, 0.8], color: '#3a2a20', tono: riego && cell.water > 0 ? 0.6 : 1 });
      }
      const piso = suelo(cell) + 0.015;
      if (riego && cell.water > 0) {
        // Tierra mojada: un charco centrado que se achica parejo a medida que se seca (como la barra del 2D). Lleva dos
        // lóbulos, girados distinto en cada casilla, para que el borde no sea un círculo perfecto.
        const d = diametroCharco(cell);
        const agua = { malla: 'cilindro', color: AGUA, tono: 1, brillo: 0.04, material: 'agua', sombra: false } as const;
        piezas.push({ ...agua, clave: `${clave}-agua`, pos: [x, piso - 0.006, z], escala: [d, 0.012, d] });
        const giro = (gx * 2.1 + gy * 1.3) % (Math.PI * 2);
        LOBULOS.forEach(([a, r, e], k) => {
          const [lx, lz] = [Math.cos(giro + a) * r * d, Math.sin(giro + a) * r * d];
          // Cada lóbulo un poco más abajo que el disco y que el anterior: a la misma altura, donde se cruzaban, la
          // profundidad peleaba y dibujaba una línea punteada dentro del agua.
          piezas.push({ ...agua, clave: `${clave}-agua-lobulo-${k}`, pos: [x + lx, piso - 0.006 - 0.003 * (k + 1), z + lz], escala: [e * d, 0.012, e * d] });
        });
      }
      planta(piezas, clave, cell, x, piso, z, gx === bay.x && gy === bay.y);
    }
  }

  // El muelle, donde el bot empieza y recarga el agua: una H azul pintada en la tierra, como un helipuerto. Un aro se
  // confundía con el charco (redondo, azul y con la sombra del dron al medio).
  const { x: mx, y: my } = bay.def.start;
  const [dx, , dz] = celda(mx, my, ancho, fondo);
  const muelle = bay.at(mx, my);
  const yMuelle = (muelle && muelle.floor !== 'pillar' ? suelo(muelle) : ALTO_BANDEJA) + 0.015;
  // Con el dron encima, la H queda a la sombra de él (va pintada sobre la sombra redonda, que no la tapa).
  const tonoMuelle = bay.x === mx && bay.y === my ? 0.55 : 0.9;
  const trazos: [string, number, number, number, number][] = [
    // Grande, con las patas cerca del borde de la tierra: una planta crecida tapa el centro, no las puntas.
    ['i', -0.25, 0, 0.09, 0.62],
    ['d', 0.25, 0, 0.09, 0.62],
    ['m', 0, 0, 0.42, 0.09],
  ];
  for (const [k, ox, oz, ex, ez] of trazos) {
    piezas.push({ clave: `muelle-${k}`, malla: 'caja', pos: [dx + ox, yMuelle, dz + oz], escala: [ex, 0.012, ez], color: AZUL_MUELLE, tono: tonoMuelle, brillo: 0.2, sombra: false });
  }
  // Y cuatro esquineros azules encendidos sobre el borde, como las marcas de un helipuerto: una planta crecida tapa
  // la H, pero no el borde (unas luces redondas se perdían como puntitos).
  const [lado, grueso] = [0.22, 0.065];
  for (const [k, sx, sz] of [[0, -1, -1], [1, 1, -1], [2, 1, 1], [3, -1, 1]]) {
    const [ex, ez] = [dx + sx * ESQUINA_MUELLE, dz + sz * ESQUINA_MUELLE];
    const [cx, cz] = [ex - sx * (lado - grueso) / 2, ez - sz * (lado - grueso) / 2];
    // Altos y bien encendidos, para que se lean por encima del borde de la bandeja (también si está encendido).
    const marca = { malla: 'caja', color: AZUL_MUELLE, tono: 1, brillo: 0.95, sombra: false } as const;
    piezas.push({ ...marca, clave: `muelle-esquina-${k}-x`, pos: [cx, yMuelle - 0.015, ez], escala: [lado, 0.06, grueso] });
    piezas.push({ ...marca, clave: `muelle-esquina-${k}-z`, pos: [ex, yMuelle - 0.015, cz], escala: [grueso, 0.06, lado] });
  }

  // El dron: un cuerpo chato con visor y dos ojos, cuatro brazos con sus hélices y una luz arriba. Vuela alto (se ve
  // aire entre él y la bandeja) y mira hacia donde se movió.
  const mira = mirandoA(bay);
  const g = GIRO[mira];
  const [bx, , bz] = celda(bay.x, bay.y, ancho, fondo);
  const rot = (ox: number, oz: number): [number, number] => [bx + ox * Math.cos(g) + oz * Math.sin(g), bz - ox * Math.sin(g) + oz * Math.cos(g)];
  const vivo = bay.status !== 'out';
  const abajo = bay.at(bay.x, bay.y);
  const listaAbajo = Boolean(abajo && lista(abajo));
  const partes: Pieza[] = [
    { clave: 'bot-cuerpo', malla: 'esfera', pos: [bx, VUELO, bz], escala: [0.32, 0.18, 0.32], color: 'vim-fg', tono: 0.85 },
    { clave: 'bot-visor', malla: 'caja', pos: [...ins(rot(0, 0.13), VUELO + 0.04)], escala: [0.2, 0.09, 0.06], color: 'vim-muted', tono: 1 },
    { clave: 'bot-ojo-i', malla: 'esfera', pos: [...ins(rot(-0.045, 0.16), VUELO + 0.06)], escala: 0.055, color: vivo ? 'vim-green' : 'vim-red', brillo: 1.2 },
    { clave: 'bot-ojo-d', malla: 'esfera', pos: [...ins(rot(0.045, 0.16), VUELO + 0.06)], escala: 0.055, color: vivo ? 'vim-green' : 'vim-red', brillo: 1.2 },
    // La luz de arriba: amarilla, más grande y latiendo si la planta de abajo está lista para cosechar.
    listaAbajo
      ? { clave: 'bot-luz', malla: 'esfera', pos: [bx, VUELO + 0.14, bz], escala: 0.1, color: AMARILLO_LISTA, brillo: 1.2, anim: 'late' }
      : { clave: 'bot-luz', malla: 'esfera', pos: [bx, VUELO + 0.15, bz], escala: 0.07, color: 'vim-blue', brillo: 1.4 },
  ];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const [hx, hz] = rot(Math.cos(a) * 0.3, Math.sin(a) * 0.3);
    // El brazo sale de la cáscara del cuerpo, no de su centro: lo que queda escondido a pocos centímetros bajo una
    // superficie asoma en puntos sueltos a lo largo de sus aristas (en SwiftShader, al menos).
    const [mx2, mz2] = rot(Math.cos(a) * 0.225, Math.sin(a) * 0.225);
    partes.push({ clave: `bot-brazo-${k}`, malla: 'caja', pos: [mx2, VUELO + 0.08, mz2], escala: [0.05, 0.04, 0.15], giro: g - a + Math.PI / 2, color: 'vim-muted', tono: 0.8 });
    // Cada hélice es un aro fino con su buje, no un disco: con la cámara alta, los discos tapaban la planta de abajo.
    // El aro está de pie en su malla: acostado, su centro queda medio diámetro hacia -z (sin giro, para que no rote).
    partes.push({ clave: `bot-helice-${k}`, malla: 'anillo', pos: [hx, VUELO + 0.1, hz + 0.13], escala: [0.26, 0.26, 0.3], inclina: -Math.PI / 2, giro: 0, color: 'vim-muted', tono: 0.9 });
    partes.push({ clave: `bot-buje-${k}`, malla: 'cilindro', pos: [hx, VUELO + 0.08, hz], escala: [0.06, 0.05, 0.06], color: 'vim-muted', tono: 0.8 });
  }
  // El dron no echa la sombra del sol (caía lejos, a veces fuera de la bahía, y lo ubicaba donde no estaba): lleva
  // una redonda justo debajo, en la tierra de su bandeja.
  for (const p of partes) piezas.push({ ...p, giro: p.giro ?? g, anim: bay.status === 'won' ? 'flota' : p.anim, grupo: 'bot', sombra: false });
  // Un marco claro alrededor de la bandeja de abajo: con la cámara alta, el dron y su sombra caen sobre la casilla de
  // atrás o de al lado, y sin el marco no se sabe sobre cuál está. Va por fuera del borde, en la junta entre
  // bandejas, para no tapar el borde amarillo de una planta lista.
  const bajo = bay.at(bay.x, bay.y);
  const yMarco = bajo && bajo.floor !== 'pillar' ? suelo(bajo) : 0;
  // Del mismo valor que la sombra de una planta (negra parecía un hoyo) y por debajo del charco, que se ve entero.
  const oscura = bajo?.floor === 'dark' ? '#221a2b' : '#2b1f15';
  piezas.push({ clave: 'bot-sombra', malla: 'cilindro', pos: [bx, yMarco + 0.0155, bz], escala: [0.46, 0.003, 0.46], color: oscura, tono: 1, sombra: false });
  // Sobre el charco también: una sombra translúcida que oscurece el agua más o menos como la de la tierra y se apaga
  // hacia el borde. Un disco opaco de agua oscura, de borde duro, parecía un pozo o una diana en medio del charco.
  if (riego && bajo && bajo.water > 0) {
    const d = Math.min(0.46, diametroCharco(bajo)) * 1.15;
    piezas.push({ clave: 'bot-sombra-charco', malla: 'cilindro', pos: [bx, yMarco + 0.0215, bz], escala: [d, 0.002, d], color: SOMBRA_EN_AGUA, alfa: 0.5, material: 'halo', sombra: false });
  }
  for (let k = 0; k < 4; k++) {
    const [ox, oz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][k];
    piezas.push({
      clave: `bot-marco-${k}`,
      malla: 'caja',
      pos: [bx + ox * 0.5, yMarco - 0.01, bz + oz * 0.5],
      escala: ox === 0 ? [1.05, 0.045, 0.05] : [0.05, 0.045, 1.05],
      color: 'vim-fg',
      brillo: 0.7,
      sombra: false,
    });
  }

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
      efectos.push({ clave: `riego-${n}`, tipo: 'gotas', pos: [bx, piso, bz], color: GOTAS, desde: VUELO - 0.1 });
    }
    else if (ultimo.action.kind === 'move' && ultimo.reply === 'blocked') {
      const [px, pz] = PASO[ultimo.action.dir];
      const [cx, , cz] = celda(bay.x + px * 0.5, bay.y + pz * 0.5, ancho, fondo);
      efectos.push({ clave: `choque-${n}`, tipo: 'choque', pos: [cx, VUELO, cz], color: 'vim-red' });
    }
  }

  // La cámara mira la bahía más desde arriba que los otros tableros: el dron y los rombos van en alto y, con la
  // cámara rasante, en pantalla caían sobre la bandeja de atrás.
  return { ancho, fondo, mundo: `bahia:${bay.def.rows.join('/')}`, piezas, efectos, acento: 'vim-green', pasoMs, vista: { altura: 1.25 } };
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
