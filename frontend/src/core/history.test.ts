import { describe, expect, it } from 'vitest';
import { addToHistory, mergeFrozenDays, mergeHistory } from './history';

describe('historial recuperado', () => {
  it('no pierde la XP por una clave de fecha corrupta', () => {
    expect(mergeHistory({ '2026-02-30': 80, '2026-02-25': 3 }, { zzzz: 100, '2026-02-25': 7 })).toEqual({ '2026-02-25': 7 });
  });

  it('quita días cubiertos imposibles sin perder los válidos', () => {
    expect(mergeFrozenDays(['2026-02-25', '2026-02-30'], ['zzzz', '2026-02-25'])).toEqual(['2026-02-25']);
  });
});

describe('historial al jugar', () => {
  it('conserva la XP válida pero no vuelve a guardar una fecha imposible', () => {
    const saved = { '2026-02-28': 5, '2026-02-30': 80, '2026-03-01': 7 };
    expect(addToHistory(saved, '2026-03-01', 3)).toEqual({ '2026-02-28': 5, '2026-03-01': 10 });
  });
});
