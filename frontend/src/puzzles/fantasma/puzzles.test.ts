// Los textos de la carrera: cada uno se puede escribir en el teclado de la app y la dificultad crece.

import { describe, expect, it } from 'vitest';
import { validateExercise } from '../../content/validate';
import { KEYBOARD_LAYOUTS } from '../../core/keyboardLayout';
import { planFor } from '../../ui/Keyboard';
import { fantasma } from './index';
import { GHOST_PUZZLES } from './puzzles';

/** Los signos de un texto: lo que no es letra, número, espacio ni salto de línea. */
const signs = (text: string) => [...text].filter((ch) => !/[\p{L}\p{N} \n]/u.test(ch)).length;

describe('los textos de la carrera contra el fantasma', () => {
  it('son ocho, con ids únicos en kebab-case y título', () => {
    expect(GHOST_PUZZLES).toHaveLength(8);
    const ids = GHOST_PUZZLES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of GHOST_PUZZLES) {
      expect(p.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(p.title.trim()).not.toBe('');
    }
  });

  it.each(GHOST_PUZZLES.map((p) => [p.id, p] as const))('«%s» es un texto de mecanografía válido, de 80 a 250 caracteres', (_, p) => {
    expect(p.text.length).toBeGreaterThanOrEqual(80);
    expect(p.text.length).toBeLessThanOrEqual(250);
    // Un carácter por unidad de texto: el motor de mecanografía avanza por posiciones del string.
    expect([...p.text]).toHaveLength(p.text.length);
    expect(validateExercise({ kind: 'typing', prompt: p.title, explain: 'Carrera contra el fantasma.', text: p.text, targetWpm: p.rivalWpm })).toEqual([]);
  });

  it.each(GHOST_PUZZLES.map((p) => [p.id, p] as const))('«%s» se puede escribir en los dos teclados de la pantalla (Latinoamérica y España)', (_, p) => {
    for (const layout of KEYBOARD_LAYOUTS) {
      const missing = [...new Set(p.text)].filter((ch) => planFor(ch, layout).finger === null);
      expect(missing, layout).toEqual([]);
    }
    // Las teclas muertas sueltas (^, `, ~, ´, ¨) piden una segunda tecla según el sistema: mejor no.
    expect(p.text).not.toMatch(/[\^`~´¨]/);
  });

  it('la dificultad crece: el rival corre más rápido y aparecen mayúsculas, signos y código', () => {
    const wpm = GHOST_PUZZLES.map((p) => p.rivalWpm);
    expect(wpm[0]).toBe(25);
    expect(wpm.at(-1)).toBe(50);
    for (let i = 1; i < wpm.length; i++) expect(wpm[i]).toBeGreaterThan(wpm[i - 1]);

    const levels = GHOST_PUZZLES.map((p) => p.difficulty);
    expect(levels).toEqual([...levels].sort());
    expect(new Set(levels)).toEqual(new Set([1, 2, 3]));

    const byLevel = (d: number) => GHOST_PUZZLES.filter((p) => p.difficulty === d);
    for (const p of byLevel(1)) expect(p.text).toBe(p.text.toLowerCase());
    expect(GHOST_PUZZLES[0].text).toMatch(/^[a-zñ \n]+$/);
    for (const p of byLevel(2)) expect(p.text).toMatch(/[A-ZÁÉÍÓÚÑ]/);
    for (const p of byLevel(3)) expect(p.text).toMatch(/[()[\]{}=<>]/);
    const mean = (d: number) => byLevel(d).reduce((sum, p) => sum + signs(p.text) / p.text.length, 0) / byLevel(d).length;
    expect(mean(2)).toBeGreaterThan(mean(1));
    expect(mean(3)).toBeGreaterThan(mean(2));
  });

  it('el tipo cumple el contrato común', () => {
    expect(fantasma.id).toBe('fantasma');
    expect(fantasma.puzzles).toBe(GHOST_PUZZLES);
    expect(fantasma.name).toBe('Carrera contra el fantasma');
    expect(fantasma.tagline.trim()).not.toBe('');
    expect(fantasma.howTo).toMatch(/Revancha/);
  });
});
