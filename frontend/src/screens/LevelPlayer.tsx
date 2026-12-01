// Un nivel: arma la sesión (lección, ejercicios, vidas) y se la pasa al reproductor. Con `legendary`, la misma
// partida en modo legendario: sin lección ni ayudas, en otro orden y sin margen de error.

import { useMemo } from 'react';
import { allLevels, canGoLegendary, isUnlocked, LEGENDARY_HEARTS } from '../core/game';
import { exerciseKey } from '../core/review';
import { hrefFor, useFullTrack, useGame, useTrack } from '../state';
import { Mascot } from '../ui/Mascot';
import { Player, type PlaySpec } from './Player';

function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function LevelPlayer({ trackId, levelId, legendary = false }: { trackId: string; levelId: string; legendary?: boolean }) {
  const { progress } = useGame();
  const summary = useTrack(trackId);
  const track = useFullTrack(summary ? trackId : null);
  const levels = useMemo(() => (track ? allLevels(track) : []), [track]);
  const index = levels.findIndex((l) => l.id === levelId);
  const level = index >= 0 ? levels[index] : undefined;

  const spec = useMemo<PlaySpec | null>(() => {
    if (!track || !level) return null;
    const next = levels[index + 1];
    const items = level.exercises.map((exercise) => ({
      exercise,
      key: exerciseKey(track.id, level.id, exercise),
      trackId: track.id,
      levelId: level.id,
      syntax: track.syntax,
    }));
    const common = {
      title: level.title,
      color: track.color,
      backHref: hrefFor({ name: 'track', trackId: track.id }),
      backLabel: 'Volver al mapa',
      level: { trackId: track.id, levelId: level.id, boss: !!level.boss },
    };
    if (legendary) {
      return { ...common, mode: 'legendary', items: shuffle(items), hearts: LEGENDARY_HEARTS, intro: { trackName: track.name, glyph: track.glyph } };
    }
    return {
      ...common,
      mode: 'level',
      items,
      hearts: level.boss ? 4 : 3,
      lesson: { markdown: level.lesson, syntax: track.syntax, trackName: track.name, glyph: track.glyph, demo: level.demo },
      nextHref: next ? hrefFor({ name: 'level', trackId: track.id, levelId: next.id }) : undefined,
    };
  }, [track, level, levels, index, legendary]);

  if (summary && track === undefined) {
    return (
      <main className="page narrow">
        <div className="loading-note">
          <Mascot mood="pensando" size={64} />
          <p className="muted" role="status">Cargando el nivel…</p>
        </div>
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
  if (legendary && !canGoLegendary(progress, trackId, level.id)) {
    return (
      <main className="page narrow">
        <h1>Modo legendario: {level.title}</h1>
        <p>El modo legendario se abre al terminar el nivel con 3 estrellas.</p>
        <div className="hero-actions">
          <a className="btn primary" href={hrefFor({ name: 'level', trackId, levelId: level.id })}>Jugar el nivel</a>
          <a className="btn ghost" href={hrefFor({ name: 'track', trackId })}>Volver al mapa</a>
        </div>
      </main>
    );
  }
  // La clave reinicia la partida al cambiar de nivel.
  return <Player key={`${legendary ? 'leyenda:' : ''}${trackId}/${levelId}`} spec={spec} />;
}
