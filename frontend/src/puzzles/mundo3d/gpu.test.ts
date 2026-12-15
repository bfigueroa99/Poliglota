// Cuándo el motor dibuja por software y qué cambia entonces en el shader: la profundidad de cada muestra la escribe
// el fragmento (SwiftShader la evalúa corrida y lo escondido asomaba en puntos por las aristas).

import { describe, expect, it } from 'vitest';
import { esPorSoftware } from './gpu';
import { wgsl } from './shaders';

describe('el adaptador por software', () => {
  it('se reconoce por lo que cuenta de sí o porque es el de respaldo', () => {
    expect(esPorSoftware({ vendor: 'google', architecture: 'swiftshader', description: '' })).toBe(true);
    expect(esPorSoftware({ vendor: 'mesa', description: 'llvmpipe (LLVM 15.0.7, 256 bits)' })).toBe(true);
    expect(esPorSoftware({ vendor: 'microsoft', description: 'Microsoft Basic Render Driver' })).toBe(true);
    expect(esPorSoftware({ vendor: 'intel', architecture: 'gen-12lp', isFallbackAdapter: true })).toBe(true);
    expect(esPorSoftware({ vendor: 'nvidia', architecture: 'ampere' }, true)).toBe(true);
  });

  it('una GPU de verdad, o un adaptador que no cuenta nada, no lo es', () => {
    expect(esPorSoftware({ vendor: 'nvidia', architecture: 'ampere', description: 'NVIDIA GeForce RTX 3060' })).toBe(false);
    expect(esPorSoftware({ vendor: 'apple', architecture: 'common-3' })).toBe(false);
    expect(esPorSoftware({})).toBe(false);
    expect(esPorSoftware(undefined)).toBe(false);
  });
});

describe('las dos variantes del shader', () => {
  it('por software, cada muestra escribe su profundidad; con GPU, el fragmento solo pinta', () => {
    const software = wgsl(true);
    const gpu = wgsl(false);
    expect(software).toContain('@interpolate(perspective, sample) zw');
    expect(software).toMatch(/@fragment fn fs\(s: Salida\) -> Pintado/);
    expect(software).toMatch(/@fragment fn fsCobertura\(s: Salida\) -> Pintado/);
    expect(gpu).not.toContain('zw: vec2f');
    expect(gpu).not.toContain('-> Pintado');
    expect(gpu).toMatch(/@fragment fn fs\(s: Salida\) -> @location\(0\) vec4f/);
    expect(gpu).toMatch(/@fragment fn fsCobertura\(s: Salida\) -> @location\(0\) vec4f/);
    // Lo demás es igual: las dos sombrean con las mismas funciones.
    for (const v of [software, gpu]) for (const fn of ['fn pintarOpaco', 'fn pintarCobertura', '@vertex fn vs(', '@vertex fn vsSombra(']) expect(v).toContain(fn);
  });
});
