// La línea de tiempo del perfil (issue #314): qué se terminó y cuándo, de lo más nuevo a lo más viejo. Se arma solo con
// lo que el progreso ya guarda (sin campos nuevos): los niveles con su fecha, los talleres con `doneAt`, los puzzles
// resueltos y los certificados. Niveles sueltos no entran, para que la lista no se llene: solo mundos y jefes.

import { PUZZLE_CATALOG, PUZZLE_KIND_NAMES } from '../puzzles/catalog';
import type { PuzzleKindId } from '../puzzles/types';
import { WORKSHOP_LIST } from '../workshops/list';
import type { WorkshopKind } from '../workshops/types';
import { firstPlayed, levelKey, type LevelRecord, type Progress } from './game';

interface TimelineTrack {
  id: string;
  name: string;
  worlds: { id: string; title: string; levels: { id: string; title: string; boss?: boolean }[] }[];
}

type TimelineWorkshop = { id: string; kind: WorkshopKind; title: string };
type TimelinePuzzles = Partial<Record<PuzzleKindId | string, readonly { id: string; title: string }[]>>;
type TimelinePuzzleNames = Partial<Record<PuzzleKindId | string, string>>;

interface Base {
  /** Única en la lista: la clave de React. */
  key: string;
  /** Cuándo pasó (fecha y hora ISO, como la guarda el progreso). */
  at: string;
  title: string;
}

export type TimelineEntry =
  | (Base & { kind: 'world' | 'boss' | 'certificate'; trackName: string })
  | (Base & { kind: 'workshop'; workshopKind: WorkshopKind })
  | (Base & { kind: 'puzzle'; puzzleKind: string });

/** En el mismo instante (el jefe que cierra un mundo, la certificación que se reclama al terminar), lo más grande primero. */
const RANK: Record<TimelineEntry['kind'], number> = { certificate: 0, world: 1, boss: 2, workshop: 3, puzzle: 4 };

const played = (r: LevelRecord | undefined): r is LevelRecord => r !== undefined && !r.skipped;

/**
 * La línea de tiempo del progreso. Un mundo se termina el día de su último nivel jugado (`firstPlayed`: un nivel saltado
 * con la prueba y jugado después cuenta el día en que se jugó) y un nivel todavía saltado no lo termina, como en «Tu año».
 * Lo que ya no está en el contenido (una pista, un taller o un puzzle que se quitó) y una fecha que no se entiende se
 * dejan fuera: sin su nombre o su fecha, la entrada no diría nada.
 */
export function timeline(
  p: Progress,
  tracks: readonly TimelineTrack[],
  workshops: readonly TimelineWorkshop[] = WORKSHOP_LIST,
  puzzles: TimelinePuzzles = PUZZLE_CATALOG,
  puzzleNames: TimelinePuzzleNames = PUZZLE_KIND_NAMES,
): TimelineEntry[] {
  const out: TimelineEntry[] = [];
  for (const t of tracks) {
    for (const w of t.worlds) {
      const records = w.levels.map((l) => p.levels[levelKey(t.id, l.id)]);
      if (records.length > 0 && records.every(played)) {
        const last = records.map(firstPlayed).reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a));
        out.push({ kind: 'world', key: `world:${t.id}/${w.id}`, at: last, title: w.title, trackName: t.name });
      }
      for (const l of w.levels) {
        const r = p.levels[levelKey(t.id, l.id)];
        if (l.boss && played(r)) out.push({ kind: 'boss', key: `boss:${t.id}/${l.id}`, at: firstPlayed(r), title: l.title, trackName: t.name });
      }
    }
    const cert = p.certificates?.[t.id];
    if (cert) out.push({ kind: 'certificate', key: `certificate:${t.id}`, at: cert.at, title: t.name, trackName: t.name });
  }
  for (const w of workshops) {
    const done = p.workshops?.[w.id]?.doneAt;
    if (done) out.push({ kind: 'workshop', key: `workshop:${w.id}`, at: done, title: w.title, workshopKind: w.kind });
  }
  for (const [key, r] of Object.entries(p.puzzles ?? {})) {
    const slash = key.indexOf('/');
    const kind = key.slice(0, slash);
    const def = puzzles[kind]?.find((x) => x.id === key.slice(slash + 1));
    const name = puzzleNames[kind];
    if (def && name) out.push({ kind: 'puzzle', key: `puzzle:${key}`, at: r.at, title: def.title, puzzleKind: name });
  }
  return out
    .filter((e) => !Number.isNaN(Date.parse(e.at)))
    // Con la misma fecha y el mismo tipo, por la clave: el orden no depende de cómo se guardó el progreso (un dispositivo
    // y otro pueden traer los puzzles en otro orden).
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || RANK[a.kind] - RANK[b.kind] || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

/** Lo que se terminó, en una frase: «Terminaste el mundo «Primeros pasos» de Vim». */
export function timelineText(e: TimelineEntry): string {
  switch (e.kind) {
    case 'world':
      return `Terminaste el mundo «${e.title}» de ${e.trackName}`;
    case 'boss':
      return `Venciste a «${e.title}» en ${e.trackName}`;
    case 'certificate':
      return `Ganaste la certificación de ${e.trackName}`;
    case 'workshop':
      return `Terminaste el ${e.workshopKind} «${e.title}»`;
    case 'puzzle':
      return `Resolviste «${e.title}» en ${e.puzzleKind}`;
  }
}
