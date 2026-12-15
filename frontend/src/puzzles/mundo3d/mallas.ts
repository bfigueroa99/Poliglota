// Las mallas del mundo, generadas por código al cargar (ni un modelo ni una imagen): cada vértice lleva posición,
// normal y coordenadas de textura (8 números), y los triángulos van por índices. Ver escena.ts para cómo apoya cada una.

import { semilla, type MallaId } from './escena';

export interface Malla {
  vertices: Float32Array;
  indices: Uint16Array;
}

/** Números por vértice: posición (3), normal (3), uv (2). */
export const POR_VERTICE = 8;

class Armador {
  v: number[] = [];
  i: number[] = [];
  get cuenta() {
    return this.v.length / POR_VERTICE;
  }
  vertice(px: number, py: number, pz: number, nx: number, ny: number, nz: number, u = 0, w = 0): number {
    const l = Math.hypot(nx, ny, nz) || 1;
    this.v.push(px, py, pz, nx / l, ny / l, nz / l, u, w);
    return this.cuenta - 1;
  }
  tri(a: number, b: number, c: number) {
    this.i.push(a, b, c);
  }
  /** Un triángulo con su propia normal (caras planas), dado vuelta si hace falta para que mire lejos de `centro`. */
  plano(a: readonly number[], b: readonly number[], c: readonly number[], centro: readonly number[]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (a[0] + b[0] + c[0]) / 3 - centro[0];
    const my = (a[1] + b[1] + c[1]) / 3 - centro[1];
    const mz = (a[2] + b[2] + c[2]) / 3 - centro[2];
    if (nx * mx + ny * my + nz * mz < 0) {
      [b, c] = [c, b];
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const i0 = this.vertice(a[0], a[1], a[2], nx, ny, nz);
    const i1 = this.vertice(b[0], b[1], b[2], nx, ny, nz);
    const i2 = this.vertice(c[0], c[1], c[2], nx, ny, nz);
    this.tri(i0, i1, i2);
  }
  listo(): Malla {
    return { vertices: new Float32Array(this.v), indices: new Uint16Array(this.i) };
  }
}

/**
 * Un cubo de bordes redondeados en [-½, ½] × [0, 1] × [-½, ½]: cada cara es una grilla que se empuja hacia afuera
 * desde un cubo interior, así los bordes atrapan la luz.
 */
function caja(radio = 0.1, n = 6): Malla {
  const m = new Armador();
  const interior = 0.5 - radio;
  // Las seis caras: el eje normal, el signo y los dos ejes que recorren la cara (en orden para que miren afuera).
  const caras: [number, number, number, number][] = [
    [0, 1, 2, 1],
    [0, -1, 1, 2],
    [1, 1, 0, 2],
    [1, -1, 2, 0],
    [2, 1, 1, 0],
    [2, -1, 0, 1],
  ];
  for (const [eje, signo, a, b] of caras) {
    const base = m.cuenta;
    for (let j = 0; j <= n; j++) {
      for (let k = 0; k <= n; k++) {
        const p = [0, 0, 0];
        p[eje] = 0.5 * signo;
        p[a] = k / n - 0.5;
        p[b] = j / n - 0.5;
        // Lo más cercano en el cubo interior, y desde ahí, el radio.
        const q = p.map((x) => Math.max(-interior, Math.min(interior, x)));
        let dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2];
        const l = Math.hypot(dx, dy, dz) || 1;
        dx /= l;
        dy /= l;
        dz /= l;
        m.vertice(q[0] + dx * radio, q[1] + dy * radio + 0.5, q[2] + dz * radio, dx, dy, dz, k / n, j / n);
      }
    }
    for (let j = 0; j < n; j++) {
      for (let k = 0; k < n; k++) {
        const i0 = base + j * (n + 1) + k;
        const i1 = i0 + 1;
        const i2 = i0 + n + 1;
        const i3 = i2 + 1;
        m.tri(i0, i1, i3);
        m.tri(i0, i3, i2);
      }
    }
  }
  return m.listo();
}

/**
 * Da vuelta los triángulos cuyo orden no coincide con las normales de sus vértices: las normales de las mallas suaves
 * se calculan a mano y siempre miran afuera, y así el orden de los triángulos (lo que la GPU descarta por la espalda)
 * no depende de cómo se recorrió cada cara.
 */
function orientar(malla: Malla): Malla {
  const { vertices: v, indices: ix } = malla;
  const P = POR_VERTICE;
  for (let t = 0; t < ix.length; t += 3) {
    const a = ix[t] * P, b = ix[t + 1] * P, c = ix[t + 2] * P;
    const ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2];
    const vx = v[c] - v[a], vy = v[c + 1] - v[a + 1], vz = v[c + 2] - v[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const sx = v[a + 3] + v[b + 3] + v[c + 3];
    const sy = v[a + 4] + v[b + 4] + v[c + 4];
    const sz = v[a + 5] + v[b + 5] + v[c + 5];
    if (nx * sx + ny * sy + nz * sz < 0) {
      const tmp = ix[t + 1];
      ix[t + 1] = ix[t + 2];
      ix[t + 2] = tmp;
    }
  }
  return malla;
}

/** Un sólido de revolución alrededor del eje y: `perfil` da (radio, altura) de abajo hacia arriba. */
function torno(perfil: [number, number][], lados: number, ondas?: { cuantas: number; alto: number }): Malla {
  const m = new Armador();
  const filas = perfil.length;
  for (let j = 0; j < filas; j++) {
    const [r, y] = perfil[j];
    // La normal del perfil: perpendicular a la tangente entre el punto anterior y el siguiente.
    const [r0, y0] = perfil[Math.max(0, j - 1)];
    const [r1, y1] = perfil[Math.min(filas - 1, j + 1)];
    const tr = r1 - r0;
    const ty = y1 - y0;
    for (let k = 0; k <= lados; k++) {
      const a = (k / lados) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const onda = ondas && j === 0 ? Math.sin(a * ondas.cuantas) * ondas.alto : 0;
      m.vertice(r * c, y + onda, r * s, ty * c, -tr, ty * s, k / lados, j / (filas - 1));
    }
  }
  for (let j = 0; j < filas - 1; j++) {
    for (let k = 0; k < lados; k++) {
      const i0 = j * (lados + 1) + k;
      const i1 = i0 + 1;
      const i2 = i0 + lados + 1;
      const i3 = i2 + 1;
      m.tri(i0, i3, i1);
      m.tri(i0, i2, i3);
    }
  }
  return m.listo();
}

/** Tapa un torno: un disco a la altura `y`, mirando arriba o abajo. Se agrega a una malla que ya existe. */
function conTapas(cuerpo: Malla, tapas: { y: number; r: number; arriba: boolean }[], lados: number): Malla {
  const m = new Armador();
  m.v = [...cuerpo.vertices];
  m.i = [...cuerpo.indices];
  for (const { y, r, arriba } of tapas) {
    const ny = arriba ? 1 : -1;
    const centro = m.vertice(0, y, 0, 0, ny, 0, 0.5, 0.5);
    const base = m.cuenta;
    for (let k = 0; k <= lados; k++) {
      const a = (k / lados) * Math.PI * 2;
      m.vertice(r * Math.cos(a), y, r * Math.sin(a), 0, ny, 0, 0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a));
    }
    for (let k = 0; k < lados; k++) {
      if (arriba) m.tri(centro, base + k + 1, base + k);
      else m.tri(centro, base + k, base + k + 1);
    }
  }
  return m.listo();
}

/** Gira una malla 90° para que lo que miraba hacia arriba (+y) mire hacia +z, y la sube para que apoye en el piso. */
function deCara(malla: Malla, alto: number): Malla {
  const v = new Float32Array(malla.vertices);
  for (let i = 0; i < v.length; i += POR_VERTICE) {
    const y = v[i + 1], z = v[i + 2];
    v[i + 1] = -z + alto / 2;
    v[i + 2] = y - alto / 2;
    const ny = v[i + 4], nz = v[i + 5];
    v[i + 4] = -nz;
    v[i + 5] = ny;
  }
  return { vertices: v, indices: malla.indices };
}

function cilindro(lados = 24): Malla {
  return conTapas(torno([[0.5, 0], [0.5, 1]], lados), [{ y: 0, r: 0.5, arriba: false }, { y: 1, r: 0.5, arriba: true }], lados);
}

function esfera(lados = 20, anillos = 12): Malla {
  const perfil: [number, number][] = [];
  for (let j = 0; j <= anillos; j++) {
    const a = -Math.PI / 2 + (j / anillos) * Math.PI;
    perfil.push([Math.max(1e-4, Math.cos(a) * 0.5), 0.5 + Math.sin(a) * 0.5]);
  }
  // Las normales de una esfera salen del centro: las del torno, en los polos, quedarían torcidas.
  const m = torno(perfil, lados);
  const v = m.vertices;
  for (let i = 0; i < v.length; i += POR_VERTICE) {
    const x = v[i], y = v[i + 1] - 0.5, z = v[i + 2];
    const l = Math.hypot(x, y, z) || 1;
    v[i + 3] = x / l;
    v[i + 4] = y / l;
    v[i + 5] = z / l;
  }
  return m;
}

function cono(lados = 24): Malla {
  return conTapas(torno([[0.5, 0], [0.25, 0.5], [0.001, 1]], lados), [{ y: 0, r: 0.5, arriba: false }], lados);
}

/** Una moneda: un disco de canto biselado, de pie y de cara al eje z. */
function moneda(lados = 32): Malla {
  const g = 0.12;
  const perfil: [number, number][] = [
    [0.44, 0],
    [0.5, g * 0.3],
    [0.5, g * 0.7],
    [0.44, g],
  ];
  const cuerpo = conTapas(torno(perfil, lados), [{ y: 0, r: 0.44, arriba: false }, { y: g, r: 0.44, arriba: true }], lados);
  // De pie: el disco se para y apoya su canto en el piso.
  const v = new Float32Array(cuerpo.vertices);
  for (let i = 0; i < v.length; i += POR_VERTICE) {
    const y = v[i + 1], z = v[i + 2];
    v[i + 1] = -z + 0.5;
    v[i + 2] = y - g / 2;
    const ny = v[i + 4], nz = v[i + 5];
    v[i + 4] = -nz;
    v[i + 5] = ny;
  }
  return { vertices: v, indices: cuerpo.indices };
}

/** Un toro de pie, de cara al eje z: el radio mayor 0,42 y el menor 0,08. */
function anillo(lados = 40, tubo = 12): Malla {
  const m = new Armador();
  const R = 0.42;
  const r = 0.08;
  for (let j = 0; j <= lados; j++) {
    const a = (j / lados) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let k = 0; k <= tubo; k++) {
      const b = (k / tubo) * Math.PI * 2;
      const cb = Math.cos(b), sb = Math.sin(b);
      // En el plano xz, subido medio alto (lo que `deCara` descuenta al ponerlo de pie) y después de pie.
      m.vertice((R + r * cb) * ca, r * sb + R + r, (R + r * cb) * sa, cb * ca, sb, cb * sa, j / lados, k / tubo);
    }
  }
  for (let j = 0; j < lados; j++) {
    for (let k = 0; k < tubo; k++) {
      const i0 = j * (tubo + 1) + k;
      const i1 = i0 + 1;
      const i2 = i0 + tubo + 1;
      const i3 = i2 + 1;
      m.tri(i0, i1, i3);
      m.tri(i0, i3, i2);
    }
  }
  return deCara(m.listo(), 2 * (R + r));
}

/** Una piedra: un icosaedro subdividido, con los vértices movidos por la semilla y caras planas. */
function roca(): Malla {
  const t = (1 + Math.sqrt(5)) / 2;
  let vs: number[][] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map(([x, y, z]) => {
    const l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l];
  });
  let caras = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  // Una subdivisión: cada cara en cuatro.
  const medios = new Map<string, number>();
  const medio = (a: number, b: number) => {
    const k = a < b ? `${a},${b}` : `${b},${a}`;
    let i = medios.get(k);
    if (i === undefined) {
      const p = [0, 1, 2].map((d) => (vs[a][d] + vs[b][d]) / 2);
      const l = Math.hypot(p[0], p[1], p[2]);
      vs = [...vs, p.map((x) => x / l)];
      i = vs.length - 1;
      medios.set(k, i);
    }
    return i;
  };
  caras = caras.flatMap(([a, b, c]) => {
    const ab = medio(a, b), bc = medio(b, c), ca = medio(c, a);
    return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]];
  });
  const azar = semilla(7);
  const ps = vs.map(([x, y, z]) => {
    // Entre 0,78 y 1: sin pasarse de la caja de la pieza, que es la que usa la prueba de legibilidad.
    const k = 0.78 + azar() * 0.22;
    return [x * 0.5 * k, y * 0.42 * k + 0.45, z * 0.5 * k];
  });
  const m = new Armador();
  for (const [a, b, c] of caras) m.plano(ps[a], ps[b], ps[c], [0, 0.45, 0]);
  return m.listo();
}

/** Un octaedro alargado: el rombo de la aleación. */
function diamante(): Malla {
  const m = new Armador();
  const arriba = [0, 1, 0];
  const abajo = [0, 0, 0];
  const anillo = [0, 1, 2, 3].map((k) => {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    return [Math.cos(a) * 0.45, 0.5, Math.sin(a) * 0.45];
  });
  for (let k = 0; k < 4; k++) {
    const a = anillo[k];
    const b = anillo[(k + 1) % 4];
    m.plano(arriba, b, a, [0, 0.5, 0]);
    m.plano(abajo, a, b, [0, 0.5, 0]);
  }
  return m.listo();
}

/** Un prisma de seis caras planas: el cristal de hielo. */
function prisma(): Malla {
  const m = new Armador();
  const lados = 6;
  const p = (k: number, y: number) => {
    const a = (k / lados) * Math.PI * 2;
    return [Math.cos(a) * 0.5, y, Math.sin(a) * 0.5];
  };
  for (let k = 0; k < lados; k++) {
    const a0 = p(k, 0), a1 = p(k + 1, 0), b0 = p(k, 1), b1 = p(k + 1, 1);
    const centro = [0, 0.5, 0];
    m.plano(a0, b1, a1, centro);
    m.plano(a0, b0, b1, centro);
    m.plano([0, 1, 0], b1, b0, centro);
    m.plano([0, 0, 0], a0, a1, centro);
  }
  return m.listo();
}

/** El fantasma: una cúpula que baja en un faldón con el borde ondulado. */
function fantasma(): Malla {
  const perfil: [number, number][] = [];
  perfil.push([0.42, 0.06]);
  perfil.push([0.44, 0.3]);
  // Con más filas y lados: con 8 y 28, la luz marcaba un pliegue en la cúpula.
  for (let j = 0; j <= 14; j++) {
    const a = (j / 14) * (Math.PI / 2);
    perfil.push([Math.max(1e-3, Math.cos(a) * 0.44), 0.55 + Math.sin(a) * 0.45]);
  }
  return torno(perfil, 42, { cuantas: 7, alto: 0.06 });
}

/** El cuadrado acostado: de -½ a ½ en x y z, de cara arriba, con uv de 0 a 1 (v crece hacia +z, como se lee). */
function plano(): Malla {
  const m = new Armador();
  const a = m.vertice(-0.5, 0, -0.5, 0, 1, 0, 0, 0);
  const b = m.vertice(0.5, 0, -0.5, 0, 1, 0, 1, 0);
  const c = m.vertice(0.5, 0, 0.5, 0, 1, 0, 1, 1);
  const d = m.vertice(-0.5, 0, 0.5, 0, 1, 0, 0, 1);
  m.tri(a, c, b);
  m.tri(a, d, c);
  return m.listo();
}

// Las suaves pasan por `orientar`; las de caras planas ya nacen mirando afuera.
const GENERADORES: Record<MallaId, () => Malla> = {
  caja: () => orientar(caja()),
  cilindro: () => orientar(cilindro()),
  esfera: () => orientar(esfera()),
  cono: () => orientar(cono()),
  moneda: () => orientar(moneda()),
  anillo: () => orientar(anillo()),
  roca,
  diamante,
  prisma,
  fantasma: () => orientar(fantasma()),
  plano,
};

/** La malla de un id, generada la primera vez que se pide. */
const hechas = new Map<MallaId, Malla>();
export function malla(id: MallaId): Malla {
  let m = hechas.get(id);
  if (!m) {
    m = GENERADORES[id]();
    hechas.set(id, m);
  }
  return m;
}
