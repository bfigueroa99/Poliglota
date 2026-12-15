// Lo que el motor calcula sin GPU: las mallas (bien cerradas hacia afuera, para que el descarte de caras traseras no
// las agujeree), la cámara (que el tablero entero quepa) y la prueba de legibilidad (que de verdad detecta algo tapado).

import { describe, expect, it } from 'vitest';
import { ALTURA, distanciaQueCabe, FOV, GIRO, ojo, tapados, vistaInicial } from './camara';
import { MALLAS, type Escena } from './escena';
import { mat4, mirar, multiplicar, perspectiva, proyectar, rebota, suave } from './mate';
import { malla, POR_VERTICE } from './mallas';

describe('las mallas', () => {
  it.each(MALLAS.map((id) => [id] as const))('%s: índices dentro de rango, normales de largo 1 y triángulos hacia afuera', (id) => {
    const { vertices, indices } = malla(id);
    const n = vertices.length / POR_VERTICE;
    expect(Number.isInteger(n)).toBe(true);
    expect(indices.length % 3).toBe(0);
    expect(indices.length).toBeGreaterThan(0);
    for (const i of indices) expect(i).toBeLessThan(n);
    for (let v = 0; v < n; v++) {
      const o = v * POR_VERTICE;
      expect(Math.hypot(vertices[o + 3], vertices[o + 4], vertices[o + 5])).toBeCloseTo(1, 4);
    }
    // El frente de cada triángulo (antihorario visto de frente) mira hacia donde miran sus normales.
    let malos = 0;
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]].map((i) => i * POR_VERTICE);
      const ux = vertices[b] - vertices[a], uy = vertices[b + 1] - vertices[a + 1], uz = vertices[b + 2] - vertices[a + 2];
      const wx = vertices[c] - vertices[a], wy = vertices[c + 1] - vertices[a + 1], wz = vertices[c + 2] - vertices[a + 2];
      const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx;
      if (Math.hypot(cx, cy, cz) < 1e-9) continue;
      const nx = vertices[a + 3] + vertices[b + 3] + vertices[c + 3];
      const ny = vertices[a + 4] + vertices[b + 4] + vertices[c + 4];
      const nz = vertices[a + 5] + vertices[b + 5] + vertices[c + 5];
      if (cx * nx + cy * ny + cz * nz <= 0) malos++;
    }
    expect(malos).toBe(0);
  });

  it('caben en la caja que usa la prueba de legibilidad: [-½, ½] × [0, 1] × [-½, ½]', () => {
    for (const id of MALLAS) {
      const { vertices } = malla(id);
      for (let o = 0; o < vertices.length; o += POR_VERTICE) {
        expect(Math.abs(vertices[o])).toBeLessThanOrEqual(0.5001);
        expect(vertices[o + 1]).toBeGreaterThanOrEqual(-0.0001);
        expect(vertices[o + 1]).toBeLessThanOrEqual(1.0001);
        expect(Math.abs(vertices[o + 2])).toBeLessThanOrEqual(0.5001);
      }
    }
  });

  it('se arman una vez y después se reusan', () => {
    expect(malla('caja')).toBe(malla('caja'));
  });
});

describe('la cámara', () => {
  it.each([
    [8, 6, 16 / 10],
    [14, 9, 16 / 10],
    [7, 7, 4 / 3.4],
  ])('un tablero de %i × %i cabe entero en un lienzo de aspecto %f', (ancho, fondo, aspecto) => {
    const d = distanciaQueCabe(ancho, fondo, aspecto, ALTURA);
    const [ex, ey, ez] = ojo({ foco: [0, 0, 0], giro: GIRO, altura: ALTURA, distancia: d });
    const vp = multiplicar(mat4(), perspectiva(mat4(), FOV, aspecto, 0.1, d * 4 + 40), mirar(mat4(), ex, ey, ez, 0, 0, 0));
    const p = [0, 0, 0];
    for (const x of [-ancho / 2, ancho / 2])
      for (const z of [-fondo / 2, fondo / 2]) {
        proyectar(p, vp, x, 0, z);
        expect(Math.abs(p[0])).toBeLessThanOrEqual(1);
        expect(Math.abs(p[1])).toBeLessThanOrEqual(1);
      }
    // Y no sobra: un poco más cerca, ya no cabe.
    expect(distanciaQueCabe(ancho, fondo, aspecto, ALTURA)).toBeCloseTo(d, 3);
    expect(d).toBeGreaterThan(Math.max(ancho, fondo) * 0.8);
  });

  it('el foco queda en el centro de la imagen', () => {
    const e: Escena = { ancho: 5, fondo: 5, piezas: [], foco: [1, 0, -2] };
    const v = vistaInicial(e, 1.6);
    const [ex, ey, ez] = ojo(v);
    const vp = multiplicar(mat4(), perspectiva(mat4(), FOV, 1.6, 0.1, 100), mirar(mat4(), ex, ey, ez, 1, 0, -2));
    const p = proyectar([0, 0, 0], vp, 1, 0, -2);
    expect(p[0]).toBeCloseTo(0, 5);
    expect(p[1]).toBeCloseTo(0, 5);
  });
});

describe('la prueba de legibilidad', () => {
  const moneda = { nombre: 'la moneda', punto: [0, 0.3, -1] as const };

  it('detecta una moneda detrás de una pared alta, entre ella y la cámara', () => {
    const e: Escena = {
      ancho: 5,
      fondo: 5,
      piezas: [{ clave: 'muro', malla: 'caja', pos: [0, 0, 0], escala: [5, 4, 0.5], color: 'vim-wall', solido: true }],
    };
    expect(tapados(e, [moneda])).toEqual(['la moneda']);
  });

  it('una pared baja o que no es sólida no tapa nada', () => {
    const baja: Escena = {
      ancho: 5,
      fondo: 5,
      piezas: [{ clave: 'muro', malla: 'caja', pos: [0, 0, 0], escala: [5, 0.2, 0.5], color: 'vim-wall', solido: true }],
    };
    expect(tapados(baja, [moneda])).toEqual([]);
    const fantasma: Escena = { ...baja, piezas: [{ ...baja.piezas[0], escala: [5, 4, 0.5], solido: false }] };
    expect(tapados(fantasma, [moneda])).toEqual([]);
  });
});

describe('las curvas de las animaciones', () => {
  it('empiezan en 0, terminan en 1 y no se salen fuera de los extremos', () => {
    for (const f of [suave, rebota]) {
      expect(f(0)).toBeCloseTo(0, 5);
      expect(f(1)).toBeCloseTo(1, 5);
      expect(f(-1)).toBeCloseTo(0, 5);
      expect(f(2)).toBeCloseTo(1, 5);
    }
  });
});
