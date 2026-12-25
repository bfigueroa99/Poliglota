import { describe, expect, it } from 'vitest';
import { emptyProgress, mergeProgress, setDailyGoal, setStreakGoal, type Progress } from './game';
import { parseGoalTimes } from './goalTimes';
import { parseProgress } from './storage';

const at = (minute: number) => new Date(Date.UTC(2026, 11, 25, 12, minute));
const both = (a: Progress, b: Progress) => [mergeProgress(a, b), mergeProgress(b, a)];

describe('las metas de dos dispositivos: vale la última que se eligió', () => {
  it('quitar la meta de racha no la trae de vuelta el otro dispositivo, y ponerla de nuevo sí vale', () => {
    const phone = setStreakGoal(emptyProgress(), 30, at(0));
    const laptop = setStreakGoal(phone, null, at(5));
    for (const p of both(phone, laptop)) expect('streakGoal' in p).toBe(false);
    const again = setStreakGoal(laptop, 7, at(9));
    for (const p of both(phone, again)) expect(p.streakGoal).toEqual({ days: 7 });
  });

  it('una meta de racha más corta elegida después le gana a la larga', () => {
    const phone = setStreakGoal(emptyProgress(), 100, at(0));
    for (const p of both(phone, setStreakGoal(phone, 14, at(5)))) expect(p.streakGoal).toEqual({ days: 14 });
  });

  it('la misma meta cumplida en el otro dispositivo queda cumplida; otra más vieja no la cumple', () => {
    const phone = setStreakGoal(emptyProgress(), 7, at(0));
    const reached: Progress = { ...phone, streakGoal: { days: 7, reached: '2026-12-25' } };
    for (const p of both(phone, reached)) expect(p.streakGoal).toEqual({ days: 7, reached: '2026-12-25' });
    for (const p of both(reached, setStreakGoal(phone, 14, at(5)))) expect(p.streakGoal).toEqual({ days: 14 });
  });

  it('volver a elegir la misma meta no la da por cumplida con lo de antes', () => {
    const on = (day: number) => new Date(2026, 11, day, 12);
    const old: Progress = { ...setStreakGoal(emptyProgress(), 7, on(1)), streakGoal: { days: 7, reached: '2026-12-08' } };
    const again = setStreakGoal(old, 7, on(20));
    for (const p of both(old, again)) expect(p.streakGoal).toEqual({ days: 7 });
    // Cumplida en el otro después de elegirla aquí, sí.
    const later: Progress = { ...old, streakGoal: { days: 7, reached: '2026-12-21' } };
    for (const p of both(later, again)) expect(p.streakGoal).toEqual({ days: 7, reached: '2026-12-21' });
  });

  it('la meta diaria elegida llega a un navegador nuevo, y la última elección gana', () => {
    const phone = setDailyGoal(emptyProgress(), 100, at(0));
    for (const p of both(emptyProgress(), phone)) expect(p.dailyGoal).toBe(100);
    for (const p of both(phone, setDailyGoal(emptyProgress(), 50, at(5)))) expect(p.dailyGoal).toBe(50);
  });

  it('sin fechas (de antes de anotarlas): la diaria elegida le gana a la de entrada, y entre dos elegidas queda la de aquí', () => {
    const old = (dailyGoal: number): Progress => ({ ...emptyProgress(), dailyGoal });
    for (const p of both(old(50), old(200))) expect(p.dailyGoal).toBe(200);
    expect(mergeProgress(old(20), old(200)).dailyGoal).toBe(20);
    expect('goalsAt' in mergeProgress(old(20), old(200))).toBe(false);
    // Una elección con fecha le gana a una sin ella.
    for (const p of both(old(200), setDailyGoal(old(200), 50, at(0)))) expect(p.dailyGoal).toBe(50);
  });

  it('las dos fechas se fusionan por separado, y fusionar de nuevo no cambia nada', () => {
    const a = setDailyGoal(setStreakGoal(emptyProgress(), 7, at(9)), 20, at(1));
    const b = setDailyGoal(setStreakGoal(emptyProgress(), 30, at(2)), 200, at(8));
    for (const p of both(a, b)) {
      expect([p.streakGoal, p.dailyGoal]).toEqual([{ days: 7 }, 200]);
      expect(p.goalsAt).toEqual({ daily: at(8).toISOString(), streak: at(9).toISOString() });
      expect(mergeProgress(p, a)).toEqual(p);
    }
  });

  it('al leer, una fecha que el servidor rechazaría se olvida', () => {
    const now = at(0).toISOString();
    expect(parseGoalTimes({ daily: now, streak: 'ayer', otra: now })).toEqual({ daily: now });
    for (const bad of [null, [], 'hoy', {}, { daily: 3 }]) expect(parseGoalTimes(bad)).toBeUndefined();
    expect('goalsAt' in parseProgress(JSON.stringify({ ...emptyProgress(), goalsAt: { daily: 'zzzz' } }))!).toBe(false);
  });
});
