// La guía de un mundo: todas sus lecciones juntas, para leerlas de corrido o volver a una idea sin jugar el nivel.

import { useEffect, type CSSProperties } from 'react';
import { isCompleted, isUnlocked } from '../core/game';
import { hrefFor, useFullTrack, useGame, useTrack } from '../state';
import { TrackBadge } from '../ui/common';
import { focusSection, guideLevelSection } from '../ui/focus';
import { Inline, Markdown } from '../ui/Markdown';
import { LessonDemo } from '../ui/demo/LessonDemo';
import { ListenButton } from '../ui/Listen';
import { Mascot } from '../ui/Mascot';
import { AssignmentBuilder } from './Assignment';

export function Guide({ trackId, worldIndex, levelId }: { trackId: string; worldIndex: number; levelId?: string }) {
  const { progress } = useGame();
  const summary = useTrack(trackId);
  const track = useFullTrack(summary ? trackId : null);
  const world = track?.worlds[worldIndex];
  const ready = world !== undefined;

  // Abierta en un nivel (desde el buscador): la lección de ese nivel arriba, con el foco en su título. App ya lo hace
  // al cambiar de ruta, pero la primera vez la pista llega después, y la sección todavía no estaba.
  useEffect(() => {
    if (!ready || !levelId) return;
    const id = window.requestAnimationFrame(() => focusSection(guideLevelSection(levelId)));
    return () => window.cancelAnimationFrame(id);
  }, [ready, levelId, trackId, worldIndex]);

  if (summary && track === undefined) {
    return (
      <main className="page narrow">
        <div className="loading-note">
          <Mascot mood="pensando" size={64} />
          <p className="muted" role="status">Cargando la guía…</p>
        </div>
      </main>
    );
  }
  if (!summary || !track || !world) {
    return (
      <main className="page narrow">
        <h1>No encontré esa guía</h1>
        <p>Puede que el enlace esté mal: abre la guía desde el mapa de la pista.</p>
        <a className="btn" href={summary ? hrefFor({ name: 'track', trackId }) : hrefFor({ name: 'home' })}>
          {summary ? 'Volver al mapa' : 'Volver al inicio'}
        </a>
      </main>
    );
  }

  return (
    <main className="page narrow guide" style={{ '--track': track.color } as CSSProperties}>
      <div className="crumbs">
        <a href={hrefFor({ name: 'track', trackId: track.id })}>
          <TrackBadge track={track} size={28} /> {track.name}
        </a>
      </div>
      <p className="eyebrow">Guía · Mundo {worldIndex + 1}</p>
      <h1>{world.title}</h1>
      <p className="muted"><Inline text={world.description} /></p>
      <p>
        <a className="guide-link" href={hrefFor({ name: 'reference', trackId: track.id, worldIndex })}>
          Hoja de referencia: solo los comandos, el código y los consejos, para consultar o imprimir
        </a>
      </p>
      {world.levels.map((l) => {
        const done = isCompleted(progress, track.id, l.id);
        const open = isUnlocked(progress, track, l.id);
        return (
          <section key={l.id} id={guideLevelSection(l.id)} className="guide-level" aria-labelledby={`guia-nivel-${l.id}`}>
            <h2 id={`guia-nivel-${l.id}`}>
              {l.title}
              {done && <span className="pill done">Terminado</span>}
            </h2>
            <ListenButton source={l.lesson} title={l.title} />
            <article className="card lesson">
              {l.demo && <LessonDemo demo={l.demo} syntax={track.syntax} />}
              <Markdown source={l.lesson} syntax={track.syntax} />
            </article>
            {open && (
              <a className="btn ghost" href={hrefFor({ name: 'level', trackId: track.id, levelId: l.id })}>
                {done ? `Jugar «${l.title}» otra vez` : `Jugar «${l.title}»`}
              </a>
            )}
          </section>
        );
      })}
      <AssignmentBuilder key={`${track.id}--${worldIndex}`} trackId={track.id} worldTitle={world.title} levels={world.levels} />
      <div className="hero-actions">
        <a className="btn primary" href={hrefFor({ name: 'track', trackId: track.id })}>Volver al mapa</a>
      </div>
    </main>
  );
}
