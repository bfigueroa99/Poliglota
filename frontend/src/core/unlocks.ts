// Los puzzles y los talleres dentro del camino, sin React: cuáles están abiertos, qué nivel abre los demás, cuáles se
// abren en cada nivel y cuánto se lleva de ellos, aparte de los niveles. Todo se calcula con lo que el progreso ya
// guarda (`levels`, `puzzles`, `workshops`): no hay un campo nuevo, así que quien ya jugaba tiene abierto lo que le
// corresponde desde el primer día. El lugar de cada uno en el camino está en puzzles/gates.ts.

import { PUZZLE_CATALOG, PUZZLE_KIND_IDS, PUZZLE_KIND_NAMES } from '../puzzles/catalog';
import { PUZZLE_GATES, WORKSHOP_GATES, type Gate } from '../puzzles/gates';
import type { PuzzleKindId } from '../puzzles/types';
import { WORKSHOP_LIST } from '../workshops/list';
import type { WorkshopSummary } from '../workshops/types';
import type { Progress } from './game';
import { isWorkshopDone, stepsDone } from './workshops';

type Played = Pick<Progress, 'levels' | 'puzzles' | 'workshops'>;
/** Lo que se necesita de una pista: sus niveles, con el título para decir cuál falta. */
interface GateTrack {
  id: string;
  worlds: { levels: { id: string }[] }[];
}
interface NamedTrack extends GateTrack {
  name: string;
  worlds: { levels: { id: string; title: string }[] }[];
}

const inTracks = (tracks: readonly GateTrack[], key: string): boolean => {
  const [trackId, levelId] = key.split('/');
  return tracks.some((t) => t.id === trackId && t.worlds.some((w) => w.levels.some((l) => l.id === levelId)));
};

/**
 * Si el camino ya abrió algo: terminó alguno de sus niveles. Sin lugar en el camino está abierto, y también si ninguno
 * de sus niveles existe en las pistas que hay (el contenido se edita en el servidor): nada queda cerrado para siempre.
 */
function gateOpen(p: Played, gate: Gate | undefined, tracks: readonly GateTrack[]): boolean {
  return !gate || gate.some((key) => key in p.levels) || !gate.some((key) => inTracks(tracks, key));
}

/** Si un puzzle está abierto. Uno ya resuelto no se vuelve a cerrar. El día de las Transmisiones va aparte (`isPuzzleOpen`). */
export function isPuzzleUnlocked(p: Played, kind: PuzzleKindId, id: string, tracks: readonly GateTrack[]): boolean {
  return `${kind}/${id}` in (p.puzzles ?? {}) || gateOpen(p, PUZZLE_GATES[kind][id], tracks);
}

/** Si un taller está abierto. Uno ya empezado no se vuelve a cerrar. */
export function isWorkshopUnlocked(p: Played, id: string, tracks: readonly GateTrack[]): boolean {
  return stepsDone(p.workshops, id) > 0 || gateOpen(p, WORKSHOP_GATES[id], tracks);
}

/** El nivel que abre algo cerrado, para decirlo y llevar hasta él. */
export interface OpensWith {
  trackId: string;
  trackName: string;
  levelId: string;
  title: string;
  /** Si otros niveles, de otras pistas, también lo abren. */
  others: boolean;
}

/** De los niveles que abren algo, el de la pista donde el jugador lleva más niveles; si no empezó ninguna, el primero. */
function opensWith(p: Played, gate: Gate | undefined, tracks: readonly NamedTrack[]): OpensWith | null {
  const options = (gate ?? []).flatMap((key) => {
    const [trackId, levelId] = key.split('/');
    const track = tracks.find((t) => t.id === trackId);
    const level = track?.worlds.flatMap((w) => w.levels).find((l) => l.id === levelId);
    if (!track || !level) return [];
    const played = Object.keys(p.levels).filter((k) => k.startsWith(`${trackId}/`)).length;
    return [{ trackId, trackName: track.name, levelId, title: level.title, played }];
  });
  if (options.length === 0) return null;
  const { played: _, ...best } = options.reduce((a, b) => (b.played > a.played ? b : a));
  return { ...best, others: options.length > 1 };
}

export const puzzleOpensWith = (p: Played, kind: PuzzleKindId, id: string, tracks: readonly NamedTrack[]) => opensWith(p, PUZZLE_GATES[kind][id], tracks);
export const workshopOpensWith = (p: Played, id: string, tracks: readonly NamedTrack[]) => opensWith(p, WORKSHOP_GATES[id], tracks);

/** Los puzzles de un tipo que abre un mismo nivel. */
export interface PuzzleGroup {
  kind: PuzzleKindId;
  name: string;
  ids: readonly string[];
}

/** Lo que abre un nivel: sus puzzles, por tipo, y sus talleres. */
export interface LevelUnlocks {
  puzzles: readonly PuzzleGroup[];
  workshops: readonly WorkshopSummary[];
}

const NOTHING: LevelUnlocks = { puzzles: [], workshops: [] };

/** Todo lo que abre cada nivel, por su clave `pista/nivel`, en el orden de las secciones. */
const BY_LEVEL: ReadonlyMap<string, LevelUnlocks> = (() => {
  const out = new Map<string, { puzzles: { kind: PuzzleKindId; name: string; ids: string[] }[]; workshops: WorkshopSummary[] }>();
  const at = (key: string) => {
    const found = out.get(key) ?? { puzzles: [], workshops: [] };
    out.set(key, found);
    return found;
  };
  for (const kind of PUZZLE_KIND_IDS) {
    for (const { id } of PUZZLE_CATALOG[kind]) {
      for (const key of PUZZLE_GATES[kind][id] ?? []) {
        const { puzzles } = at(key);
        const group = puzzles.find((g) => g.kind === kind);
        if (group) group.ids.push(id);
        else puzzles.push({ kind, name: PUZZLE_KIND_NAMES[kind], ids: [id] });
      }
    }
  }
  for (const w of WORKSHOP_LIST) for (const key of WORKSHOP_GATES[w.id] ?? []) at(key).workshops.push(w);
  return out;
})();

/** Los puzzles y talleres que abre un nivel. */
export function unlocksOf(trackId: string, levelId: string): LevelUnlocks {
  return BY_LEVEL.get(`${trackId}/${levelId}`) ?? NOTHING;
}

/** Los puzzles y talleres que se abren a lo largo de una pista, sin repetir. */
export function gamesOfTrack(track: GateTrack): { puzzles: string[]; workshops: WorkshopSummary[] } {
  const all = track.worlds.flatMap((w) => w.levels.map((l) => unlocksOf(track.id, l.id)));
  return {
    puzzles: [...new Set(all.flatMap((u) => u.puzzles.flatMap((g) => g.ids.map((id) => `${g.kind}/${id}`))))],
    workshops: [...new Set(all.flatMap((u) => u.workshops))],
  };
}

/** El avance en los puzzles, aparte del de los niveles. `keys` son claves `tipo/id`; por omisión, todos. */
export function puzzleProgress(p: Played, tracks: readonly GateTrack[], keys: readonly string[] = ALL_KEYS) {
  const out = { solved: 0, open: 0, total: keys.length, stars: 0, maxStars: keys.length * 3 };
  for (const key of keys) {
    const [kind, id] = key.split('/') as [PuzzleKindId, string];
    const record = p.puzzles?.[key];
    if (record) out.solved++;
    out.stars += record?.stars ?? 0;
    if (isPuzzleUnlocked(p, kind, id, tracks)) out.open++;
  }
  return out;
}
const ALL_KEYS: readonly string[] = PUZZLE_KIND_IDS.flatMap((kind) => PUZZLE_CATALOG[kind].map((z) => `${kind}/${z.id}`));

/** El avance en los talleres, aparte del de los niveles: los terminados y los pasos aprobados. */
export function workshopProgress(p: Played, tracks: readonly GateTrack[], list: readonly Pick<WorkshopSummary, 'id' | 'steps'>[] = WORKSHOP_LIST) {
  const out = { done: 0, open: 0, total: list.length, steps: 0, maxSteps: 0 };
  for (const w of list) {
    if (isWorkshopDone(p.workshops, w)) out.done++;
    if (isWorkshopUnlocked(p, w.id, tracks)) out.open++;
    out.steps += Math.min(stepsDone(p.workshops, w.id), w.steps);
    out.maxSteps += w.steps;
  }
  return out;
}

/** Lo que se abrió entre dos progresos: lo que un nivel recién terminado, o la prueba de un mundo, acaba de abrir. */
export function newlyUnlocked(before: Played, after: Played, tracks: readonly GateTrack[]): LevelUnlocks {
  if (before.levels === after.levels) return NOTHING;
  const puzzles = PUZZLE_KIND_IDS.flatMap((kind) => {
    const ids = PUZZLE_CATALOG[kind].map((z) => z.id).filter((id) => isPuzzleUnlocked(after, kind, id, tracks) && !isPuzzleUnlocked(before, kind, id, tracks));
    return ids.length > 0 ? [{ kind, name: PUZZLE_KIND_NAMES[kind], ids }] : [];
  });
  const workshops = WORKSHOP_LIST.filter((w) => isWorkshopUnlocked(after, w.id, tracks) && !isWorkshopUnlocked(before, w.id, tracks));
  return puzzles.length + workshops.length > 0 ? { puzzles, workshops } : NOTHING;
}
