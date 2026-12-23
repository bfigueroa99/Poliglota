// El historial en el perfil: la XP de la semana en barras y el calendario de la racha, mes a mes.

import { useState } from 'react';
import { dayOf, type Progress } from '../core/game';
import { HISTORY_DAYS, lastWeek, monthCalendar, type CalendarState } from '../core/history';
import { monthName, monthOf } from '../core/quests';
import { addDays } from '../core/review';

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const LONG = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

const weekdayOf = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
};

/** La XP de los últimos 7 días, en barras. */
export function WeekChart({ progress }: { progress: Progress }) {
  const today = dayOf(new Date());
  const week = lastWeek(progress.history, today);
  const max = Math.max(progress.dailyGoal, ...week.map((d) => d.xp));
  const total = week.reduce((s, d) => s + d.xp, 0);
  return (
    <section className="card week" aria-labelledby="xp-semana">
      <div className="week-head">
        <h2 id="xp-semana">Tu semana</h2>
        <span className="muted small">{total} XP en 7 días · meta: {progress.dailyGoal} XP al día</span>
      </div>
      <ol className="week-chart">
        {week.map((d) => {
          const met = d.xp >= progress.dailyGoal;
          return (
            <li key={d.day} className={`week-day ${met ? 'met' : ''} ${d.day === today ? 'today' : ''}`}>
              <span className="week-xp" aria-hidden="true">{d.xp > 0 ? d.xp : ''}</span>
              <span className="week-bar" aria-hidden="true">
                <span style={{ height: `${Math.round((d.xp / max) * 100)}%` }} />
              </span>
              <span className="week-label" aria-hidden="true">{d.day === today ? 'Hoy' : weekdayOf(d.day).slice(0, 2)}</span>
              <span className="sr-only">
                {d.day === today ? 'Hoy' : `${weekdayOf(d.day)} ${Number(d.day.slice(8))}`}: {d.xp} XP{met ? ', meta cumplida' : ''}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const STATE_TEXT: Record<CalendarState, string> = {
  played: 'jugaste',
  frozen: 'te cubrió un protector',
  repaired: 'la recuperaste jugando',
  offstreak: 'jugaste, sin sumar a la racha',
  missed: 'sin jugar',
  future: '',
  none: '',
};

/** El calendario de la racha: los días jugados, los que cubrió un protector o se recuperaron jugando y los perdidos, mes a mes. */
/** `openYear`: fuera de diciembre y enero, el botón que abre «Tu año en Políglota» (screens/profile/YearCard.tsx). */
export function StreakCalendar({ progress, openYear }: { progress: Progress; openYear?: { label: string; onOpen: () => void } }) {
  const today = dayOf(new Date());
  const [month, setMonth] = useState(monthOf(today));
  const weeks = monthCalendar(progress.history, progress.frozenDays, month, today, progress.repairedDays, progress.offStreakDays);
  const prevMonth = monthOf(addDays(`${month}-01`, -1));
  const nextMonth = monthOf(addDays(`${month}-01`, 32));
  // Hasta donde llega el historial (HISTORY_DAYS).
  const oldest = monthOf(addDays(today, -(HISTORY_DAYS - 1)));
  const played = weeks.flat().filter((c) => c?.state === 'played').length;
  return (
    <section className="card calendar-card" aria-labelledby="calendario">
      <div className="week-head">
        <h2 id="calendario">Calendario de la racha</h2>
        <span className="calendar-nav">
          <button type="button" className="btn ghost small-btn" disabled={prevMonth < oldest} onClick={() => setMonth(prevMonth)} aria-label="Mes anterior">
            ‹
          </button>
          <button type="button" className="btn ghost small-btn" disabled={month >= monthOf(today)} onClick={() => setMonth(nextMonth)} aria-label="Mes siguiente">
            ›
          </button>
        </span>
      </div>
      <table className="calendar">
        <caption>
          {monthName(month)} · {played === 1 ? '1 día jugado' : `${played} días jugados`}
        </caption>
        <thead>
          <tr>
            {SHORT.map((d, i) => (
              <th key={i} scope="col"><abbr title={LONG[i]}>{d}</abbr></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((w, i) => (
            <tr key={i}>
              {w.map((c, j) =>
                c ? (
                  <td key={j} className={`cal-${c.state} ${c.day === today ? 'cal-today' : ''}`}>
                    <span aria-hidden="true">{c.date}</span>
                    {STATE_TEXT[c.state] && <span className="sr-only">{c.date}: {STATE_TEXT[c.state]}{c.xp > 0 ? `, ${c.xp} XP` : ''}</span>}
                    {!STATE_TEXT[c.state] && <span className="sr-only">{c.date}</span>}
                  </td>
                ) : (
                  <td key={j} />
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="calendar-legend muted small">
        <span><span className="dot cal-played" aria-hidden="true" /> Jugaste</span>
        <span><span className="dot cal-frozen" aria-hidden="true" /> Te cubrió un protector</span>
        {/* Solo quien alguna vez recuperó la racha: a los demás les sobraría. */}
        {(progress.repairedDays?.length ?? 0) > 0 && <span><span className="dot cal-repaired" aria-hidden="true" /> La recuperaste jugando</span>}
        {/* Solo si hay alguno en el mes: un día que dio XP sin sumar a la racha (repetir un nivel ya jugado). */}
        {weeks.flat().some((c) => c?.state === 'offstreak') && <span><span className="dot cal-offstreak" aria-hidden="true" /> Jugaste sin sumar a la racha</span>}
        <span><span className="dot cal-missed" aria-hidden="true" /> Sin jugar</span>
      </p>
      {openYear && (
        <button type="button" className="btn ghost small-btn year-open" onClick={openYear.onOpen}>
          {openYear.label}
        </button>
      )}
    </section>
  );
}
