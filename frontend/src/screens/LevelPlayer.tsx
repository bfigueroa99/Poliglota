// Un nivel: arma la sesión (lección, ejercicios, vidas) y se la pasa al reproductor.

import { useMemo } from 'react';
import { allLevels, isUnlocked } from '../core/game';
import { exerciseKey } from '../core/review';
import { hrefFor, useFullTrack, useGame, useTrack } from '../state';
import { Player, type PlaySpec } from './Player';

export function LevelPlayer({ trackId, levelId }: { trackId: string; levelId: string }) {
  const { progress } = useGame();
  const summary = useTrack(trackId);
  const track = useFullTrack(summary ? trackId : null);
  const levels = useMemo(() => (track ? allLevels(track) : []), [track]);
  const index = levels.findIndex((l) => l.id === levelId);
  const level = index >= 0 ? levels[index] : undefined;

  const spec = useMemo<PlaySpec | null>(() => {
    if (!track || !level) return null;
    const next = levels[index + 1];
    return {
      mode: 'level',
      title: level.title,
      color: track.color,
      items: level.exercises.map((exercise) => ({
        exercise,
        key: exerciseKey(track.id, level.id, exercise),
        trackId: track.id,
        levelId: level.id,
        syntax: track.syntax,
      })),
      hearts: level.boss ? 4 : 3,
      backHref: hrefFor({ name: 'track', trackId: track.id }),
      backLabel: 'Volver al mapa',
      lesson: { markdown: level.lesson, syntax: track.syntax, trackName: track.name, glyph: track.glyph },
      level: { trackId: track.id, levelId: level.id, boss: !!level.boss },
      nextHref: next ? hrefFor({ name: 'level', trackId: track.id, levelId: next.id }) : undefined,
    };
  }, [track, level, levels, index]);

  if (summary && track === undefined) {
    return (
      <main className="page narrow">
        <p className="muted" role="status">Cargando el nivel…</p>
      </main>
    );
  }
  if (!summary || !spec || !level) {
    return (
      <main className="page narrow">
        <p>No encontré ese nivel.</p>
        <a className="btn" href={hrefFor({ name: 'home' })}>Volver al inicio</a>
      </main>
    );
  }
  if (!isUnlocked(progress, summary, level.id)) {
    return (
      <main className="page narrow">
        <p>Este nivel todavía está bloqueado: termina el anterior para abrirlo.</p>
        <a className="btn" href={hrefFor({ name: 'track', trackId })}>Volver al mapa</a>
      </main>
    );
  }
  // La clave reinicia la partida al cambiar de nivel.
  return <Player key={`${trackId}/${levelId}`} spec={spec} />;
}
