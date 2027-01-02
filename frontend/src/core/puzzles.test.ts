// Las reglas de los puzzles (core/game.ts): XP de la primera vez y de mejorar, racha, misiones, XP doble, logros,
// fusión entre dispositivos y lectura tolerante del progreso. Más el catálogo que usan (puzzles/catalog.ts).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_PUZZLE_KEYS, isPuzzleOpen, PUZZLE_CATALOG, PUZZLE_KIND_IDS, PUZZLE_KIND_NAMES } from '../puzzles/catalog';
import { ALL_PUZZLES, findPuzzle, PUZZLE_KINDS, puzzleAfter } from '../puzzles';
import {
  ACHIEVEMENTS,
  applyPuzzle,
  emptyProgress,
  mergeProgress,
  nextPuzzle,
  PUZZLE_STAR_XP,
  puzzleSeconds,
  puzzleStats,
  puzzleValue,
  puzzleXp,
  type Progress,
  type PuzzleOutcome,
} from './game';
import { QUEST_XP } from './quests';
import { parseProgress } from './storage';

const day = (s: string) => new Date(`${s}T12:00:00`);
const NOON = day('2026-11-30');

/** Sin misiones ese día: así la XP de la partida es toda la XP ganada (las misiones tienen sus propias pruebas). */
const calm = (p: Partial<Progress> = {}, today = '2026-11-30'): Progress => ({
  ...emptyProgress(),
  quests: { day: today, list: [], counts: {}, done: [] },
  ...p,
});

const solve = (over: Partial<PuzzleOutcome> = {}): PuzzleOutcome => ({
  kind: 'laberinto',
  puzzleId: 'primeros-pasos',
  difficulty: 1,
  stars: 3,
  seconds: 60,
  ...over,
});

describe('el catálogo de los puzzles', () => {
  it('son 160: ocho por tipo, once de regex y de Tuberías, doce Transmisiones y doce Autómatas, diez Selectores, en el orden de la sección y con el componente de cada tipo', () => {
    expect(PUZZLE_KIND_IDS).toEqual(['laberinto', 'regex', 'tuberias', 'ramas', 'fantasma', 'invernadero', 'fabrica', 'banco', 'transmisiones', 'misterio', 'automatas', 'compuertas', 'maquetar', 'permisos', 'selectores', 'subredes', 'planificador', 'registros']);
    expect(PUZZLE_KINDS.map((k) => k.id)).toEqual(PUZZLE_KIND_IDS);
    // La línea de tiempo del perfil nombra el tipo sin cargar React: con el mismo nombre que la sección.
    expect(Object.fromEntries(PUZZLE_KINDS.map((k) => [k.id, k.name]))).toEqual(PUZZLE_KIND_NAMES);
    // El catálogo lleva lo que se lista de cada puzzle; las Ramas, el Banco, las Transmisiones y el Misterio, en una lista aparte y
    // liviana (list.ts) que tiene que calzar con su contenido.
    const meta = (p: { id: string; title: string; difficulty: number; opensOn?: string }) => ({ id: p.id, title: p.title, difficulty: p.difficulty, opensOn: p.opensOn });
    for (const kind of PUZZLE_KINDS) expect(PUZZLE_CATALOG[kind.id].map(meta), kind.id).toEqual(kind.puzzles.map(meta));
    const count = { regex: 11, tuberias: 11, transmisiones: 12, automatas: 12, selectores: 10 } as Partial<Record<string, number>>;
    for (const kind of PUZZLE_KIND_IDS) expect(PUZZLE_CATALOG[kind], kind).toHaveLength(count[kind] ?? 8);
    expect(ALL_PUZZLE_KEYS).toHaveLength(160);
    expect(ALL_PUZZLES).toHaveLength(160);
  });

  it('el backend acepta todos los tipos del catálogo (si no, rechaza entero el progreso de quien los juegue)', () => {
    const source = readFileSync(join(process.cwd(), '..', 'backend', 'progress', 'validation.py'), 'utf8');
    const tuple = /^PUZZLE_KINDS = \(([^)]*)\)/m.exec(source)?.[1] ?? '';
    expect([...tuple.matchAll(/"([a-z]+)"/g)].map((m) => m[1])).toEqual([...PUZZLE_KIND_IDS]);
  });

  it('cada id es kebab-case, único en su tipo y sin `--` (separa el tipo del id en la ruta)', () => {
    for (const kind of PUZZLE_KIND_IDS) {
      const ids = PUZZLE_CATALOG[kind].map((p) => p.id);
      expect(new Set(ids).size, kind).toBe(ids.length);
      for (const id of ids) expect(id, `${kind}/${id}`).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });

  it('encuentra un puzzle por su ruta y sabe cuál sigue, también de un tipo al siguiente', () => {
    expect(findPuzzle('regex', 'ecos')?.puzzle.title).toBe('Ecos');
    expect(findPuzzle('regex', 'no-existe')).toBeNull();
    expect(findPuzzle('sudoku', 'ecos')).toBeNull();
    expect(puzzleAfter('laberinto', 'primeros-pasos', '2026-12-01')?.puzzle.id).toBe('cuenta-los-pasos');
    expect(puzzleAfter('laberinto', 'portales', '2026-12-01')?.kind.id).toBe('regex');
    const last = ALL_PUZZLES[ALL_PUZZLES.length - 1];
    expect(puzzleAfter(last.kind.id, last.puzzle.id, '2027-01-01')).toBeNull();
  });

  it('las Transmisiones se abren una por día, en hora local, y «el que sigue» se salta las que no llegan', () => {
    const days = PUZZLE_CATALOG.transmisiones;
    expect(days.map((d) => d.opensOn)).toEqual(days.map((_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`));
    expect(isPuzzleOpen(days[0], '2026-11-30')).toBe(false);
    expect(isPuzzleOpen(days[0], '2026-12-01')).toBe(true);
    expect(isPuzzleOpen(days[1], '2026-12-01')).toBe(false);
    expect(isPuzzleOpen(days[11], '2027-03-15')).toBe(true);
    // Lo que no tiene fecha está siempre abierto.
    expect(isPuzzleOpen(PUZZLE_CATALOG.banco[0], '2000-01-01')).toBe(true);
    const lastKata = PUZZLE_CATALOG.banco[PUZZLE_CATALOG.banco.length - 1];
    const firstCase = PUZZLE_CATALOG.misterio[0];
    expect(puzzleAfter('banco', lastKata.id, '2026-12-01')?.puzzle.id).toBe(days[0].id);
    // Las que no llegan se saltan: después de la de hoy sigue el Misterio SQL, el tipo que viene.
    expect(puzzleAfter('transmisiones', days[0].id, '2026-12-01')?.puzzle.id).toBe(firstCase.id);
    expect(puzzleAfter('transmisiones', days[0].id, '2026-12-02')?.puzzle.id).toBe(days[1].id);
    expect(puzzleAfter('banco', lastKata.id, '2026-11-30')?.puzzle.id).toBe(firstCase.id);
    // Después del último caso sigue Autómatas, después Compuertas, Maquetar, Permisos, Selectores, Subredes, Planificador y Registros, y después del último de la sección no hay siguiente.
    const lastCase = PUZZLE_CATALOG.misterio[PUZZLE_CATALOG.misterio.length - 1];
    expect(puzzleAfter('misterio', lastCase.id, '2026-12-01')?.puzzle.id).toBe(PUZZLE_CATALOG.automatas[0].id);
    const lastAutomaton = PUZZLE_CATALOG.automatas[PUZZLE_CATALOG.automatas.length - 1];
    expect(puzzleAfter('automatas', lastAutomaton.id, '2026-12-01')?.puzzle.id).toBe(PUZZLE_CATALOG.compuertas[0].id);
    const lastCircuit = PUZZLE_CATALOG.compuertas[PUZZLE_CATALOG.compuertas.length - 1];
    expect(puzzleAfter('compuertas', lastCircuit.id, '2026-12-01')?.puzzle.id).toBe(PUZZLE_CATALOG.maquetar[0].id);
    const lastLayout = PUZZLE_CATALOG.maquetar[PUZZLE_CATALOG.maquetar.length - 1];
    expect(puzzleAfter('maquetar', lastLayout.id, '2026-12-01')?.puzzle.id).toBe(PUZZLE_CATALOG.permisos[0].id);
    const lastPermiso = PUZZLE_CATALOG.permisos[PUZZLE_CATALOG.permisos.length - 1];
    expect(puzzleAfter('permisos', lastPermiso.id, '2026-12-01')?.puzzle.id).toBe(PUZZLE_CATALOG.selectores[0].id);
    const lastSelector = PUZZLE_CATALOG.selectores[PUZZLE_CATALOG.selectores.length - 1];
    expect(puzzleAfter('selectores', lastSelector.id, '2026-12-01')?.puzzle.id).toBe(PUZZLE_CATALOG.subredes[0].id);
    const lastSubred = PUZZLE_CATALOG.subredes[PUZZLE_CATALOG.subredes.length - 1];
    expect(puzzleAfter('subredes', lastSubred.id, '2026-12-01')?.puzzle.id).toBe(PUZZLE_CATALOG.planificador[0].id);
    const lastPlan = PUZZLE_CATALOG.planificador[PUZZLE_CATALOG.planificador.length - 1];
    expect(puzzleAfter('planificador', lastPlan.id, '2026-12-01')?.puzzle.id).toBe(PUZZLE_CATALOG.registros[0].id);
    const lastReg = PUZZLE_CATALOG.registros[PUZZLE_CATALOG.registros.length - 1];
    expect(puzzleAfter('registros', lastReg.id, '2026-12-01')).toBeNull();
  });
});

describe('XP de un puzzle', () => {
  it('vale 10 × dificultad más 10 por cada estrella después de la primera', () => {
    expect([1, 2, 3].map((d) => [1, 2, 3].map((s) => puzzleValue(d as 1 | 2 | 3, s as 1 | 2 | 3)))).toEqual([
      [10, 20, 30],
      [20, 30, 40],
      [30, 40, 50],
    ]);
  });

  it('la primera vez da su valor; mejorar, la diferencia; repetir o empeorar, nada', () => {
    const at = NOON.toISOString();
    expect(puzzleXp({ difficulty: 2, stars: 3 }, undefined)).toBe(40);
    expect(puzzleXp({ difficulty: 3, stars: 3 }, { stars: 1, at })).toBe(2 * PUZZLE_STAR_XP);
    expect(puzzleXp({ difficulty: 3, stars: 2 }, { stars: 1, at })).toBe(PUZZLE_STAR_XP);
    expect(puzzleXp({ difficulty: 3, stars: 2 }, { stars: 2, at })).toBe(0);
    expect(puzzleXp({ difficulty: 3, stars: 1 }, { stars: 3, at })).toBe(0);
  });

  it('no conviene resolverlo mal para mejorarlo después: el total es el mismo que perfecto a la primera', () => {
    const at = NOON.toISOString();
    for (const d of [1, 2, 3] as const) {
      const deAPoco = puzzleXp({ difficulty: d, stars: 1 }, undefined) + puzzleXp({ difficulty: d, stars: 2 }, { stars: 1, at }) + puzzleXp({ difficulty: d, stars: 3 }, { stars: 2, at });
      expect(deAPoco).toBe(puzzleXp({ difficulty: d, stars: 3 }, undefined));
    }
  });
});

describe('cerrar un puzzle resuelto', () => {
  it('la primera vez: guarda estrellas y fecha, da la XP y empieza la racha', () => {
    const r = applyPuzzle(calm(), solve({ kind: 'tuberias', puzzleId: 'la-ip-insistente', difficulty: 3, stars: 2 }), [], NOON);
    expect(r.xp).toBe(40);
    expect(r.progress.xp).toBe(40);
    expect(r.progress.puzzles).toEqual({ 'tuberias/la-ip-insistente': { stars: 2, at: NOON.toISOString() } });
    expect(r.improved).toBe(true);
    expect(r.stars).toBe(2);
    expect(r.streakExtended).toBe(true);
    expect(r.progress.streak).toMatchObject({ count: 1, lastDay: '2026-11-30' });
    expect(r.progress.daily).toEqual({ day: '2026-11-30', xp: 40 });
    expect(r.progress.history).toEqual({ '2026-11-30': 40 });
  });

  it('mejorar las estrellas da XP, sostiene la racha y conserva la fecha de la primera vez', () => {
    const first = applyPuzzle(calm({}, '2026-11-29'), solve({ stars: 1 }), [], day('2026-11-29')).progress;
    const r = applyPuzzle({ ...first, quests: calm().quests }, solve({ stars: 3 }), [], NOON);
    expect(r.xp).toBe(20);
    expect(r.improved).toBe(true);
    expect(r.progress.puzzles?.['laberinto/primeros-pasos']).toEqual({ stars: 3, at: day('2026-11-29').toISOString() });
    expect(r.progress.streak).toMatchObject({ count: 2, lastDay: '2026-11-30' });
  });

  it('repetir no da XP ni sostiene la racha; peor no baja las estrellas guardadas', () => {
    const first = applyPuzzle(calm({}, '2026-11-29'), solve({ stars: 2 }), [], day('2026-11-29')).progress;
    for (const stars of [2, 1] as const) {
      const r = applyPuzzle({ ...first, quests: calm().quests }, solve({ stars }), [], NOON);
      expect(r.xp).toBe(0);
      expect(r.improved).toBe(false);
      expect(r.streakExtended).toBe(false);
      expect(r.progress.streak).toEqual(first.streak);
      expect(r.progress.puzzles).toEqual(first.puzzles);
      expect(r.progress.xp).toBe(first.xp);
    }
  });

  it('para las misiones cuenta un acierto y los segundos de la partida', () => {
    const r = applyPuzzle(calm(), solve({ seconds: 95 }), [], NOON);
    expect(r.progress.quests?.counts).toMatchObject({ right: 1, time: 95, xp: 30 });
    // Repetirlo también cuenta como práctica para las misiones (igual que repetir un nivel), aunque no dé XP.
    const again = applyPuzzle(r.progress, solve({ seconds: 40 }), [], NOON);
    expect(again.progress.quests?.counts).toMatchObject({ right: 2, time: 135, xp: 30 });
  });

  it('una misión cumplida con un puzzle suma su XP aparte', () => {
    const p = calm({ quests: { day: '2026-11-30', list: [{ metric: 'right', target: 1 }], counts: {}, done: [] } });
    const r = applyPuzzle(p, solve(), [], NOON);
    expect(r.xp).toBe(30);
    expect(r.questXp).toBe(QUEST_XP);
    expect(r.progress.xp).toBe(30 + QUEST_XP);
  });

  it('con XP doble, la XP sale doble y gasta una partida; repetir (0 XP) no la gasta', () => {
    const r = applyPuzzle(calm({ boosts: 2 }), solve({ difficulty: 2, kind: 'regex', puzzleId: 'repeticiones' }), [], NOON);
    expect(r.boosted).toBe(true);
    expect(r.xp).toBe(80);
    expect(r.progress.boosts).toBe(1);
    const again = applyPuzzle(r.progress, solve({ difficulty: 2, kind: 'regex', puzzleId: 'repeticiones' }), [], NOON);
    expect(again.boosted).toBe(false);
    expect(again.xp).toBe(0);
    expect(again.progress.boosts).toBe(1);
  });

  it('los segundos tienen tope: dos ejercicios por punto de dificultad (4, 8 o 12 minutos)', () => {
    expect(puzzleSeconds(0, 90_000, 1)).toBe(90);
    expect(puzzleSeconds(0, 3_600_000, 1)).toBe(240);
    expect(puzzleSeconds(0, 3_600_000, 2)).toBe(480);
    expect(puzzleSeconds(0, 3_600_000, 3)).toBe(720);
    expect(puzzleSeconds(5_000, 1_000, 3)).toBe(0);
  });
});

describe('logros de los puzzles', () => {
  const unlocked = (r: ReturnType<typeof applyPuzzle>) => r.newAchievements.map((a) => a.id);

  it('tienen títulos neutros en género', () => {
    const byId = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a.title]));
    expect([byId['primer-puzzle'], byId['todo-terreno'], byId['mente-maestra']]).toEqual(['Primer puzzle', 'Todo terreno', 'Mente maestra']);
  });

  it('«Primer puzzle» con el primero; «Todo terreno» con uno de cada tipo', () => {
    let p = calm();
    const kinds = PUZZLE_KIND_IDS.map((kind) => ({ kind, puzzleId: PUZZLE_CATALOG[kind][0].id }));
    const r1 = applyPuzzle(p, solve(kinds[0]), [], NOON);
    expect(unlocked(r1)).toEqual(['primer-puzzle']);
    p = r1.progress;
    for (const k of kinds.slice(1, -1)) {
      const r = applyPuzzle(p, solve(k), [], NOON);
      expect(unlocked(r)).toEqual([]);
      p = r.progress;
    }
    // Dos del mismo tipo no son «de cada tipo».
    p = applyPuzzle(p, solve({ kind: 'regex', puzzleId: 'ecos' }), [], NOON).progress;
    expect(p.achievements).not.toHaveProperty('todo-terreno');
    const last = applyPuzzle(p, solve(kinds[kinds.length - 1]), [], NOON);
    expect(unlocked(last)).toEqual(['todo-terreno']);
  });

  it('«Mente maestra» con los 160 en 3 estrellas, no antes', () => {
    const at = NOON.toISOString();
    const [lastKey, ...rest] = [...ALL_PUZZLE_KEYS].reverse();
    const puzzles = Object.fromEntries(rest.map((k) => [k, { stars: 3 as const, at }]));
    // El último, con 2 estrellas: falta uno.
    const p = calm({ puzzles: { ...puzzles, [lastKey]: { stars: 2, at } }, achievements: { 'primer-puzzle': at, 'todo-terreno': at, termi: at } });
    const [kind, puzzleId] = lastKey.split('/');
    expect(unlocked(applyPuzzle(p, solve({ kind, puzzleId, stars: 2 }), [], NOON))).toEqual([]);
    const r = applyPuzzle(p, solve({ kind, puzzleId, stars: 3 }), [], NOON);
    expect(unlocked(r)).toEqual(['mente-maestra']);
    expect(ACHIEVEMENTS.find((a) => a.id === 'mente-maestra')?.description).toBe('Resuelve los 160 puzzles con 3 estrellas.');
  });
});

describe('avance y recomendado de un tipo', () => {
  it('cuenta estrellas y resueltos, y recomienda el primero sin resolver', () => {
    const at = NOON.toISOString();
    const lab = PUZZLE_CATALOG.laberinto;
    const p = calm({ puzzles: { [`laberinto/${lab[0].id}`]: { stars: 3, at }, [`laberinto/${lab[2].id}`]: { stars: 1, at }, 'regex/ecos': { stars: 3, at } } });
    expect(puzzleStats(p, 'laberinto', lab.map((x) => x.id))).toEqual({ solved: 2, total: 8, stars: 4, maxStars: 24 });
    expect(nextPuzzle(p, 'laberinto', lab)?.id).toBe(lab[1].id);
    const all = calm({ puzzles: Object.fromEntries(lab.map((x) => [`laberinto/${x.id}`, { stars: 1 as const, at }])) });
    expect(nextPuzzle(all, 'laberinto', lab)).toBeNull();
  });
});

describe('los puzzles entre dispositivos', () => {
  it('la fusión se queda con las mejores estrellas y la primera vez más antigua', () => {
    const a = calm({
      puzzles: {
        'laberinto/primeros-pasos': { stars: 3, at: '2026-11-29T10:00:00.000Z' },
        'regex/ecos': { stars: 1, at: '2026-11-20T10:00:00.000Z' },
      },
    });
    const b = calm({
      puzzles: {
        'laberinto/primeros-pasos': { stars: 1, at: '2026-11-25T10:00:00.000Z' },
        'fantasma/el-podio': { stars: 2, at: '2026-11-28T10:00:00.000Z' },
      },
    });
    const expected = {
      'laberinto/primeros-pasos': { stars: 3, at: '2026-11-25T10:00:00.000Z' },
      'regex/ecos': { stars: 1, at: '2026-11-20T10:00:00.000Z' },
      'fantasma/el-podio': { stars: 2, at: '2026-11-28T10:00:00.000Z' },
    };
    expect(mergeProgress(a, b).puzzles).toEqual(expected);
    expect(mergeProgress(b, a).puzzles).toEqual(expected);
    expect(mergeProgress(emptyProgress(), emptyProgress())).not.toHaveProperty('puzzles');
  });

  it('al leer un progreso, descarta solo las entradas que el servidor rechazaría', () => {
    const at = '2026-11-30T14:05:00.000Z';
    const raw = {
      version: 1,
      xp: 10,
      puzzles: {
        'laberinto/primeros-pasos': { stars: 3, at },
        'regex/ecos': { stars: 2, at, sobra: true }, // un campo de más: se queda lo que vale
        'sudoku/uno': { stars: 3, at }, // tipo desconocido
        'laberinto/Mal_Id': { stars: 3, at },
        'tuberias/el-podio': { stars: 4, at },
        'fantasma/el-podio': { stars: 2, at: '30/11/2026' },
        'fantasma/haiku-del-bug': { stars: 1, at: '2026-02-30T10:00:00Z' }, // no es una fecha
        'fantasma/pato-de-goma': 'tres',
      },
    };
    expect(parseProgress(JSON.stringify(raw))?.puzzles).toEqual({
      'laberinto/primeros-pasos': { stars: 3, at },
      'regex/ecos': { stars: 2, at },
    });
    for (const puzzles of [[], 'x', null, { 'sudoku/uno': { stars: 3, at } }]) {
      expect(parseProgress(JSON.stringify({ version: 1, xp: 0, puzzles }))).not.toHaveProperty('puzzles');
    }
  });
});
