// El mapa de una pista: sus mundos y, en cada uno, el camino de niveles con su estado y sus estrellas.

import type { CSSProperties } from 'react';
import { isCompleted, isUnlocked, levelKey, nextLevel, trackStats } from '../core/game';
import { findTrack } from '../content';
import { hrefFor, useGame } from '../state';
import { ProgressBar, Stars, TrackBadge } from '../ui/common';

export function TrackMap({ trackId }: { trackId: string }) {
  const { progress } = useGame();
  const track = findTrack(trackId);
  if (!track) {
    return (
      <main className="page narrow">
        <p>No encontré esa pista.</p>
        <a className="btn" href={hrefFor({ name: 'home' })}>Volver al inicio</a>
      </main>
    );
  }
  const stats = trackStats(progress, track);
  const current = nextLevel(progress, track);
  let n = 0;

  return (
    <main className="page narrow" style={{ '--track': track.color } as CSSProperties}>
      <header className="track-head">
        <TrackBadge track={track} size={56} />
        <div>
          <h1>{track.name}</h1>
          <p className="muted">{track.tagline}</p>
        </div>
      </header>
      <div className="track-progress">
        <ProgressBar value={stats.done} max={stats.total} color={track.color} label="Niveles terminados" />
        <span className="muted small">
          {stats.done}/{stats.total} niveles · {stats.stars}/{stats.maxStars} ★
        </span>
      </div>

      {track.worlds.map((world, wi) => {
        const worldDone = world.levels.every((l) => isCompleted(progress, track.id, l.id));
        return (
          <section key={world.id} className="world">
            <div className="world-head">
              <span className="world-num">Mundo {wi + 1}</span>
              <h2>{world.title} {worldDone && <span className="world-done" title="Mundo completo">✓</span>}</h2>
              <p className="muted">{world.description}</p>
            </div>
            <ol className="path">
              {world.levels.map((level) => {
                const i = n++;
                const done = isCompleted(progress, track.id, level.id);
                const open = isUnlocked(progress, track, level.id);
                const isCurrent = level.id === current.id && !done;
                const rec = progress.levels[levelKey(track.id, level.id)];
                // Un zigzag suave: cada nodo se corre a un lado según su posición en la pista.
                const offset = Math.round(Math.sin(i * 1.1) * 28);
                const state = done ? 'done' : isCurrent ? 'current' : open ? 'open' : 'locked';
                const body = (
                  <>
                    <span className={`node ${state} ${level.boss ? 'boss' : ''}`} aria-hidden>
                      {level.boss ? '♛' : done ? '✓' : open ? i + 1 : '🔒'}
                    </span>
                    <span className="node-label">
                      <span className="node-title">{level.title}</span>
                      {rec ? <Stars count={rec.stars} size="sm" /> : <span className="muted small">{level.boss ? 'Jefe' : `${level.exercises.length} ejercicios`}</span>}
                    </span>
                  </>
                );
                return (
                  <li key={level.id} className="path-item" style={{ '--offset': `${offset}%` } as CSSProperties}>
                    {open ? (
                      <a className="path-link" href={hrefFor({ name: 'level', trackId: track.id, levelId: level.id })}>
                        {body}
                        {isCurrent && <span className="start-tag">¡Aquí!</span>}
                      </a>
                    ) : (
                      <span className="path-link locked" aria-disabled>
                        {body}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </main>
  );
}
