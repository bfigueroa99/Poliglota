import { describe, expect, it } from 'vitest';
import { applyLegendary, applyOutcome, emptyProgress, levelKey, type LevelOutcome, type Progress } from './game';
import { gradeCount, MEDAL_GRADES, medalGrade, medalGrades, nextMedal } from './medals';
import type { TrackLike } from './types';

// Dos mundos con un jefe cada uno.
const T: TrackLike = {
  id: 't',
  worlds: [
    { levels: [{ id: 'a1', title: 'A1' }, { id: 'aJ', title: 'AJ', boss: true }] },
    { levels: [{ id: 'b1', title: 'B1' }, { id: 'bJ', title: 'BJ', boss: true }] },
  ],
};
const ALL = ['a1', 'aJ', 'b1', 'bJ'];
const NOW = new Date('2026-12-01T10:00:00Z');

const record = (stars: number, extra: object = {}) => ({ stars, completions: 1, firstAt: 'x', lastAt: 'x', ...extra });
const played = (ids: string[], stars = 1): Progress => {
  const p = emptyProgress();
  for (const id of ids) p.levels[levelKey(T.id, id)] = record(stars);
  return p;
};
const skipped = (ids: string[]): Progress => {
  const p = emptyProgress();
  for (const id of ids) p.levels[levelKey(T.id, id)] = record(0, { skipped: true });
  return p;
};
const legendaryBosses = (p: Progress): Progress => {
  for (const id of ['aJ', 'bJ']) p.levels[levelKey(T.id, id)] = record(3, { legendary: true });
  return p;
};
const outcomeFor = (levelId: string): LevelOutcome => ({
  trackId: T.id,
  levelId,
  boss: levelId.endsWith('J'),
  exercises: 5,
  mistakes: 0,
  overPar: 0,
  underPar: 0,
  maxCombo: 5,
});

describe('medallas por pista', () => {
  it('sin el jefe del primer mundo no hay medalla', () => expect(medalGrade(played(['a1']), T)).toBeNull());
  it('bronce con el jefe del primer mundo', () => expect(medalGrade(played(['a1', 'aJ']), T)).toBe('bronce'));
  it('un jefe saltado con la prueba no da bronce', () => expect(medalGrade(skipped(['aJ']), T)).toBeNull());
  it('un mundo sin jefe usa su último nivel', () => {
    const noBoss: TrackLike = { id: 't', worlds: [{ levels: [{ id: 'a1', title: '' }, { id: 'a2', title: '' }] }] };
    expect(medalGrade(played(['a1']), noBoss)).toBeNull();
    expect(medalGrade(played(['a2']), noBoss)).toBe('bronce');
  });
  it('plata, oro y épica', () => {
    expect(medalGrade(played(ALL, 2), T)).toBe('plata');
    expect(medalGrade(played(ALL, 3), T)).toBe('oro');
    expect(medalGrade(legendaryBosses(played(ALL, 3)), T)).toBe('epica');
  });
  it('la épica pide legendario en todos los jefes', () => {
    const p = played(ALL, 3);
    p.levels[levelKey(T.id, 'aJ')] = record(3, { legendary: true });
    expect(medalGrade(p, T)).toBe('oro');
  });
  it('el avance hacia el grado siguiente', () => {
    expect(nextMedal(played(['a1', 'aJ', 'b1']), T)).toEqual({ grade: 'plata', current: 3, target: ALL.length });
    expect(nextMedal(legendaryBosses(played(ALL, 3)), T)).toBeNull();
    expect(nextMedal(played(['a1']), T)).toEqual({ grade: 'bronce', current: 0, target: 1 });
    expect(nextMedal(played(ALL, 2), T)).toEqual({ grade: 'oro', current: 0, target: 4 });
    expect(nextMedal(played(ALL, 3), T)).toEqual({ grade: 'epica', current: 0, target: 2 });
  });
  it('medalGrades solo lista las ganadas y gradeCount cuenta de 0 a 4', () => {
    const other: TrackLike = { id: 'u', worlds: [{ levels: [{ id: 'x', title: '' }] }] };
    expect(medalGrades(played(['a1', 'aJ']), [T, other])).toEqual({ t: 'bronce' });
    expect(MEDAL_GRADES.map(gradeCount)).toEqual([1, 2, 3, 4]);
    expect(gradeCount(null)).toBe(0);
  });
  it('una partida que sube de grado lo anuncia una vez', () => {
    const r = applyOutcome(played(['a1']), outcomeFor('aJ'), [T], NOW);
    expect(r.newMedals).toEqual([{ trackId: T.id, grade: 'bronce' }]);
    expect(applyOutcome(r.progress, outcomeFor('aJ'), [T], NOW).newMedals).toEqual([]);
  });
  it('la primera épica se anuncia y da el logro Épica', () => {
    const before = played(ALL, 3);
    before.levels[levelKey(T.id, 'aJ')] = record(3, { legendary: true });
    const r = applyLegendary(before, outcomeFor('bJ'), [T], NOW);
    expect(r.newMedals).toEqual([{ trackId: T.id, grade: 'epica' }]);
    expect(r.newAchievements.map((a) => a.id)).toContain('epica');
  });
});
