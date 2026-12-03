// La meta de racha en el inicio (core/streakGoal.ts): sin meta, se elige con un toque, como la que Duolingo pide al
// empezar; con una, cuánto lleva; cumplida, se celebra y se ofrecen las siguientes. En el perfil se cambia o se quita.

import { useEffect, useRef, useState } from 'react';
import { currentStreak, setStreakGoal } from '../core/game';
import { goalChoices, goalStatus } from '../core/streakGoal';
import { useGame } from '../state';
import { ProgressBar } from './common';
import { Glyph } from './Icons';
import { plural } from './plural';

/** Cuántas metas se ofrecen con un toque: las más cercanas. Las demás están en el perfil. */
const QUICK_CHOICES = 3;

export function StreakGoalStat() {
  const { progress, setProgress } = useGame();
  const streak = currentStreak(progress, new Date());
  const status = goalStatus(progress.streakGoal, streak);
  // Al elegir, el botón desaparece: el foco pasa a lo que quedó en su lugar.
  const [chose, setChose] = useState(false);
  const titleRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (chose) titleRef.current?.focus();
  }, [chose, progress.streakGoal]);

  if (status && !status.reached) {
    return (
      <div className="stat wide streak-goal">
        <Glyph name="flag" size={22} />
        <span className="grow">
          <strong ref={titleRef} tabIndex={-1}>
            Meta de racha: {status.current} de {plural(status.days, 'día')}
          </strong>
          <ProgressBar value={status.current} max={status.days} label="Meta de racha" valueText={`${status.current} de ${status.days} días`} />
        </span>
      </div>
    );
  }
  const choices = goalChoices(streak).slice(0, QUICK_CHOICES);
  if (choices.length === 0) return null;
  const choose = (days: number) => {
    setProgress((p) => setStreakGoal(p, days, new Date()));
    setChose(true);
  };
  return (
    <div className="stat wide streak-goal">
      <Glyph name="flag" size={22} />
      <span className="grow">
        <strong id="meta-de-racha">{status ? `¡Cumpliste tu meta de ${plural(status.days, 'día')}! Ponte otra:` : 'Ponte una meta de racha:'}</strong>
        <span className="goal-choices" role="group" aria-labelledby="meta-de-racha">
          {choices.map((d) => (
            <button key={d} type="button" className="btn ghost small-btn" onClick={() => choose(d)}>
              {plural(d, 'día')}
            </button>
          ))}
        </span>
      </span>
    </div>
  );
}
