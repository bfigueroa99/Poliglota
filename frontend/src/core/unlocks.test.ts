// Los puzzles y los talleres dentro del camino (unlocks.ts y puzzles/gates.ts).

import { describe, expect, it } from 'vitest';
import { BUNDLED_TRACKS } from '../content';
import { ALL_PUZZLE_KEYS, PUZZLE_CATALOG, PUZZLE_KIND_IDS } from '../puzzles/catalog';
import { PUZZLE_GATES, WORKSHOP_GATES } from '../puzzles/gates';
import { pathWalked } from '../test/camino';
import { WORKSHOP_LIST } from '../workshops/list';
import { applyOutcome, applyPlacement, emptyProgress, type LevelRecord, type Progress } from './game';
import {
  gamesOfTrack, isPuzzleUnlocked, isWorkshopUnlocked, newlyUnlocked, puzzleOpensWith, puzzleProgress, unlocksOf, workshopOpensWith, workshopProgress,
} from './unlocks';

const at = '2026-12-01T10:00:00.000Z';
const rec: LevelRecord = { stars: 1, completions: 1, firstAt: at, lastAt: at };
const played = (...keys: string[]): Progress => ({ ...emptyProgress(), levels: Object.fromEntries(keys.map((k) => [k, rec])) });
const LEVELS = new Set(BUNDLED_TRACKS.flatMap((t) => t.worlds.flatMap((w) => w.levels.map((l) => `${t.id}/${l.id}`))));

describe('el lugar de cada puzzle y cada taller en el camino', () => {
  it('todos tienen el suyo, sin sobrar ninguno, y cada nivel existe', () => {
    for (const kind of PUZZLE_KIND_IDS) expect(Object.keys(PUZZLE_GATES[kind]), kind).toEqual(PUZZLE_CATALOG[kind].map((p) => p.id));
    expect(Object.keys(WORKSHOP_GATES)).toEqual(WORKSHOP_LIST.map((w) => w.id));
    const gates = [...PUZZLE_KIND_IDS.flatMap((kind) => Object.values(PUZZLE_GATES[kind])), ...Object.values(WORKSHOP_GATES)];
    for (const gate of gates) {
      expect(gate.length).toBeGreaterThan(0);
      for (const key of gate) expect(LEVELS, key).toContain(key);
    }
  });

  it('un taller se abre con un nivel de su propia pista: con todos sus niveles, no queda ninguno cerrado para certificarse', () => {
    for (const w of WORKSHOP_LIST) for (const key of WORKSHOP_GATES[w.id]) expect(key.split('/')[0], w.id).toBe(w.trackId);
  });
});

describe('qué está abierto', () => {
  it('sin jugar nada, todo está cerrado; con el camino andado, todo abierto', () => {
    const none = puzzleProgress(emptyProgress(), BUNDLED_TRACKS);
    expect(none).toEqual({ solved: 0, open: 0, total: ALL_PUZZLE_KEYS.length, stars: 0, maxStars: ALL_PUZZLE_KEYS.length * 3 });
    expect(workshopProgress(emptyProgress(), BUNDLED_TRACKS)).toMatchObject({ done: 0, open: 0, total: WORKSHOP_LIST.length, steps: 0 });
    const all = { ...emptyProgress(), levels: pathWalked() };
    expect(puzzleProgress(all, BUNDLED_TRACKS).open).toBe(ALL_PUZZLE_KEYS.length);
    expect(workshopProgress(all, BUNDLED_TRACKS).open).toBe(WORKSHOP_LIST.length);
  });

  it('terminar el nivel abre lo suyo y nada más; saltarlo con la prueba también vale', () => {
    const p = played('vim/hjkl');
    expect(isPuzzleUnlocked(p, 'laberinto', 'primeros-pasos', BUNDLED_TRACKS)).toBe(true);
    expect(isPuzzleUnlocked(p, 'laberinto', 'cuenta-los-pasos', BUNDLED_TRACKS)).toBe(false);
    const skipped = { ...emptyProgress(), levels: { 'vim/hjkl': { ...rec, skipped: true as const } } };
    expect(isPuzzleUnlocked(skipped, 'laberinto', 'primeros-pasos', BUNDLED_TRACKS)).toBe(true);
  });

  it('lo ya resuelto o ya empezado no se vuelve a cerrar, y no abre lo que sigue', () => {
    const p: Progress = { ...emptyProgress(), puzzles: { 'laberinto/portales': { stars: 2, at } }, workshops: { 'ficha-de-tripulante': { steps: 1, at, doneAt: at }, 'inventario-de-la-bodega': { steps: 3, at } } };
    expect(isPuzzleUnlocked(p, 'laberinto', 'portales', BUNDLED_TRACKS)).toBe(true);
    expect(isPuzzleUnlocked(p, 'laberinto', 'busca-y-salta', BUNDLED_TRACKS)).toBe(false);
    expect(isWorkshopUnlocked(p, 'inventario-de-la-bodega', BUNDLED_TRACKS)).toBe(true);
    expect(isWorkshopUnlocked(p, 'raciones-del-viaje', BUNDLED_TRACKS)).toBe(false);
  });

  it('los que se juegan en cualquier lenguaje se abren desde cualquiera; el Banco, solo desde los que corre', () => {
    for (const key of ['python/colecciones-y-bucles', 'rust/bucles', 'c/decidir-y-repetir']) {
      expect(isPuzzleUnlocked(played(key), 'invernadero', 'primera-fila', BUNDLED_TRACKS), key).toBe(true);
    }
    expect(isPuzzleUnlocked(played('c/arreglos-y-strings'), 'banco', 'senal-mas-fuerte', BUNDLED_TRACKS)).toBe(false);
    expect(isPuzzleUnlocked(played('javascript/objetos-y-arrays'), 'banco', 'senal-mas-fuerte', BUNDLED_TRACKS)).toBe(true);
  });

  it('si el contenido del servidor no trae ninguno de sus niveles, queda abierto', () => {
    const without = BUNDLED_TRACKS.filter((t) => t.id !== 'sql');
    expect(isPuzzleUnlocked(emptyProgress(), 'misterio', 'tanque-vacio', without)).toBe(true);
    expect(isWorkshopUnlocked(emptyProgress(), 'horas-de-vuelo', without)).toBe(true);
  });
});

describe('qué nivel abre lo cerrado', () => {
  it('el de la pista donde el jugador lleva más; sin empezar ninguna, el primero', () => {
    expect(puzzleOpensWith(emptyProgress(), 'invernadero', 'primera-fila', BUNDLED_TRACKS)).toMatchObject({ trackId: 'python', others: true });
    expect(puzzleOpensWith(played('rust/hola-mundo'), 'invernadero', 'primera-fila', BUNDLED_TRACKS)).toMatchObject({ trackId: 'rust', levelId: 'bucles' });
    expect(workshopOpensWith(emptyProgress(), 'horas-de-vuelo', BUNDLED_TRACKS)).toMatchObject({ trackId: 'sql', trackName: 'SQL', others: false });
  });
});

describe('lo que abre cada nivel', () => {
  it('agrupado por tipo, y por pista sin repetir', () => {
    expect(unlocksOf('vim', 'modos')).toEqual({ puzzles: [], workshops: [] });
    expect(unlocksOf('vim', 'sustituir-y-contar').puzzles).toEqual([{ kind: 'laberinto', name: 'Laberinto Vim', ids: ['cuenta-los-pasos', 'salta-el-muro'] }]);
    const sql = gamesOfTrack(BUNDLED_TRACKS.find((t) => t.id === 'sql')!);
    expect(sql.puzzles).toEqual(PUZZLE_CATALOG.misterio.map((p) => `misterio/${p.id}`));
    expect(sql.workshops.map((w) => w.id)).toEqual(['la-bodega-en-tablas', 'horas-de-vuelo']);
  });

  it('terminar el nivel anuncia lo recién abierto; repetirlo, no', () => {
    const outcome = { trackId: 'vim', levelId: 'hjkl', boss: false, mistakes: 0, overPar: 0, underPar: 0, maxCombo: 1, exercises: 1 };
    const now = new Date(at);
    const first = applyOutcome(emptyProgress(), outcome, BUNDLED_TRACKS, now);
    expect(first.unlocked).toEqual({ puzzles: [{ kind: 'laberinto', name: 'Laberinto Vim', ids: ['primeros-pasos'] }], workshops: [] });
    expect(applyOutcome(first.progress, outcome, BUNDLED_TRACKS, now).unlocked).toEqual({ puzzles: [], workshops: [] });
  });

  it('la prueba de un mundo anuncia todo lo que abre', () => {
    const js = BUNDLED_TRACKS.find((t) => t.id === 'javascript')!;
    const r = applyPlacement(emptyProgress(), js, 0, 0, [], BUNDLED_TRACKS, new Date(at));
    expect(r.unlocked.workshops.map((w) => w.id)).toEqual(['bitacora-de-a-bordo', 'ficha-de-tripulante']);
    expect(r.unlocked.puzzles.map((g) => g.kind)).toEqual(['invernadero', 'fabrica']);
  });

  it('lo que ya estaba abierto desde otra pista no se anuncia otra vez', () => {
    const before = played('python/colecciones-y-bucles');
    expect(newlyUnlocked(before, { ...before, levels: { ...before.levels, 'rust/bucles': rec } }, BUNDLED_TRACKS)).toEqual({ puzzles: [], workshops: [] });
  });
});
