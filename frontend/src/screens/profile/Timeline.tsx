// «Lo que terminaste» (issue #314): la línea de tiempo del perfil, de lo más nuevo a lo más viejo (core/timeline.ts), de a
// TIMELINE_PAGE con «Ver más». Es una lista ordenada con cada fecha en <time>: el lector la cuenta y lee el día.

import { useEffect, useMemo, useRef, useState } from 'react';
import { dayOf } from '../../core/game';
import { timeline, timelineText } from '../../core/timeline';
import { useGame } from '../../state';

export const TIMELINE_PAGE = 20;

const dateText = (iso: string) => new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });

export function Timeline() {
  const { progress, tracks } = useGame();
  const entries = useMemo(() => timeline(progress, tracks), [progress, tracks]);
  const [shown, setShown] = useState(TIMELINE_PAGE);
  // Al pedir más, el foco pasa a la primera entrada nueva: el botón puede desaparecer (si ya no queda nada) y el lector
  // sigue leyendo desde lo que acaba de aparecer, no desde el principio de la página.
  const [focusFrom, setFocusFrom] = useState<number | null>(null);
  const firstNew = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (focusFrom !== null) firstNew.current?.focus();
  }, [focusFrom]);
  const left = entries.length - shown;

  return (
    <section className="timeline" aria-label="Lo que terminaste">
      <h2 className="section-title">
        Lo que terminaste <span className="muted small">{entries.length} en total</span>
      </h2>
      <div className="card">
        {entries.length === 0 ? (
          <p className="muted small">Aquí aparece, con su fecha, cada mundo, jefe, taller, lab, puzzle y certificación que termines.</p>
        ) : (
          <ol className="timeline-list">
            {entries.slice(0, shown).map((e, i) => (
              <li key={e.key} ref={i === focusFrom ? firstNew : undefined} tabIndex={i === focusFrom ? -1 : undefined}>
                <time dateTime={dayOf(new Date(e.at))}>{dateText(e.at)}</time>
                <span className="timeline-text">{timelineText(e)}</span>
              </li>
            ))}
          </ol>
        )}
        {left > 0 && (
          <button
            className="btn ghost timeline-more"
            type="button"
            onClick={() => {
              setFocusFrom(shown);
              setShown(shown + TIMELINE_PAGE);
            }}
          >
            Ver más <span className="muted small">(quedan {left})</span>
          </button>
        )}
      </div>
    </section>
  );
}
