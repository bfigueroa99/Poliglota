// Matrices de 4×4 por columnas (como las lee WGSL) sobre arreglos que ya existen: el bucle de cuadros no crea ninguno.
// La profundidad del recorte va de 0 a 1, como en WebGPU.

export type Mat4 = Float32Array;

export const mat4 = (): Mat4 => new Float32Array(16);

export function identidad(out: Mat4): Mat4 {
  out.fill(0);
  out[0] = out[5] = out[10] = out[15] = 1;
  return out;
}

/** Perspectiva con el campo vertical `fovy` (radianes) y la profundidad de 0 a 1. */
export function perspectiva(out: Mat4, fovy: number, aspecto: number, cerca: number, lejos: number): Mat4 {
  const f = 1 / Math.tan(fovy / 2);
  out.fill(0);
  out[0] = f / aspecto;
  out[5] = f;
  out[10] = lejos / (cerca - lejos);
  out[11] = -1;
  out[14] = (cerca * lejos) / (cerca - lejos);
  return out;
}

/** Ortográfica: la caja [izq, der] × [abajo, arriba] × [cerca, lejos] va al volumen de recorte. */
export function ortografica(out: Mat4, izq: number, der: number, abajo: number, arriba: number, cerca: number, lejos: number): Mat4 {
  out.fill(0);
  out[0] = 2 / (der - izq);
  out[5] = 2 / (arriba - abajo);
  out[10] = 1 / (cerca - lejos);
  out[12] = (der + izq) / (izq - der);
  out[13] = (arriba + abajo) / (abajo - arriba);
  out[14] = cerca / (cerca - lejos);
  out[15] = 1;
  return out;
}

/** La vista de una cámara en `ojo` que mira a `centro`, con y hacia arriba. */
export function mirar(out: Mat4, ex: number, ey: number, ez: number, cx: number, cy: number, cz: number): Mat4 {
  let zx = ex - cx;
  let zy = ey - cy;
  let zz = ez - cz;
  let l = Math.hypot(zx, zy, zz) || 1;
  zx /= l;
  zy /= l;
  zz /= l;
  // x = arriba × z
  let xx = zz;
  let xy = 0;
  let xz = -zx;
  l = Math.hypot(xx, xy, xz);
  if (l < 1e-6) {
    // Mirando recto hacia abajo: cualquier x horizontal sirve.
    xx = 1;
    xz = 0;
    l = 1;
  }
  xx /= l;
  xy /= l;
  xz /= l;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  out[0] = xx;
  out[1] = yx;
  out[2] = zx;
  out[3] = 0;
  out[4] = xy;
  out[5] = yy;
  out[6] = zy;
  out[7] = 0;
  out[8] = xz;
  out[9] = yz;
  out[10] = zz;
  out[11] = 0;
  out[12] = -(xx * ex + xy * ey + xz * ez);
  out[13] = -(yx * ex + yy * ey + yz * ez);
  out[14] = -(zx * ex + zy * ey + zz * ez);
  out[15] = 1;
  return out;
}

/** out = a × b (primero b, después a). `out` puede ser `a` o `b`: se calcula en temporales. */
export function multiplicar(out: Mat4, a: Mat4, b: Mat4): Mat4 {
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
  for (let i = 0; i < 4; i++) {
    const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
    out[i * 4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    out[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    out[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    out[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
  }
  return out;
}

/** Aplica `m` al punto (x, y, z, 1) y divide por w: deja el resultado en `out` (3 números). */
export function proyectar(out: Float32Array | number[], m: Mat4, x: number, y: number, z: number): typeof out {
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  out[0] = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
  out[1] = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
  out[2] = (m[2] * x + m[6] * y + m[10] * z + m[14]) / w;
  return out;
}

/** Suaviza de 0 a 1 (entra y sale despacio). */
export const suave = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Sale rápido y frena: para lo que se mueve de un lugar a otro. */
export const frena = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) ** 3);

/** Se pasa un poco y vuelve: para lo que aparece. */
export function rebota(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const c = 1.70158;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}
