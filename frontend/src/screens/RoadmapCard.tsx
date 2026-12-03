// El camino recomendado del inicio: todas las pistas en etapas (content/path.ts), con lo hecho y la que sigue. La que
// sigue sale de `recommendOnPath`: primero las bases de cada herramienta y después la primera pista sin terminar de las
// demás etapas, aunque haya otras empezadas más adelante, con la herramienta que va más atrás para calentar en
// paralelo. Es una recomendación: las pistas siguen todas abiertas.
// Se ven siempre todas las etapas, pero solo la que va en curso trae sus fichas: las demás dicen los nombres de sus
// pistas en una línea, y un botón las abre todas. Con todas las fichas a la vista, en el celular la tarjeta medía unos
// 2700 px y dejaba la lista de pistas muy abajo.

import { useId, useState, type CSSProperties } from 'react';
import { pathStages, recommendOnPath } from '../content/path';
import { isCompleted, nextLevel, trackStats } from '../core/game';
import { hrefFor, useGame } from '../state';
import { ProgressBar, TrackBadge } from '../ui/common';
import { plural } from '../ui/plural';

export function RoadmapCard() {
  const { progress, tracks } = useGame();
  const titleId = useId();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const stages = pathStages(tracks).map((stage) => ({
    ...stage,
    tracks: stage.tracks.map((track) => {
      const stats = trackStats(progress, track);
      const basesDone = (track.worlds[0]?.levels ?? []).every((l) => isCompleted(progress, track.id, l.id));
      return { track, stats, finished: stats.done >= stats.total, basesDone };
    }),
  }));
  const all = stages.flatMap((s) => s.tracks);
  if (all.length === 0) return null;
  const rec = recommendOnPath(
    stages.map((s) => ({
      habit: s.habit,
      tracks: s.tracks.map((t) => ({ id: t.track.id, finished: t.finished, basesDone: t.basesDone, share: t.stats.total ? t.stats.done / t.stats.total : 1 })),
    })),
  );
  const next = all.find((t) => t.track.id === rec.main);
  const warmup = all.find((t) => t.track.id === rec.warmup);
  const nextStage = next ? stages.findIndex((s) => s.tracks.includes(next)) : -1;
  const doneTracks = all.filter((t) => t.finished).length;
  const levelsDone = all.reduce((n, t) => n + t.stats.done, 0);
  const levelsTotal = all.reduce((n, t) => n + t.stats.total, 0);

  return (
    <section className="card roadmap" aria-labelledby={titleId}>
      <div className="roadmap-head">
        <h2 id={titleId}>Camino recomendado</h2>
        <span className="pill">
          {doneTracks} de {plural(all.length, 'pista')}
        </span>
      </div>
      <p className="muted small roadmap-intro">
        Un orden para hacer todas las pistas: cada etapa se apoya en las anteriores. Si ya sabes algo, en el mapa de cada
        pista puedes saltarlo con una prueba.
      </p>
      <ProgressBar value={levelsDone} max={levelsTotal} label="Avance en el camino" valueText={`${levelsDone} de ${levelsTotal} niveles`} />
      {next ? (
        <div className="roadmap-next">
          <p>
            Te toca <strong>{next.track.name}</strong>, en la etapa {nextStage + 1}: {stages[nextStage].title}.
          </p>
          <a className="btn primary" href={hrefFor({ name: 'level', trackId: next.track.id, levelId: nextLevel(progress, next.track).id })}>
            Seguir con {next.track.name}
          </a>
          {warmup && (
            <>
              <p className="muted small">
                Y para calentar, un nivel de <strong>{warmup.track.name}</strong>: un rato cada día rinde más que todo de una vez.
              </p>
              <a className="btn ghost" href={hrefFor({ name: 'level', trackId: warmup.track.id, levelId: nextLevel(progress, warmup.track).id })}>
                Calentar con {warmup.track.name}
              </a>
            </>
          )}
        </div>
      ) : (
        <p className="roadmap-next">Hiciste el camino completo.</p>
      )}
      <ol className="roadmap-stages" id={listId}>
        {stages.map((stage, i) => {
          const complete = stage.tracks.every((t) => t.finished);
          const state = complete ? ' is-done' : i === nextStage ? ' is-current' : '';
          const shown = open || i === nextStage;
          return (
            <li key={stage.id} className={`roadmap-stage${state}`}>
              {/* El número (o el ✓) es la marca del dibujo; el título lleva lo mismo dicho para el lector de pantalla. */}
              <span className="roadmap-step" aria-hidden="true">
                {complete ? '✓' : i + 1}
              </span>
              <div className="roadmap-body">
                {/* Los espacios van fuera de los .sr-only: dentro, el cálculo del nombre accesible los recorta. */}
                <h3>
                  <span className="sr-only">Etapa {i + 1}:</span> {stage.title}
                  {complete && (
                    <>
                      {' '}
                      <span className="sr-only">(completa)</span>
                    </>
                  )}
                </h3>
                {!shown ? (
                  <p className="muted small">{stage.tracks.map((t) => t.track.name).join(' · ')}</p>
                ) : (
                  <>
                    <p className="muted small">{stage.why}</p>
                    <ul className="roadmap-tracks">
                      {stage.tracks.map((t) => (
                        <li key={t.track.id}>
                          <a
                            className={t.finished ? 'roadmap-track is-done' : 'roadmap-track'}
                            href={hrefFor({ name: 'track', trackId: t.track.id })}
                            style={{ '--track': t.track.color } as CSSProperties}
                            aria-current={t === next ? 'step' : undefined}
                          >
                            <TrackBadge track={t.track} size={28} />
                            <span>{t.track.name}</span>
                            {t.finished ? (
                              <>
                                <span className="roadmap-check" aria-hidden="true">✓</span>{' '}
                                <span className="sr-only">(terminada)</span>
                              </>
                            ) : t.stats.done > 0 ? (
                              <>
                                {' '}
                                <span className="pill">{Math.round((t.stats.done / t.stats.total) * 100)} %</span>
                              </>
                            ) : null}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <button type="button" className="link-btn roadmap-toggle" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((o) => !o)}>
        {open ? 'Ver menos' : 'Ver todas las pistas del camino'}
      </button>
    </section>
  );
}
