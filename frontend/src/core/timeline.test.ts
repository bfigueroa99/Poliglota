// La línea de tiempo del perfil (issue #314): lo que se terminó y cuándo, armado con lo que el progreso ya guarda.

import { describe, expect, it } from 'vitest';
import { emptyProgress, levelKey, type Progress } from './game';
import { timeline, timelineText, type TimelineEntry } from './timeline';

const T = {
  id: 't',
  name: 'Pista T',
  worlds: [
    { id: 'uno', title: 'Mundo uno', levels: [{ id: 'a', title: 'A' }, { id: 'j', title: 'Jefe: J', boss: true }] },
    { id: 'dos', title: 'Mundo dos', levels: [{ id: 'b', title: 'B' }, { id: 'c', title: 'C' }] },
    // Un mundo sin niveles (un servidor a medio cargar) no se da por terminado.
    { id: 'vacio', title: 'Mundo vacío', levels: [] },
  ],
};

const at = (day: string, hour = '12:00') => `${day}T${hour}:00Z`;
const level = (day: string, extra: object = {}) => ({ stars: 1, completions: 1, firstAt: at(day), lastAt: at(day), ...extra });
const progress = (extra: Partial<Progress>): Progress => ({ ...emptyProgress(), ...extra });
const WORKSHOPS = [
  { id: 'taller-x', kind: 'taller' as const, title: 'Taller X', steps: 3 },
  { id: 'lab-y', kind: 'lab' as const, title: 'Lab Y', steps: 1 },
];
const PUZZLES = { laberinto: [{ id: 'p1', title: 'Puzzle uno' }], regex: [{ id: 'r1', title: 'Regex uno' }] };
const NAMES = { laberinto: 'Laberinto Vim', regex: 'Crucigrama de regex' };
const kinds = (entries: TimelineEntry[]) => entries.map((e) => `${e.kind}:${e.title}@${e.at.slice(0, 10)}`);

describe('timeline', () => {
  it('sin nada terminado, la lista está vacía', () => {
    expect(timeline(emptyProgress(), [T], WORKSHOPS, PUZZLES, NAMES)).toEqual([]);
  });

  it('un mundo cuenta el día de su último nivel, y su jefe aparece aparte', () => {
    const p = progress({
      levels: {
        [levelKey('t', 'a')]: level('2026-03-01'),
        [levelKey('t', 'j')]: level('2026-03-04'),
      },
    });
    expect(kinds(timeline(p, [T], WORKSHOPS, PUZZLES, NAMES))).toEqual(['world:Mundo uno@2026-03-04', 'boss:Jefe: J@2026-03-04']);
  });

  it('un mundo a medias no aparece; su jefe vencido, sí', () => {
    const p = progress({ levels: { [levelKey('t', 'j')]: level('2026-03-04') } });
    expect(kinds(timeline(p, [T], WORKSHOPS, PUZZLES, NAMES))).toEqual(['boss:Jefe: J@2026-03-04']);
  });

  it('un nivel saltado con la prueba no termina el mundo; jugado después, lo termina el día en que se jugó', () => {
    const skipped = progress({
      levels: {
        [levelKey('t', 'b')]: level('2026-02-01', { skipped: true }),
        [levelKey('t', 'c')]: level('2026-02-01', { skipped: true }),
      },
    });
    expect(timeline(skipped, [T], WORKSHOPS, PUZZLES, NAMES)).toEqual([]);

    // Saltado el 1 de febrero (firstAt) y jugado el 10 de abril (playedAt): el mundo se terminó el 10 de abril.
    const played = progress({
      levels: {
        [levelKey('t', 'b')]: level('2026-02-01', { playedAt: at('2026-04-10') }),
        [levelKey('t', 'c')]: level('2026-03-05'),
      },
    });
    expect(kinds(timeline(played, [T], WORKSHOPS, PUZZLES, NAMES))).toEqual(['world:Mundo dos@2026-04-10']);
  });

  it('un jefe saltado con la prueba no cuenta como vencido', () => {
    const p = progress({ levels: { [levelKey('t', 'j')]: level('2026-03-04', { skipped: true }) } });
    expect(timeline(p, [T], WORKSHOPS, PUZZLES, NAMES)).toEqual([]);
  });

  it('junta talleres terminados, puzzles y certificados, de lo más nuevo a lo más viejo', () => {
    const p = progress({
      levels: { [levelKey('t', 'a')]: level('2026-01-10'), [levelKey('t', 'j')]: level('2026-01-12') },
      // Un taller empezado y sin terminar (sin doneAt) no aparece.
      workshops: { 'taller-x': { steps: 3, at: at('2026-01-02'), doneAt: at('2026-01-05') }, 'lab-y': { steps: 0, at: at('2026-02-01') } },
      puzzles: { 'regex/r1': { stars: 3, at: at('2026-02-20') }, 'laberinto/p1': { stars: 1, at: at('2026-01-01') } },
      certificates: { t: { at: at('2026-03-01'), name: 'Ana' } },
    });
    expect(kinds(timeline(p, [T], WORKSHOPS, PUZZLES, NAMES))).toEqual([
      'certificate:Pista T@2026-03-01',
      'puzzle:Regex uno@2026-02-20',
      'world:Mundo uno@2026-01-12',
      'boss:Jefe: J@2026-01-12',
      'workshop:Taller X@2026-01-05',
      'puzzle:Puzzle uno@2026-01-01',
    ]);
  });

  it('en el mismo instante, la certificación va antes que el mundo, y el mundo antes que su jefe', () => {
    const same = at('2026-05-05', '09:30');
    const p = progress({
      levels: { [levelKey('t', 'a')]: level('2026-05-01'), [levelKey('t', 'j')]: { ...level('2026-05-05'), firstAt: same } },
      certificates: { t: { at: same, name: 'Ana' } },
    });
    expect(timeline(p, [T], WORKSHOPS, PUZZLES, NAMES).map((e) => e.kind)).toEqual(['certificate', 'world', 'boss']);
  });

  it('lo que ya no está en el contenido (una pista, un taller o un puzzle que se quitó) o trae una fecha rota, no aparece', () => {
    const p = progress({
      levels: { [levelKey('otra', 'x')]: level('2026-01-01') },
      workshops: { viejo: { steps: 2, at: at('2026-01-01'), doneAt: at('2026-01-02') } },
      puzzles: { 'laberinto/quitado': { stars: 2, at: at('2026-01-01') }, 'regex/r1': { stars: 2, at: 'no es una fecha' } },
      certificates: { otra: { at: at('2026-01-03'), name: 'Ana' } },
    });
    expect(timeline(p, [T], WORKSHOPS, PUZZLES, NAMES)).toEqual([]);
  });

  it('con la misma fecha y el mismo tipo, el orden no depende de cómo vino guardado el progreso', () => {
    const same = at('2026-02-02');
    // regex/r1 entra antes que laberinto/p1 en el objeto; el orden sale por la clave, igual que al revés.
    const a = progress({ puzzles: { 'regex/r1': { stars: 1, at: same }, 'laberinto/p1': { stars: 1, at: same } } });
    const b = progress({ puzzles: { 'laberinto/p1': { stars: 1, at: same }, 'regex/r1': { stars: 1, at: same } } });
    expect(timeline(a, [T], WORKSHOPS, PUZZLES, NAMES).map((e) => e.key)).toEqual(['puzzle:laberinto/p1', 'puzzle:regex/r1']);
    expect(timeline(b, [T], WORKSHOPS, PUZZLES, NAMES).map((e) => e.key)).toEqual(['puzzle:laberinto/p1', 'puzzle:regex/r1']);
  });

  it('un puzzle de un tipo sin nombre no aparece', () => {
    const p = progress({ puzzles: { 'regex/r1': { stars: 1, at: at('2026-02-02') } } });
    expect(timeline(p, [T], WORKSHOPS, PUZZLES, { laberinto: 'Laberinto Vim' })).toEqual([]);
  });

  it('cada entrada tiene una clave propia, para la lista', () => {
    const p = progress({
      levels: { [levelKey('t', 'a')]: level('2026-01-10'), [levelKey('t', 'j')]: level('2026-01-12') },
      certificates: { t: { at: at('2026-03-01'), name: 'Ana' } },
    });
    const keys = timeline(p, [T], WORKSHOPS, PUZZLES, NAMES).map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('timelineText', () => {
  it('dice qué se terminó, con la pista cuando hace falta', () => {
    const base = { at: at('2026-01-01'), key: 'k' };
    expect(timelineText({ ...base, kind: 'world', title: 'Mundo uno', trackName: 'Vim' })).toBe('Terminaste el mundo «Mundo uno» de Vim');
    expect(timelineText({ ...base, kind: 'boss', title: 'Jefe: J', trackName: 'Vim' })).toBe('Venciste a «Jefe: J» en Vim');
    expect(timelineText({ ...base, kind: 'workshop', title: 'Taller X', workshopKind: 'taller' })).toBe('Terminaste el taller «Taller X»');
    expect(timelineText({ ...base, kind: 'workshop', title: 'Lab Y', workshopKind: 'lab' })).toBe('Terminaste el lab «Lab Y»');
    expect(timelineText({ ...base, kind: 'puzzle', title: 'Regex uno', puzzleKind: 'Crucigrama de regex' })).toBe('Resolviste «Regex uno» en Crucigrama de regex');
    expect(timelineText({ ...base, kind: 'certificate', title: 'Vim', trackName: 'Vim' })).toBe('Ganaste la certificación de Vim');
  });
});
