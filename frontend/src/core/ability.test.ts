import { describe, expect, it } from 'vitest';
import {
  ABILITY_LIMIT,
  abilityStep,
  exerciseDifficulty,
  HARD_CHANCE,
  isHard,
  KIND_DIFFICULTY,
  mergeAbility,
  parseAbility,
  successChance,
  updateAbility,
  type Ability,
} from './ability';
import type { Exercise } from './types';

const choice: Exercise = { kind: 'choice', prompt: '¿?', explain: '.', options: ['a', 'b', 'c'], answer: 0 };
const input: Exercise = { kind: 'input', prompt: 'Escribe', explain: '.', answers: ['x'] };

describe('la dificultad de un ejercicio', () => {
  it('reconocer es más fácil que producir: elegir < ordenar < encontrar el error < escribir', () => {
    expect(KIND_DIFFICULTY.choice).toBeLessThan(KIND_DIFFICULTY.match);
    expect(KIND_DIFFICULTY.match).toBeLessThan(KIND_DIFFICULTY.order);
    expect(KIND_DIFFICULTY.choice).toBeLessThan(KIND_DIFFICULTY.order);
    expect(KIND_DIFFICULTY.order).toBeLessThan(KIND_DIFFICULTY.bug);
    expect(KIND_DIFFICULTY.bug).toBeLessThan(KIND_DIFFICULTY.input);
  });

  it('sube a lo largo de la pista y en los jefes', () => {
    const start = exerciseDifficulty(choice, 0, false);
    const end = exerciseDifficulty(choice, 1, false);
    expect(end - start).toBeCloseTo(2);
    expect(exerciseDifficulty(choice, 0.5, true)).toBeGreaterThan(exerciseDifficulty(choice, 0.5, false));
    expect(exerciseDifficulty(input, 0.5, false)).toBeGreaterThan(exerciseDifficulty(choice, 0.5, false));
  });

  it('una posición fuera de 0..1 se lleva al borde', () => {
    expect(exerciseDifficulty(choice, -3, false)).toBe(exerciseDifficulty(choice, 0, false));
    expect(exerciseDifficulty(choice, 9, false)).toBe(exerciseDifficulty(choice, 1, false));
  });
});

describe('la probabilidad de acertar', () => {
  it('es 0,5 cuando la habilidad iguala la dificultad, y crece con la habilidad', () => {
    expect(successChance(0, 0)).toBeCloseTo(0.5);
    expect(successChance(1, 0)).toBeGreaterThan(0.7);
    expect(successChance(-1, 0)).toBeLessThan(0.3);
  });

  it('un ejercicio es difícil si la probabilidad queda bajo HARD_CHANCE', () => {
    expect(isHard(0, 0)).toBe(false);
    expect(successChance(0, 1)).toBeLessThan(HARD_CHANCE);
    expect(isHard(0, 1)).toBe(true);
  });
});

describe('la habilidad por pista (Elo)', () => {
  it('un acierto la sube y un error la baja, más cuanto más sorprende', () => {
    const right = updateAbility(undefined, [{ trackId: 'py', difficulty: 0, correct: true }]);
    const wrong = updateAbility(undefined, [{ trackId: 'py', difficulty: 0, correct: false }]);
    expect(right.py.rating).toBeGreaterThan(0);
    expect(wrong.py.rating).toBeLessThan(0);
    expect(right.py.answers).toBe(1);
    // Acertar uno fácil sorprende poco; acertar uno difícil, mucho.
    const easy = updateAbility(undefined, [{ trackId: 'py', difficulty: -2, correct: true }]);
    const hard = updateAbility(undefined, [{ trackId: 'py', difficulty: 2, correct: true }]);
    expect(hard.py.rating).toBeGreaterThan(easy.py.rating);
  });

  it('se mueve rápido al principio y se asienta con las respuestas', () => {
    expect(abilityStep(0)).toBeGreaterThan(abilityStep(50));
    expect(abilityStep(50)).toBeGreaterThan(abilityStep(500));
    expect(abilityStep(100_000)).toBeGreaterThan(0);
  });

  it('cada pista lleva la suya y no toca las otras', () => {
    const before: Record<string, Ability> = { go: { rating: 1.5, answers: 40 } };
    const after = updateAbility(before, [{ trackId: 'py', difficulty: 0, correct: true }]);
    expect(after.go).toEqual(before.go);
    expect(after.py.answers).toBe(1);
    expect(before).toEqual({ go: { rating: 1.5, answers: 40 } });
  });

  it('acertar todo la hace crecer, pero no más allá del tope', () => {
    let a: Record<string, Ability> | undefined;
    for (let i = 0; i < 2000; i++) a = updateAbility(a, [{ trackId: 'py', difficulty: 3.9, correct: true }]);
    expect(a!.py.rating).toBeLessThanOrEqual(ABILITY_LIMIT);
    expect(a!.py.rating).toBeGreaterThan(3);
  });

  it('guarda el rating con dos decimales (el progreso viaja como JSON)', () => {
    const a = updateAbility(undefined, [{ trackId: 'py', difficulty: 0.123, correct: true }]);
    expect(a.py.rating).toBe(Math.round(a.py.rating * 100) / 100);
  });

  it('sin respuestas, devuelve lo mismo', () => {
    const before = { py: { rating: 1, answers: 3 } };
    expect(updateAbility(before, [])).toBe(before);
  });
});

describe('fusionar y leer la habilidad', () => {
  it('de cada pista queda la que tiene más respuestas', () => {
    const a = { py: { rating: 1, answers: 30 }, go: { rating: -1, answers: 2 } };
    const b = { py: { rating: 2, answers: 10 }, rust: { rating: 0.5, answers: 4 } };
    expect(mergeAbility(a, b)).toEqual({ py: { rating: 1, answers: 30 }, go: { rating: -1, answers: 2 }, rust: { rating: 0.5, answers: 4 } });
    expect(mergeAbility(b, a)).toEqual(mergeAbility(a, b));
  });

  it('descarta lo que el servidor rechazaría y conserva el resto', () => {
    expect(
      parseAbility({
        py: { rating: 1.25, answers: 3 },
        'No Kebab': { rating: 1, answers: 1 },
        go: { rating: 'alto', answers: 1 },
        c: { rating: 99, answers: 1 },
        sql: { rating: 0, answers: -1 },
        js: { rating: 0, answers: 1, extra: true },
      }),
    ).toEqual({ py: { rating: 1.25, answers: 3 } });
    expect(parseAbility('nada')).toBeUndefined();
    expect(parseAbility({})).toBeUndefined();
  });
});
