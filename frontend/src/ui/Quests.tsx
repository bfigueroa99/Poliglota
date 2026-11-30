// Las misiones del día y el desafío del mes, como se ven en el inicio.

import { dayOf } from '../core/game';
import {
  BOOST_SESSIONS,
  boostsLeft,
  MONTHLY_TARGET,
  monthName,
  monthOf,
  questProgressText,
  questsFor,
  questText,
  questValue,
  QUEST_XP,
  type QuestMetric,
} from '../core/quests';
import { useGame } from '../state';
import { ProgressBar } from './common';
import { Glyph, type GlyphName } from './Icons';

/** El ícono de cada misión (ui/Icons.tsx): los mismos trazos que los logros, en vez de emojis. */
const ICON: Record<QuestMetric, GlyphName> = {
  xp: 'bolt',
  levels: 'book',
  perfect: 'star',
  combo: 'link',
  right: 'target',
  time: 'clock',
  practice: 'loop',
};

export function QuestsCard() {
  const { progress } = useGame();
  const now = new Date();
  const today = dayOf(now);
  const state = questsFor(progress, today);
  const boosts = boostsLeft(progress);
  const month = monthOf(today);
  const record = progress.monthly?.[month];
  const done = record?.quests ?? 0;
  return (
    <section className="card quests" aria-labelledby="misiones">
      <div className="quests-head">
        <h2 id="misiones">Misiones de hoy</h2>
        {boosts > 0 ? (
          <span className="pill boost">XP doble en tus {boosts === 1 ? 'próxima partida' : `${boosts} próximas partidas`}</span>
        ) : (
          <span className="muted small">Cada una da {QUEST_XP} XP; las tres, XP doble en tus {BOOST_SESSIONS} próximas partidas.</span>
        )}
      </div>
      <ul className="quest-list">
        {state.list.map((q) => {
          const complete = state.done.includes(q.metric);
          return (
            <li key={q.metric} className={complete ? 'quest done' : 'quest'}>
              <span className="quest-icon" aria-hidden="true"><Glyph name={complete ? 'check' : ICON[q.metric]} size={20} /></span>
              <span className="grow">
                <span className="quest-title">
                  {questText(q)}
                  {complete && <span className="sr-only"> (cumplida)</span>}
                </span>
                <ProgressBar value={questValue(state, q)} max={q.target} label={questText(q)} valueText={questProgressText(state, q)} />
              </span>
              <span className="quest-count" aria-hidden="true">{questProgressText(state, q)}</span>
            </li>
          );
        })}
      </ul>
      <div className="monthly">
        <span className="monthly-title">
          <Glyph name="badge" size={18} />
          Desafío de {monthName(month)}: {Math.min(done, MONTHLY_TARGET)}/{MONTHLY_TARGET} misiones
        </span>
        <ProgressBar value={done} max={MONTHLY_TARGET} label={`Desafío de ${monthName(month)}`} valueText={`${done} de ${MONTHLY_TARGET} misiones`} />
        <span className="muted small">
          {record?.badge ? 'Ganaste la insignia de este mes.' : `Con ${MONTHLY_TARGET} misiones cumplidas este mes ganas su insignia.`}
        </span>
      </div>
    </section>
  );
}
