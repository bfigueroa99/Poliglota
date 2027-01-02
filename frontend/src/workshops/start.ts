// Corre un paso de un taller desde la página, en el worker que le toca: SQL en el de SQLite, los demás en el de los
// programas. HTML no corre: se lee aquí mismo con el `DOMParser` de la página, que no ejecuta scripts (html.ts). La
// pantalla no sabe cuál es.

import { CODE_TIMEOUT_MESSAGE, startRun, type RunCallbacks, type RunHandle } from '../puzzles/codigo/runner-client';
import { runSqlWorkshop } from '../puzzles/misterio/client';
import { runHtmlStep } from './html';
import type { StepRun, WorkshopDef, WorkshopStep } from './types';

export function startStep(w: WorkshopDef, step: WorkshopStep, code: string, on: RunCallbacks<StepRun>): RunHandle {
  const inspect = step.inspect ?? {};
  if (w.lang === 'html') {
    // En la vuelta siguiente, como los demás: la pantalla recibe el resultado después de que le devolvieron el control.
    const timer = setTimeout(() => on.done(runHtmlStep(code, new DOMParser())), 0);
    return { cancel: () => clearTimeout(timer) };
  }
  // React, en el worker de los programas: ahí se baja el lector, que pesa, y un bucle sin fin se corta sin colgar la página.
  if (w.lang === 'react') return startRun('react', w.id, 'javascript', code, on, { data: JSON.stringify(inspect), timeoutMessage: CODE_TIMEOUT_MESSAGE });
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
