// La hoja de referencia de un mundo (#443): por cada nivel, su título, su código y sus consejos, sin la prosa ni la
// animación de la lección. Para tenerla al lado mientras se practica, o en papel: «Imprimir» la deja sola en la hoja.

import type { CSSProperties } from 'react';
import { hrefFor, useFullTrack, useTrack } from '../state';
import { CodeBlock } from '../ui/Code';
import { TrackBadge } from '../ui/common';
import { Inline } from '../ui/Markdown';
import { Mascot } from '../ui/Mascot';
import { referenceSheet } from '../ui/reference';
import type { SyntaxId } from '../core/types';

export function Reference({ trackId, worldIndex }: { trackId: string; worldIndex: number }) {
  const summary = useTrack(trackId);
  const track = useFullTrack(summary ? trackId : null);
  const world = track?.worlds[worldIndex];

  if (summary && track === undefined) {
    return (
      <main className="page narrow">
        <div className="loading-note">
          <Mascot mood="pensando" size={64} />
          <p className="muted" role="status">Cargando la hoja de referencia…</p>
        </div>
      </main>
    );
  }
  if (!summary || !track || !world) {
    return (
      <main className="page narrow">
        <h1>No encontré esa hoja de referencia</h1>
        <p>Puede que el enlace esté mal: ábrela desde el mapa de la pista o desde la guía del mundo.</p>
        <a className="btn" href={summary ? hrefFor({ name: 'track', trackId }) : hrefFor({ name: 'home' })}>
          {summary ? 'Volver al mapa' : 'Volver al inicio'}
        </a>
      </main>
    );
  }

  const guide = hrefFor({ name: 'guide', trackId: track.id, worldIndex });
  return (
    <main className="page narrow reference-sheet" style={{ '--track': track.color } as CSSProperties}>
      <div className="crumbs">
        <a href={hrefFor({ name: 'track', trackId: track.id })}>
          <TrackBadge track={track} size={28} /> {track.name}
        </a>
      </div>
      <p className="eyebrow">Hoja de referencia · {track.name} · Mundo {worldIndex + 1}</p>
      <h1>{world.title}</h1>
      <p className="muted reference-intro">El código y los consejos de cada lección, para consultarlos rápido. Las explicaciones están en la guía.</p>
      <div className="hero-actions reference-actions">
        <button className="btn primary" type="button" onClick={() => window.print()}>
          Imprimir
        </button>
        <a className="btn ghost" href={guide}>Leer la guía del mundo</a>
      </div>
      <div className="reference-levels">
        {referenceSheet(world.levels).map((entry) => (
          <section key={entry.id} className="reference-level" aria-labelledby={`referencia-nivel-${entry.id}`}>
            <h2 id={`referencia-nivel-${entry.id}`}>{entry.title}</h2>
            {entry.items.map((item, i) =>
              item.kind === 'code' ? (
                <CodeBlock key={i} code={item.code} syntax={(item.lang || track.syntax) as SyntaxId} />
              ) : (
                <div key={i} className="tip">
                  <span className="tip-label">Consejo</span>
                  <p><Inline text={item.text} /></p>
                </div>
              ),
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
