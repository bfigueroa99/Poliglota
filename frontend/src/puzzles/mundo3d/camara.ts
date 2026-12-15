// La cámara, sin GPU: dónde queda el ojo para que el tablero quepa entero, y la prueba de legibilidad (que desde ese
// encuadre ninguna pieza que importa quede detrás de una pared). El motor y las pruebas usan las mismas funciones.

import { escala3, type Escena, type Pieza, type Vec3 } from './escena';
import { mat4, mirar, multiplicar, perspectiva, proyectar } from './mate';

/** El campo vertical: angosto, para que el tablero se lea como una maqueta y no se deforme en los bordes. */
export const FOV = (34 * Math.PI) / 180;

/** Por omisión: un poco girada (para que se vea que es 3D) y bastante alta (para que nada tape nada). */
export const GIRO = -0.32;
export const ALTURA = 0.98;

export const ALTURA_MIN = 0.35;
export const ALTURA_MAX = 1.45;

export interface Orbita {
  /** Adónde mira. */
  foco: Vec3;
  /** Giro alrededor del eje vertical, en radianes (0: desde el sur, +z). */
  giro: number;
  /** Ángulo sobre el horizonte, en radianes. */
  altura: number;
  distancia: number;
}

/** Dónde queda el ojo de una órbita. */
export function ojo(o: Orbita): [number, number, number] {
  return ojoEn([0, 0, 0], o) as [number, number, number];
}

/** Lo mismo, escrito en un arreglo que ya existe (el bucle de cuadros no crea ninguno). */
export function ojoEn<T extends { [i: number]: number }>(out: T, o: Orbita): T {
  const h = Math.cos(o.altura) * o.distancia;
  out[0] = o.foco[0] + Math.sin(o.giro) * h;
  out[1] = o.foco[1] + Math.sin(o.altura) * o.distancia;
  out[2] = o.foco[2] + Math.cos(o.giro) * h;
  return out;
}

/**
 * La distancia más corta a la que el tablero entero (con un margen y hasta un alto de una casilla) cabe en un lienzo de
 * `aspecto` (ancho / alto), mirando con ese giro y esa altura: se proyectan las esquinas de la caja del tablero y se
 * busca por bisección.
 */
export function distanciaQueCabe(ancho: number, fondo: number, aspecto: number, altura: number, giro = GIRO): number {
  const vista = mat4();
  const proy = mat4();
  const vp = mat4();
  const p = [0, 0, 0];
  const mx = ancho / 2 + 0.35;
  const mz = fondo / 2 + 0.35;
  const esquinas: [number, number, number][] = [];
  for (const x of [-mx, mx]) for (const y of [0, 1]) for (const z of [-mz, mz]) esquinas.push([x, y, z]);
  const cabe = (d: number) => {
    const o: Orbita = { foco: [0, 0, 0], giro, altura, distancia: d };
    const [ex, ey, ez] = ojo(o);
    mirar(vista, ex, ey, ez, 0, 0, 0);
    perspectiva(proy, FOV, aspecto, 0.1, d * 4 + 40);
    multiplicar(vp, proy, vista);
    return esquinas.every(([x, y, z]) => {
      proyectar(p, vp, x, y, z);
      return Math.abs(p[0]) <= 0.94 && Math.abs(p[1]) <= 0.9 && p[2] > 0 && p[2] < 1;
    });
  };
  let cerca = 0.5;
  let lejos = 400;
  for (let k = 0; k < 40; k++) {
    const medio = (cerca + lejos) / 2;
    if (cabe(medio)) lejos = medio;
    else cerca = medio;
  }
  return lejos;
}

/** El encuadre con que empieza una escena en un lienzo de `aspecto`. */
export function vistaInicial(escena: Escena, aspecto: number): Orbita {
  const giro = escena.vista?.giro ?? GIRO;
  const altura = escena.vista?.altura ?? ALTURA;
  const base = distanciaQueCabe(escena.ancho, escena.fondo, aspecto, altura, giro);
  return {
    foco: escena.foco ?? [0, 0, 0],
    giro,
    altura,
    distancia: base * (escena.vista?.distancia ?? 1),
  };
}

// ── Legibilidad ──────────────────────────────────────────────────────────────

interface Caja {
  min: [number, number, number];
  max: [number, number, number];
}

/** La caja de una pieza sin girar (las paredes y los pilares no giran): sus mallas caben en [-½, ½] × [0, 1] × [-½, ½]. */
export function cajaDe(p: Pieza): Caja {
  const [sx, sy, sz] = escala3(p.escala);
  return {
    min: [p.pos[0] - sx / 2, p.pos[1], p.pos[2] - sz / 2],
    max: [p.pos[0] + sx / 2, p.pos[1] + sy, p.pos[2] + sz / 2],
  };
}

/** Si el segmento de `a` a `b` cruza la caja (método de las franjas), sin contar los extremos. */
export function cruza(a: Vec3, b: Vec3, caja: Caja): boolean {
  let t0 = 0.0001;
  let t1 = 0.9999;
  for (let i = 0; i < 3; i++) {
    const d = b[i] - a[i];
    if (Math.abs(d) < 1e-9) {
      if (a[i] < caja.min[i] || a[i] > caja.max[i]) return false;
      continue;
    }
    let u = (caja.min[i] - a[i]) / d;
    let v = (caja.max[i] - a[i]) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u);
    t1 = Math.min(t1, v);
    if (t0 > t1) return false;
  }
  return true;
}

/**
 * Los puntos de `objetivos` que, desde el encuadre inicial de la escena, quedan detrás de una pieza sólida. Las
 * escenas se prueban con esto: un puzzle que esconde una moneda o una planta detrás de una pared no se puede jugar.
 */
export function tapados(escena: Escena, objetivos: { nombre: string; punto: Vec3 }[], aspecto = 16 / 10): string[] {
  const vista = vistaInicial(escena, aspecto);
  const desde = ojo(vista);
  const solidas = escena.piezas.filter((p) => p.solido).map(cajaDe);
  return objetivos.filter(({ punto }) => solidas.some((c) => cruza(desde, punto, c))).map((o) => o.nombre);
}
