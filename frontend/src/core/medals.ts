// Las medallas por pista: bronce, plata, oro y épica. Funciones puras sobre el progreso.

import { allLevels, levelKey, type Progress } from './game';
import type { TrackLike } from './types';

export type MedalGrade = 'bronce' | 'plata' | 'oro' | 'epica';
export const MEDAL_GRADES: MedalGrade[] = ['bronce', 'plata', 'oro', 'epica'];

/** 0 sin medalla, 1 bronce … 4 épica: lo que cuentan las monedas (10 por grado). */
export function gradeCount(g: MedalGrade | null): number {
  return g === null ? 0 : MEDAL_GRADES.indexOf(g) + 1;
}

type Level = { id: string; boss?: boolean };

// «Jugado» = terminado y no saltado con la prueba.
const isPlayed = (p: Progress, trackId: string, levelId: string) => {
  const rec = p.levels[levelKey(trackId, levelId)];
  return rec !== undefined && !rec.skipped;
};

/** El nivel que da el bronce: el jefe del primer mundo; si no tiene jefe, su último nivel. */
function bronzeLevel(track: TrackLike): Level | undefined {
  const world = track.worlds.find((w) => w.levels.length > 0);
  if (!world) return undefined;
  return world.levels.find((l) => l.boss) ?? world.levels[world.levels.length - 1];
}

interface Counts {
  bronze: number;
  played: number;
  threeStars: number;
  bosses: number;
  legendaryBosses: number;
  total: number;
}

function counts(p: Progress, track: TrackLike): Counts {
  const levels: Level[] = allLevels(track);
  const bronze = bronzeLevel(track);
  const bosses = levels.filter((l) => l.boss);
  return {
    bronze: bronze && isPlayed(p, track.id, bronze.id) ? 1 : 0,
    played: levels.filter((l) => isPlayed(p, track.id, l.id)).length,
    threeStars: levels.filter((l) => isPlayed(p, track.id, l.id) && p.levels[levelKey(track.id, l.id)].stars >= 3).length,
    bosses: bosses.length,
    legendaryBosses: bosses.filter((l) => p.levels[levelKey(track.id, l.id)]?.legendary).length,
    total: levels.length,
  };
}

/** El grado más alto ganado en una pista, o `null` si aún no hay ninguno. */
export function medalGrade(p: Progress, track: TrackLike): MedalGrade | null {
  const c = counts(p, track);
  if (c.bronze === 0) return null;
  if (c.played < c.total) return 'bronce';
  if (c.threeStars < c.total) return 'plata';
  if (c.legendaryBosses < c.bosses) return 'oro';
  return 'epica';
}

/** El grado de cada pista que ya tiene medalla (las demás no aparecen). */
export function medalGrades(p: Progress, tracks: TrackLike[]): Record<string, MedalGrade> {
  const out: Record<string, MedalGrade> = {};
  for (const t of tracks) {
    const g = medalGrade(p, t);
    if (g) out[t.id] = g;
  }
  return out;
}

/** El avance hacia el grado que sigue; `null` con la épica (no hay más). */
export function nextMedal(p: Progress, track: TrackLike): { grade: MedalGrade; current: number; target: number } | null {
  const g = medalGrade(p, track);
  if (g === 'epica') return null;
  const c = counts(p, track);
  switch (g) {
    case null:
      return { grade: 'bronce', current: c.bronze, target: 1 };
    case 'bronce':
      return { grade: 'plata', current: c.played, target: c.total };
    case 'plata':
      return { grade: 'oro', current: c.threeStars, target: c.total };
    default:
      return { grade: 'epica', current: c.legendaryBosses, target: c.bosses };
  }
}
