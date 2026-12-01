// @vitest-environment jsdom
// Las reglas de las Transmisiones sin pantalla: la semilla del dispositivo, la entrada, cómo se compara una respuesta,
// las estrellas y lo que se recuerda de un día a medio resolver.

import { beforeEach, describe, expect, it } from 'vitest';
import { TRANSMISIONES } from './days';
import { deviceSeed, inputFor, loadDay, openingText, sameAnswer, saveDay, transmisionResult } from './rules';

beforeEach(() => window.localStorage.clear());

describe('la entrada de cada dispositivo', () => {
  it('la semilla se crea una vez y se recuerda', () => {
    const seed = deviceSeed();
    expect(seed).toMatch(/^[a-z0-9]{1,32}$/);
    expect(deviceSeed()).toBe(seed);
    window.localStorage.setItem('poliglota.transmisiones.semilla', 'no vale!');
    expect(deviceSeed()).not.toBe('no vale!');
  });

  it('la misma semilla da la misma entrada, y otra semilla u otro día, otra', () => {
    const [d1, d2] = TRANSMISIONES;
    expect(inputFor(d1, 'abc')).toBe(inputFor(d1, 'abc'));
    expect(inputFor(d1, 'abc')).not.toBe(inputFor(d1, 'abd'));
    expect(inputFor(d2, 'abc')).not.toBe(inputFor(d1, 'abc'));
  });
});

describe('respuestas', () => {
  it('se ignoran los espacios de los extremos y, en un número, los separadores para leerlo', () => {
    expect(sameAnswer(' 1234567 ', 1234567)).toBe(true);
    expect(sameAnswer('1 234 567', 1234567)).toBe(true);
    expect(sameAnswer('1_234_567', 1234567)).toBe(true);
    // Un punto o una coma pueden ser decimales: no se adivina.
    expect(sameAnswer('1.234.567', 1234567)).toBe(false);
    expect(sameAnswer('1234568', 1234567)).toBe(false);
    expect(sameAnswer('NAVE', 'NAVE')).toBe(true);
    expect(sameAnswer('nave', 'NAVE')).toBe(false);
  });

  it('estrellas: 3 sin respuestas equivocadas, 2 con una o dos, 1 con más', () => {
    expect(transmisionResult(0)).toEqual({ stars: 3, detail: 'sin respuestas equivocadas' });
    expect(transmisionResult(1)).toEqual({ stars: 2, detail: 'con 1 respuesta equivocada' });
    expect(transmisionResult(2).stars).toBe(2);
    expect(transmisionResult(5)).toEqual({ stars: 1, detail: 'con 5 respuestas equivocadas' });
  });
});

describe('un día a medio resolver', () => {
  it('se recuerda con su semilla; con otra semilla empieza de cero', () => {
    expect(loadDay('baterias', 's1')).toEqual({ seed: 's1', part1: false, part2: false, wrong: 0 });
    saveDay('baterias', { seed: 's1', part1: true, part2: false, wrong: 2 });
    expect(loadDay('baterias', 's1')).toEqual({ seed: 's1', part1: true, part2: false, wrong: 2 });
    expect(loadDay('baterias', 's2')).toEqual({ seed: 's2', part1: false, part2: false, wrong: 0 });
  });

  it('lo que está roto o no tiene sentido se lee como un día nuevo o se corrige', () => {
    window.localStorage.setItem('poliglota.transmisiones.baterias', '{roto');
    expect(loadDay('baterias', 's1').part1).toBe(false);
    window.localStorage.setItem('poliglota.transmisiones.baterias', JSON.stringify({ seed: 's1', part1: false, part2: true, wrong: -3 }));
    expect(loadDay('baterias', 's1')).toEqual({ seed: 's1', part1: false, part2: false, wrong: 0 });
  });
});

it('dice cuándo llega un día', () => {
  expect(openingText('2026-12-05')).toBe('5 de diciembre');
  expect(openingText('2026-12-12')).toBe('12 de diciembre');
});
