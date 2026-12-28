// Corre un paso de un taller desde la página, en el worker que le toca: SQL en el de SQLite, los demás en el de los
// programas. La pantalla no sabe cuál es.

import { CODE_TIMEOUT_MESSAGE, startRun, type RunCallbacks, type RunHandle } from '../puzzles/codigo/runner-client';
import { runSqlWorkshop } from '../puzzles/misterio/client';
import type { StepRun, WorkshopDef, WorkshopStep } from './types';

export function startStep(w: WorkshopDef, step: WorkshopStep, code: string, on: RunCallbacks<StepRun>): RunHandle {
  const inspect = step.inspect ?? {};
  if (w.lang !== 'sql') return startRun('taller', w.id, w.lang, code, on, { data: JSON.stringify(inspect), timeoutMessage: CODE_TIMEOUT_MESSAGE });
  let cancelled = false;
  const { run, cancel } = runSqlWorkshop(code, inspect);
  void run.then((r) => {
    if (cancelled) return;
    if ('ok' in r) on.failed(r.error, r.timedOut);
    else on.done(r);
  });
  return {
    cancel() {
      if (cancelled) return;
      cancelled = true;
      cancel();
    },
  };
}
