import { describe, expect, it } from 'vitest';
import { chooseGoal, goalChoices, goalStatus, mergeGoals, parseGoal, reachGoal, STREAK_GOALS } from './streakGoal';

describe('la meta de racha', () => {
  it('se elige entre las que la racha todavía no alcanza', () => {
    expect(goalChoices(0)).toEqual([...STREAK_GOALS]);
    expect(goalChoices(7)).toEqual([14, 30, 50, 100, 365]);
    expect(goalChoices(400)).toEqual([]);
    expect(chooseGoal(undefined, 14, 3)).toEqual({ days: 14 });
    // Una que ya alcanzó, o que no está en la lista, no cambia nada.
    expect(chooseGoal({ days: 30 }, 7, 9)).toEqual({ days: 30 });
    expect(chooseGoal(undefined, 10, 0)).toBeUndefined();
    // Elegir otra borra la cumplida; null la quita.
    expect(chooseGoal({ days: 7, reached: '2026-12-01' }, 14, 8)).toEqual({ days: 14 });
    expect(chooseGoal({ days: 7 }, null, 2)).toBeUndefined();
  });

  it('dice cuánto lleva y cuánto le falta; cumplida, lleva todo aunque la racha se corte', () => {
    expect(goalStatus(undefined, 3)).toBeNull();
    expect(goalStatus({ days: 14 }, 5)).toEqual({ days: 14, current: 5, left: 9, reached: false });
    expect(goalStatus({ days: 7, reached: '2026-12-01' }, 0)).toEqual({ days: 7, current: 7, left: 0, reached: true });
  });

  it('se cumple el día en que la racha llega, una sola vez', () => {
    expect(reachGoal({ days: 7 }, 6, '2026-12-01')).toEqual({ goal: { days: 7 }, reached: null });
    expect(reachGoal({ days: 7 }, 7, '2026-12-02')).toEqual({ goal: { days: 7, reached: '2026-12-02' }, reached: 7 });
    expect(reachGoal({ days: 7, reached: '2026-12-02' }, 8, '2026-12-03')).toEqual({ goal: { days: 7, reached: '2026-12-02' }, reached: null });
    expect(reachGoal(undefined, 9, '2026-12-03')).toEqual({ goal: undefined, reached: null });
  });

  it('entre dos dispositivos queda la más larga; con la misma, la cumplida primero', () => {
    expect(mergeGoals({ days: 7 }, undefined)).toEqual({ days: 7 });
    expect(mergeGoals({ days: 7, reached: '2026-12-01' }, { days: 14 })).toEqual({ days: 14 });
    expect(mergeGoals({ days: 14, reached: '2026-12-05' }, { days: 14, reached: '2026-12-04' })).toEqual({ days: 14, reached: '2026-12-04' });
    expect(mergeGoals({ days: 14 }, { days: 14, reached: '2026-12-04' })).toEqual({ days: 14, reached: '2026-12-04' });
  });

  it('al leer, lo que el servidor rechazaría se descarta', () => {
    expect(parseGoal({ days: 30, reached: '2026-12-01' })).toEqual({ days: 30, reached: '2026-12-01' });
    expect(parseGoal({ days: 30, reached: '2026-11-31' })).toEqual({ days: 30 });
    expect(parseGoal({ days: 10 })).toBeUndefined();
    expect(parseGoal({ days: 7, extra: 1 })).toBeUndefined();
    expect(parseGoal([7])).toBeUndefined();
    expect(parseGoal('7')).toBeUndefined();
  });
});
