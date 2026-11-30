// La mejor carrera de cada texto, guardada en el dispositivo: solo si mejoró, y leída con tolerancia.

import { afterEach, describe, expect, it, vi } from 'vitest';
import { improves, loadGhost, MAX_GHOST_CHARS, MAX_GHOST_MS, parseGhosts, saveGhostIfBetter, validTimes } from './storage';

const KEY = 'poliglota:fantasmas:v1';

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Un localStorage en memoria. */
function memoryStorage(): Map<string, string> {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  return store;
}

const run = (finish: number, length = 4) => Array.from({ length }, (_, i) => Math.round((finish * i) / (length - 1)));

describe('guardar el fantasma', () => {
  it('la primera carrera siempre queda: no hay otro tiempo que mejorar', () => {
    const store = memoryStorage();
    expect(loadGhost('haiku', 4)).toBeNull();
    expect(saveGhostIfBetter('haiku', run(3000))).toBe(true);
    expect([...store.keys()]).toEqual([KEY]);
    expect(loadGhost('haiku', 4)).toEqual(run(3000));
  });

  it('después, solo si mejoró el tiempo', () => {
    memoryStorage();
    saveGhostIfBetter('haiku', run(3000));
    expect(saveGhostIfBetter('haiku', run(3500))).toBe(false);
    expect(saveGhostIfBetter('haiku', run(3000))).toBe(false);
    expect(loadGhost('haiku', 4)).toEqual(run(3000));
    expect(saveGhostIfBetter('haiku', run(2500))).toBe(true);
    expect(loadGhost('haiku', 4)).toEqual(run(2500));
  });

  it('cada texto tiene el suyo', () => {
    memoryStorage();
    saveGhostIfBetter('haiku', run(3000));
    saveGhostIfBetter('podio', run(9000, 6));
    expect(loadGhost('haiku', 4)).toEqual(run(3000));
    expect(loadGhost('podio', 6)).toEqual(run(9000, 6));
  });

  it('un texto que cambió de largo no usa el fantasma viejo, y la carrera nueva lo reemplaza', () => {
    memoryStorage();
    saveGhostIfBetter('haiku', run(3000));
    expect(loadGhost('haiku', 5)).toBeNull();
    expect(saveGhostIfBetter('haiku', run(9000, 5))).toBe(true);
    expect(loadGhost('haiku', 5)).toEqual(run(9000, 5));
  });

  it('no guarda tiempos que no se podrían reproducir', () => {
    memoryStorage();
    expect(saveGhostIfBetter('haiku', [])).toBe(false);
    expect(saveGhostIfBetter('haiku', [0, 300, 200])).toBe(false);
    expect(saveGhostIfBetter('haiku', Array.from({ length: MAX_GHOST_CHARS + 1 }, (_, i) => i * 100))).toBe(false);
    expect(loadGhost('haiku', 3)).toBeNull();
  });

  it('sin almacenamiento, no guarda ni falla: se juega contra el rival', () => {
    const fail = () => {
      throw new Error('bloqueado');
    };
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail });
    expect(loadGhost('haiku', 4)).toBeNull();
    expect(saveGhostIfBetter('haiku', run(3000))).toBe(false);
  });

  it('comparar: mejora si no hay otra, si la otra es de otro largo o si llega antes', () => {
    expect(improves(run(3000), null)).toBe(true);
    expect(improves(run(3000), run(1000, 6))).toBe(true);
    expect(improves(run(2999), run(3000))).toBe(true);
    expect(improves(run(3000), run(3000))).toBe(false);
    expect(improves([5, 1], null)).toBe(false);
  });
});

describe('leer lo guardado, con tolerancia', () => {
  it('lo que no es un objeto de carreras es como no tener nada', () => {
    for (const raw of [null, '', 'no es json', '[1, 2]', 'null', '"a"', '42', '{"haiku": "rápido"}']) expect(parseGhosts(raw)).toEqual({});
  });

  it('descarta carrera por carrera lo que no entiende y se queda con lo bueno', () => {
    const data = {
      bueno: [0, 120, 300],
      'otro-bueno': [0],
      desordenado: [0, 300, 200],
      negativo: [-5, 100],
      decimales: [0, 10.5],
      'con-texto': [0, '100'],
      nulo: [0, null],
      infinito: [0, 1e400],
      vacio: [],
      eterno: [0, MAX_GHOST_MS + 1],
      'sin-llegada': [0, 0, 0],
      largo: Array.from({ length: MAX_GHOST_CHARS + 1 }, (_, i) => i),
      'Mal Id': [0, 100],
      objeto: { 0: 0, 1: 100 },
    };
    expect(parseGhosts(JSON.stringify(data))).toEqual({ bueno: [0, 120, 300], 'otro-bueno': [0] });
  });

  it('un dato roto en el almacenamiento no rompe la carga ni impide guardar encima', () => {
    const store = memoryStorage();
    store.set(KEY, '{"haiku": [0, 100, "x"], "podio": [0, 50, 90');
    expect(loadGhost('haiku', 3)).toBeNull();
    expect(saveGhostIfBetter('haiku', [0, 100, 200])).toBe(true);
    expect(JSON.parse(store.get(KEY) ?? '')).toEqual({ haiku: [0, 100, 200] });
  });

  it('los tiempos válidos: enteros, en orden, de 1 a MAX_GHOST_CHARS y con llegada después de largar', () => {
    expect(validTimes([0, 0, 1])).toBe(true);
    expect(validTimes([0])).toBe(true);
    expect(validTimes([0, 0])).toBe(false);
    expect(validTimes('0,1')).toBe(false);
  });
});
