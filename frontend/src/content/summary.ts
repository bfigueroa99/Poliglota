// El resumen de una pista: lo que la app necesita sin las lecciones ni los ejercicios. Lo usan el plugin de
// Vite (para armar el índice al compilar) y la app (si el servidor manda pistas completas).

import type { Track, TrackSummary } from '../core/types';

export function toSummary(track: Track | TrackSummary): TrackSummary {
  return {
    id: track.id,
    name: track.name,
    glyph: track.glyph,
    color: track.color,
    tagline: track.tagline,
    syntax: track.syntax,
    ...(track.area ? { area: track.area } : {}),
    worlds: track.worlds.map((w) => ({
      id: w.id,
      title: w.title,
      description: w.description,
      levels: w.levels.map((l) => ({
        id: l.id,
        title: l.title,
        ...(l.boss ? { boss: true } : {}),
        exerciseCount: 'exercises' in l ? l.exercises.length : l.exerciseCount,
      })),
    })),
  };
}
