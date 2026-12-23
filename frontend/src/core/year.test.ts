import { describe, expect, it } from 'vitest';
import { addFrozenDays, addToHistory } from './history';
import { emptyProgress, levelKey, type Progress } from './game';
import { addDays } from './review';
import { seasonYear, yearShareText, yearSummary } from './year';

const T = {
  id: 't',
  name: 'Pista T',
  worlds: [{ levels: [{ id: 'a', title: 'A' }, { id: 'j', title: 'J', boss: true }] }],
};
const U = { id: 'u', name: 'Pista U', worlds: [{ levels: [{ id: 'a', title: 'A' }] }] };

// Al mediodía UTC: el mismo día en cualquier huso de América y de Europa.
const at = (day: string) => `${day}T12:00:00Z`;
const level = (day: string, extra: object = {}) => ({ stars: 1, completions: 1, firstAt: at(day), lastAt: at(day), ...extra });
const withHistory = (history: Record<string, number>, extra: Partial<Progress> = {}): Progress => ({ ...emptyProgress(), history, ...extra });

describe('yearSummary', () => {
  it('un año sin días jugados no tiene resumen', () => {
    expect(yearSummary(emptyProgress(), [T], 2026)).toBeNull();
    // Lo del año anterior no cuenta para este.
    expect(yearSummary(withHistory({ '2025-12-30': 40 }), [T], 2026)).toBeNull();
  });

  it('suma días, XP y el mes con más XP solo del año pedido', () => {
    const p = withHistory({ '2025-12-31': 999, '2026-02-01': 30, '2026-02-02': 30, '2026-05-10': 50, '2026-05-11': 5 });
    const s = yearSummary(p, [T], 2026)!;
    expect(s.daysPlayed).toBe(4);
    expect(s.xp).toBe(115);
    expect(s.bestMonth).toEqual({ month: '2026-02', xp: 60 });
  });

  it('con un empate, el mejor mes es el primero', () => {
    const s = yearSummary(withHistory({ '2026-07-01': 20, '2026-03-01': 20 }), [T], 2026)!;
    expect(s.bestMonth.month).toBe('2026-03');
  });

  it('una racha que cruza el 1 de enero se reparte entre los dos años', () => {
    const history: Record<string, number> = {};
    for (const d of ['2025-12-29', '2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02']) history[d] = 10;
    history['2026-03-01'] = 10;
    const p = withHistory(history);
    expect(yearSummary(p, [T], 2025)!.longestStreak).toBe(3);
    expect(yearSummary(p, [T], 2026)!.longestStreak).toBe(2);
  });

  it('un día recuperado o cubierto sostiene la racha sin alargarla; uno sin jugar la corta', () => {
    const history = { '2026-04-01': 10, '2026-04-02': 10, '2026-04-04': 10, '2026-04-06': 10, '2026-04-08': 10 };
    // Sin nada que cubra, cada hueco corta: la más larga es la de los dos primeros días.
    expect(yearSummary(withHistory(history), [T], 2026)!.longestStreak).toBe(2);
    // El 3 se recuperó jugando y el 5 lo cubrió un protector: la racha llega al 6 con 4 días jugados, y el 7 la corta.
    const p = withHistory(history, { repairedDays: ['2026-04-03'], frozenDays: ['2026-04-05'] });
    expect(yearSummary(p, [T], 2026)!.longestStreak).toBe(4);
  });

  it('un día que dio XP sin sumar a la racha cuenta como jugado pero no alarga la racha', () => {
    const p = withHistory({ '2026-06-01': 10, '2026-06-02': 10, '2026-06-03': 10 }, { offStreakDays: ['2026-06-02'] });
    const s = yearSummary(p, [T], 2026)!;
    expect(s.daysPlayed).toBe(3);
    expect(s.longestStreak).toBe(1);
  });

  it('cuenta los niveles nuevos del año, sin los saltados, y las pistas terminadas ese año', () => {
    const p = withHistory({ '2026-08-01': 10 });
    p.levels[levelKey('t', 'a')] = level('2025-11-01');
    p.levels[levelKey('t', 'j')] = level('2026-08-01');
    p.levels[levelKey('u', 'a')] = level('2026-08-01', { skipped: true });
    const s = yearSummary(p, [T, U], 2026)!;
    expect(s.levels).toBe(1);
    // T se terminó en 2026 (su último nivel pendiente); U solo se saltó con la prueba, no se terminó jugando.
    expect(s.tracks).toEqual(['Pista T']);
    expect(yearSummary({ ...p, history: { '2025-11-01': 10 } }, [T, U], 2025)!.tracks).toEqual([]);
  });

  it('lo más alto del año: una certificación de ese año gana a una medalla', () => {
    const p = withHistory({ '2026-08-01': 10 });
    p.levels[levelKey('t', 'a')] = level('2026-08-01');
    p.levels[levelKey('t', 'j')] = level('2026-08-01');
    expect(yearSummary(p, [T, U], 2026)!.highlight).toEqual({ kind: 'medal', grade: 'plata', trackName: 'Pista T' });
    p.certificates = { u: { at: at('2026-09-01'), name: 'Ana' } };
    expect(yearSummary(p, [T, U], 2026)!.highlight).toEqual({ kind: 'certificate', trackName: 'Pista U' });
    // Una certificación de otro año no es de este.
    p.certificates = { u: { at: at('2025-09-01'), name: 'Ana' } };
    expect(yearSummary(p, [T, U], 2026)!.highlight?.kind).toBe('medal');
  });

  it('un nivel saltado con la prueba cuenta como nuevo el año en que se jugó, y la pista se termina ese año', () => {
    const p = withHistory({ '2025-06-10': 10, '2026-03-01': 10 });
    p.levels[levelKey('t', 'a')] = level('2025-06-10');
    p.levels[levelKey('t', 'j')] = { ...level('2025-06-10'), lastAt: at('2026-03-01'), playedAt: at('2026-03-01') };
    const y2025 = yearSummary(p, [T], 2025)!;
    expect(y2025.levels).toBe(1);
    expect(y2025.tracks).toEqual([]);
    const y2026 = yearSummary(p, [T], 2026)!;
    expect(y2026.levels).toBe(1);
    expect(y2026.tracks).toEqual(['Pista T']);
  });

  it('la medalla de un año es la que se tenía al terminar ese año, no la de hoy', () => {
    // El jefe se venció el 10 de enero de 2027: en 2026 la pista no tenía medalla.
    const p = withHistory({ '2026-08-01': 10, '2027-01-10': 10 });
    p.levels[levelKey('t', 'a')] = level('2026-08-01');
    p.levels[levelKey('t', 'j')] = level('2027-01-10');
    expect(yearSummary(p, [T], 2026)!.highlight).toBeNull();
    expect(yearSummary(p, [T], 2027)!.highlight).toEqual({ kind: 'medal', grade: 'plata', trackName: 'Pista T' });
  });

  it('una medalla que subió ese año en una pista empezada antes es lo más alto de ese año', () => {
    // El jefe (el bronce) en 2025; el último nivel (la plata) en 2026.
    const p = withHistory({ '2025-05-01': 10, '2026-02-01': 10 });
    p.levels[levelKey('t', 'j')] = level('2025-05-01');
    p.levels[levelKey('t', 'a')] = level('2026-02-01');
    expect(yearSummary(p, [T], 2025)!.highlight).toEqual({ kind: 'medal', grade: 'bronce', trackName: 'Pista T' });
    expect(yearSummary(p, [T], 2026)!.highlight).toEqual({ kind: 'medal', grade: 'plata', trackName: 'Pista T' });
  });

  it('una medalla de una pista que no se jugó ese año no es lo más alto de ese año', () => {
    const p = withHistory({ '2026-08-01': 10 });
    p.levels[levelKey('t', 'a')] = level('2025-08-01');
    p.levels[levelKey('t', 'j')] = level('2025-08-01');
    expect(yearSummary(p, [T], 2026)!.highlight).toBeNull();
  });
});

describe('el historial alcanza para el año que terminó', () => {
  /** Juega cada día de `year` (y protege cada uno, para medir también los días cubiertos) y después juega `then`. */
  function playYearThen(year: number, then: string): Progress {
    let history: Record<string, number> | undefined;
    let frozen: string[] | undefined;
    for (let d = `${year}-01-01`; d <= `${year}-12-31`; d = addDays(d, 1)) {
      history = addToHistory(history, d, 10);
      frozen = addFrozenDays(frozen, [d], d);
    }
    return withHistory(addToHistory(history, then, 10), { frozenDays: addFrozenDays(frozen, [], then) });
  }

  it('el 15 y el 31 de enero, el año anterior sigue entero', () => {
    for (const then of ['2027-01-15', '2027-01-31']) {
      const p = playYearThen(2026, then);
      const s = yearSummary(p, [T], 2026)!;
      expect(s.daysPlayed, then).toBe(365);
      expect(s.xp, then).toBe(3650);
      expect(s.longestStreak, then).toBe(365);
      expect(s.bestMonth.month, then).toBe('2026-01');
      expect(p.frozenDays, then).toContain('2026-01-01');
    }
  });

  it('también un bisiesto, con su 1 de enero', () => {
    const p = playYearThen(2024, '2025-01-31');
    expect(yearSummary(p, [T], 2024)!.daysPlayed).toBe(366);
    expect(p.history).toHaveProperty('2024-01-01');
  });
});

describe('seasonYear', () => {
  it('diciembre ofrece el año que termina y enero el que terminó; el resto, el año en curso sin mostrarlo solo', () => {
    expect(seasonYear('2026-12-01')).toEqual({ year: 2026, season: true });
    expect(seasonYear('2027-01-31')).toEqual({ year: 2026, season: true });
    expect(seasonYear('2027-02-01')).toEqual({ year: 2027, season: false });
    expect(seasonYear('2026-11-30')).toEqual({ year: 2026, season: false });
  });
});

describe('yearShareText', () => {
  it('dice el año sin el nombre de la cuenta ni el de un certificado', () => {
    const p = withHistory({ '2026-03-01': 1200, '2026-03-02': 30 });
    p.levels[levelKey('t', 'a')] = level('2026-03-01');
    p.levels[levelKey('t', 'j')] = level('2026-03-02');
    p.certificates = { t: { at: at('2026-03-02'), name: 'Ana Pérez' } };
    const text = yearShareText(yearSummary(p, [T], 2026)!);
    expect(text).toBe(
      'Mi 2026 en Políglota · 2 días jugados · 1230 XP · mejor mes: marzo · racha más larga: 2 días · 2 niveles nuevos · 1 pista terminada · certificación de Pista T',
    );
    expect(text).not.toContain('Ana');
  });
});
