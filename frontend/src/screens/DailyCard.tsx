// La tarjeta del reto del día, en el inicio y en Práctica: qué trae hoy, o que ya se hizo (con el resultado para
// volver a copiarlo, si quedó en este dispositivo), y la cuarta parte, opcional: el reto de código.

import { useId } from 'react';
import { dailyTrackId, isDailyCodeDone, isDailyDone } from '../core/daily';
import { DAILY_XP, dayOf } from '../core/game';
import { loadDailyShare } from '../core/storage';
import { hrefFor, useGame } from '../state';
import { ShareBox } from '../ui/Share';

export function DailyCard() {
  const { progress, tracks } = useGame();
  const today = dayOf(new Date());
  const done = isDailyDone(progress, today);
  const codeDone = isDailyCodeDone(progress, today);
  const track = tracks.find((t) => t.id === dailyTrackId(today, tracks.map((x) => x.id)));
  const share = done ? loadDailyShare(today) : null;
  const titleId = useId();
  return (
    <section className={`card daily-card${done ? ' is-done' : ''}`} aria-labelledby={titleId}>
      <div className="daily-card-head">
        <h2 id={titleId}>Reto del día</h2>
        {done && <span className="pill done">Hecho</span>}
      </div>
      {done ? (
        <>
          <p className="muted">Ya lo hiciste hoy. Mañana hay otro.</p>
          {share && <ShareBox text={share} />}
          <CodeLine done={codeDone} />
        </>
      ) : (
        <>
          <p>
            Un reto de Vim, un texto para escribir y un ejercicio de {track?.name ?? 'una pista'}. Es el mismo para todos
            hoy.
          </p>
          <p className="muted small">
            Cada parte que sale bien da {DAILY_XP} XP, y terminarlo suma a tu racha. Si un día no lo juegas, no pierdes
            nada.
          </p>
          <a className="btn primary" href={hrefFor({ name: 'daily' })}>Jugar el reto</a>
          <CodeLine done={codeDone} />
        </>
      )}
    </section>
  );
}

/** La cuarta parte del reto, aparte de las otras tres: se puede hacer antes, después o nunca. */
function CodeLine({ done }: { done: boolean }) {
  return done ? (
    <p className="muted small daily-code-line">
      Reto de código: resuelto hoy. <a href={hrefFor({ name: 'dailyCode' })}>Volver a verlo</a>
    </p>
  ) : (
    <p className="small daily-code-line">
      Opcional: <a href={hrefFor({ name: 'dailyCode' })}>el reto de código</a>, una función con cinco pruebas en JavaScript o
      Python (+{DAILY_XP} XP).
    </p>
  );
}
