// El cronómetro de las rondas contra el reloj de Práctica (la de Vim y la de katas).

import { useEffect, useState } from 'react';

/** Cada cuánto se mira el reloj mientras corre: muestra segundos enteros, así que basta para que no se salte ninguno. */
const TICK_MS = 250;

/** Lo ya sumado más, si corre, lo que va desde `since` (`performance.now()`). En segundos enteros; no se anuncia. */
export function RoundClock({ spent, since }: { spent: number; since: number | null }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (since === null) return;
    const id = window.setInterval(() => tick((n) => n + 1), TICK_MS);
    return () => window.clearInterval(id);
  }, [since]);
  const seconds = Math.floor((spent + (since === null ? 0 : Math.max(0, performance.now() - since))) / 1000);
  return (
    <span className="timed-clock" role="timer" aria-label="Tiempo de la ronda">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </span>
  );
}
