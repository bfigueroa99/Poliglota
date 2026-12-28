import { describe, expect, it } from 'vitest';
import { CELEBRATION_DAYS, SHARED_MILESTONES, sharedMilestone } from './friendStreak';

describe('el festejo de la racha compartida', () => {
  it('festeja 7, 30 y 100 días', () => {
    expect(SHARED_MILESTONES).toEqual([7, 30, 100]);
    expect(sharedMilestone(7)).toBe(7);
    expect(sharedMilestone(30)).toBe(30);
    expect(sharedMilestone(100)).toBe(100);
  });

  it('antes del primero no hay nada que festejar', () => {
    for (const days of [0, 1, 6]) expect(sharedMilestone(days)).toBeNull();
  });

  it('dura una semana desde el día en que se cumplió, y después se apaga', () => {
    expect(CELEBRATION_DAYS).toBe(7);
    expect(sharedMilestone(13)).toBe(7);
    expect(sharedMilestone(14)).toBeNull();
    expect(sharedMilestone(29)).toBeNull();
    expect(sharedMilestone(36)).toBe(30);
    expect(sharedMilestone(37)).toBeNull();
    expect(sharedMilestone(106)).toBe(100);
    expect(sharedMilestone(107)).toBeNull();
    expect(sharedMilestone(1000)).toBeNull();
  });

  it('una racha que saltó varios días de una vez (con la recuperación) igual ve el que pasó', () => {
    expect(sharedMilestone(9)).toBe(7);
  });

  it('lo que no es un número de días no festeja nada', () => {
    for (const days of [Number.NaN, -7, 7.5, Infinity]) expect(sharedMilestone(days)).toBeNull();
  });
});
