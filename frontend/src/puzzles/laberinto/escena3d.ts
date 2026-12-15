// El Laberinto Vim en 3D: el texto del editor hecho cubierta. Cada `#` es un bloque (con su `#` grabado arriba), cada
// casilla de camino una baldosa con el carácter que lleva (así `w`, `f(` y `%` se entienden mirando), las monedas
// giran, la salida es un aro que se enciende cuando no quedan monedas y el cursor de bloque de Vim salta en arco
// cuando un movimiento vuela por encima de lo que hay en medio. Es una función pura del estado de la partida.

import type { Pos } from '../../core/types';
import { celda, type Efecto, type Escena, type Pieza } from '../mundo3d/escena';
import { allCoins, COIN, EXIT, WALL, type Maze, type Run } from './logic';

/** El alto de una pared: bajo, para que desde la cámara ninguna moneda quede detrás de una (ver las pruebas). */
export const ALTO_PARED = 0.55;
const ALTO_PISO = 0.08;
/** Cuánto se echa hacia atrás el aro de la salida (radianes; negativo: lejos de la cámara) y hacia dónde mira. */
const ECHADA = -0.7;
const GIRO_SALIDA = -0.32;
/** A qué altura de su base queda el centro del aro (la malla lo tiene a media altura, y va a escala 0,9). */
const CENTRO_ARO = 0.45;
/** La salida cerrada: un rojo saturado (el `--vim-red` del tema es salmón y con luz fría se lee rosado). */
const CERRADA = '#e8432f';
/** El halo del cursor en el piso. */
const HALO = '#2f86ff';
/** El dorado de una moneda: el `--vim-yellow` del tema, con la luz fría, se leía amarillo pálido de mantequilla. */
export const ORO = '#f5b301';
/**
 * Cuánto se echan hacia atrás las monedas que giran: así nunca quedan de canto frente a la cámara alta. Más, y al
 * girar sobre su base se irían a la casilla de al lado.
 */
const ECHADA_MONEDA = -0.45;

export interface EstadoLaberinto {
  maze: Maze;
  run: Run;
  /** El último choque: dónde y cuántos van (así cada uno se ve una vez). */
  choque: { pos: Pos; n: number } | null;
  /** Cuántas veces se reinició: una moneda que se vuelve a recoger vuelve a echar chispas. */
  vuelta: number;
}

export function escenaLaberinto({ maze, run, choque, vuelta }: EstadoLaberinto): Escena {
  const fondo = maze.lines.length;
  const ancho = Math.max(...maze.lines.map((l) => l.length));
  const en = (r: number, c: number) => celda(c, r, ancho, fondo);
  const piezas: Pieza[] = [];
  const efectos: Efecto[] = [];

  piezas.push({
    clave: 'suelo',
    malla: 'plano',
    pos: [0, -0.002, 0],
    escala: [ancho + 60, 1, fondo + 60],
    color: 'vim-bg',
    tono: 0.9,
    material: 'suelo',
  });

  maze.lines.forEach((line, r) => {
    [...line].forEach((ch, c) => {
      const [x, , z] = en(r, c);
      if (ch === WALL) {
        piezas.push({
          clave: `pared-${r}-${c}`,
          malla: 'caja',
          pos: [x, 0, z],
          escala: [0.97, ALTO_PARED, 0.97],
          color: 'vim-wall',
          tono: 1.35,
          solido: true,
        });
        piezas.push({
          clave: `pared-glifo-${r}-${c}`,
          malla: 'plano',
          pos: [x, ALTO_PARED + 0.004, z],
          escala: 0.62,
          glifo: '#',
          // Grabado oscuro: se lee por contraste propio, no según cómo le dé la luz a la pared.
          color: 'vim-bar',
          tono: 1,
        });
        return;
      }
      // El camino: baldosas en damero suave, para contar columnas con la vista.
      piezas.push({
        clave: `piso-${r}-${c}`,
        malla: 'caja',
        pos: [x, 0, z],
        escala: [0.94, ALTO_PISO, 0.94],
        color: 'vim-line',
        tono: (r + c) % 2 ? 1.25 : 1.6,
      });
      if (ch !== ' ' && ch !== COIN && ch !== EXIT) {
        piezas.push({
          clave: `letra-${r}-${c}`,
          malla: 'plano',
          pos: [x, ALTO_PISO + 0.004, z],
          escala: 0.72,
          glifo: ch,
          color: ch === '.' ? 'vim-muted' : 'vim-fg',
          tono: ch === '.' ? 0.8 : 0.95,
          brillo: 0.15,
        });
      }
    });
  });

  // Las monedas: de pie y girando mientras faltan; acostadas y apagadas una vez recogidas (siguen en el texto).
  maze.coins.forEach(([r, c], i) => {
    const [x, , z] = en(r, c);
    const tomada = (run.got & (1 << i)) !== 0;
    if (tomada) {
      piezas.push({
        clave: `moneda-${i}`,
        malla: 'moneda',
        pos: [x, ALTO_PISO + 0.03, z + 0.2],
        escala: 0.4,
        inclina: -Math.PI / 2,
        // Apagada y oscura: que se vaya al fondo y no se confunda con una que falta.
        color: 'vim-muted',
        tono: 0.35,
      });
      efectos.push({ clave: `moneda-${i}-${vuelta}`, tipo: 'chispas', pos: [x, ALTO_PISO, z], color: 'vim-yellow' });
    } else {
      piezas.push({
        clave: `moneda-${i}`,
        malla: 'moneda',
        pos: [x, ALTO_PISO + 0.04, z],
        // Con el canto grueso: de canto, una moneda fina era una raya de 2 píxeles y no se contaba.
        escala: [0.62, 0.62, 1.4],
        inclina: ECHADA_MONEDA,
        color: ORO,
        brillo: 0.4,
        anim: 'gira',
      });
    }
  });

  // La salida: un aro de cara a la cámara, rojo y quieto mientras falten monedas; verde, con un disco que brilla y
  // latiendo cuando está abierta. Va echado hacia atrás: derecho, desde la cámara alta de juego se veía casi de canto
  // y, con la barra y la base, parecía una maceta roja.
  const abierta = run.got === allCoins(maze);
  const [sx, , sz] = en(maze.exit[0], maze.exit[1]);
  // El aro (y su barra) se inclina desde su base: se corre la base hacia la cámara para que el centro del aro quede
  // sobre el centro de la casilla.
  const enAro = (ly: number): [number, number, number] => {
    const [qy, qz] = [ly * Math.cos(ECHADA), ly * Math.sin(ECHADA)];
    return [qz * Math.sin(GIRO_SALIDA), qy, qz * Math.cos(GIRO_SALIDA)];
  };
  const centro = enAro(CENTRO_ARO);
  const base: [number, number, number] = [sx - centro[0], ALTO_PISO, sz - centro[2]];
  const enLaSalida = (ly: number): [number, number, number] => {
    const [dx, dy, dz] = enAro(ly);
    return [base[0] + dx, base[1] + dy, base[2] + dz];
  };
  const aro = { giro: GIRO_SALIDA, inclina: ECHADA };
  piezas.push({
    ...aro,
    clave: 'salida',
    malla: 'anillo',
    pos: base,
    escala: 0.9,
    color: abierta ? 'vim-green' : CERRADA,
    tono: abierta ? 1 : 0.9,
    brillo: abierta ? 0.9 : 0.2,
    anim: abierta ? 'late' : undefined,
  });
  if (!abierta) {
    // Cerrada, además del color, una barra blanca cruzada: no hay que distinguir rojo de verde para saberlo. Fina,
    // para que se vea el hueco por arriba y por abajo.
    piezas.push({
      ...aro,
      clave: 'salida-barra',
      malla: 'caja',
      pos: enLaSalida(CENTRO_ARO - 0.045),
      // Cruza el hueco del aro (0,61 de diámetro adentro) sin clavarse en el tubo.
      escala: [0.6, 0.09, 0.12],
      color: 'vim-fg',
      tono: 0.9,
      brillo: 0.3,
    });
  }
  if (abierta) {
    // Abierta, un disco verde que brilla en el piso. Cerrada no lleva: oscuro parecía un agujero bajo la señal, y del
    // rojo del aro, un balde.
    piezas.push({ clave: 'salida-disco', malla: 'cilindro', pos: [sx, ALTO_PISO, sz], escala: [0.72, 0.02, 0.72], color: 'vim-green', brillo: 1.1, sombra: false });
  }

  // El cursor de bloque: salta en arco (un salto de Vim vuela por encima de lo que haya en medio), con su halo que
  // se queda en el piso y marca por dónde pasó, y dos ojos que miran a la cámara.
  const [cx, , cz] = en(run.cursor[0], run.cursor[1]);
  piezas.push({
    clave: 'cursor',
    malla: 'caja',
    pos: [cx, ALTO_PISO, cz],
    escala: [0.6, 0.74, 0.6],
    color: 'vim-blue',
    brillo: run.solved ? 0.9 : 0.5,
    salto: true,
    anim: run.solved ? 'flota' : undefined,
  });
  for (const lado of [-1, 1]) {
    piezas.push({
      clave: `cursor-ojo-${lado}`,
      malla: 'esfera',
      // Altos en la cara: más abajo, el muro de delante los tapaba.
      pos: [cx + lado * 0.14, ALTO_PISO + 0.52, cz + 0.27],
      // Grandes: de lejos, con 0.11, eran dos puntos de 2 píxeles.
      escala: 0.15,
      color: 'vim-bar',
      salto: true,
      anim: run.solved ? 'flota' : undefined,
      grupo: 'cursor',
    });
  }
  piezas.push({
    clave: 'cursor-halo',
    malla: 'cilindro',
    pos: [cx, ALTO_PISO + 0.004, cz],
    escala: [1.2, 0.004, 1.2],
    // Un resplandor azul más saturado que el cursor, que se apaga hacia afuera: un disco opaco parecía un plato.
    color: HALO,
    brillo: 0.6,
    alfa: 0.9,
    material: 'halo',
    sombra: false,
  });

  if (choque) {
    const [x, , z] = en(choque.pos[0], choque.pos[1]);
    efectos.push({ clave: `choque-${vuelta}-${choque.n}`, tipo: 'choque', pos: [x, ALTO_PARED * 0.5, z], color: 'vim-red' });
  }

  return { ancho, fondo, mundo: `laberinto:${maze.text}`, piezas, efectos, acento: 'vim-blue', pasoMs: 200 };
}

/** Los puntos que tienen que verse desde la cámara: las monedas, la salida y el cursor. Los usan las pruebas. */
export function puntosClave(maze: Maze, run: Run): { nombre: string; punto: [number, number, number] }[] {
  const fondo = maze.lines.length;
  const ancho = Math.max(...maze.lines.map((l) => l.length));
  const en = ([r, c]: Pos, y: number): [number, number, number] => {
    const [x, , z] = celda(c, r, ancho, fondo);
    return [x, y, z];
  };
  return [
    ...maze.coins.map((p, i) => ({ nombre: `moneda ${i + 1} (fila ${p[0] + 1}, columna ${p[1] + 1})`, punto: en(p, 0.35) })),
    { nombre: 'la salida', punto: en(maze.exit, 0.4) },
    { nombre: 'el cursor', punto: en(run.cursor, 0.6) },
  ];
}
