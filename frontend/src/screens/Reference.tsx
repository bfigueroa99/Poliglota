// La hoja de referencia de un mundo (#443): por cada nivel, su título, su código y sus consejos, sin la prosa ni la
// animación de la lección. Para tenerla al lado mientras se practica, o en papel: «Imprimir» la deja sola en la hoja.

import type { CSSProperties } from 'react';
import { hrefFor, useFullTrack, useTrack } from '../state';
import { CodeBlock } from '../ui/Code';
import { TrackBadge } from '../ui/common';
import { Inline } from '../ui/Markdown';
import { Mascot } from '../ui/Mascot';
import { hasWideCode, referenceSheet, type ReferenceEntry } from '../ui/reference';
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
      <p className="muted reference-intro">Los comandos, el código y los consejos de cada lección, para consultarlos rápido. Las explicaciones están en la guía.</p>
      <div className="hero-actions reference-actions">
        <button className="btn primary" type="button" onClick={() => window.print()}>
          Imprimir
        </button>
        <a className="btn ghost" href={guide}>Leer la guía del mundo</a>
      </div>
      <div className="reference-levels">
        {referenceSheet(world.levels).map((entry) => <ReferenceLevel key={entry.id} entry={entry} syntax={track.syntax} />)}
      </div>
    </main>
  );
}

/** Un nivel de la hoja: su título y lo que se sacó de su lección; si no se sacó nada, lo dice (la idea está en la guía). */
export function ReferenceLevel({ entry, syntax }: { entry: ReferenceEntry; syntax: SyntaxId }) {
  return (
    <section className={`reference-level${hasWideCode(entry) ? ' is-wide' : ''}`} aria-labelledby={`referencia-nivel-${entry.id}`}>
      <h2 id={`referencia-nivel-${entry.id}`}>{entry.title}</h2>
      {entry.items.length === 0 && <p className="muted">Sin código ni consejos: este nivel se lee en la guía.</p>}
      {entry.items.map((item, i) =>
        item.kind === 'code' ? (
          <CodeBlock key={i} code={item.code} syntax={(item.lang || syntax) as SyntaxId} />
        ) : item.kind === 'list' ? (
          <ul key={i} className="reference-list">
            {item.items.map((it, j) => <li key={j}><Inline text={it} /></li>)}
          </ul>
        ) : (
          <div key={i} className="tip">
            <span className="tip-label">Consejo</span>
            <p><Inline text={item.text} /></p>
          </div>
        ),
      )}
    </section>
  );
}
