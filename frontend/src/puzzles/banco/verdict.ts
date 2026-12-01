// El veredicto de una tanda de pruebas, como lo dicen los sitios de práctica: pasó, respuesta equivocada (con el
// caso que falló), error del programa, o la función no está. Y si ese envío cuenta como fallido para las estrellas:
// solo cuenta cuando el código corrió y una prueba no pasó (o la grande no llegó a tiempo); un error de sintaxis o un
// nombre mal escrito no.

import type { Batch, CaseReport, JudgeOutcome } from './judge';

export type Verdict =
  | { kind: 'passed'; passed: number; total: number }
  | { kind: 'wrong'; passed: number; total: number; first: CaseReport }
  | { kind: 'error'; message: string }
  | { kind: 'missing' }
  | { kind: 'slow'; label: string };

export function verdictOf(outcome: JudgeOutcome): Verdict {
  if (outcome.missing) return { kind: 'missing' };
  if (outcome.error) return { kind: 'error', message: outcome.error };
  const total = outcome.cases.length;
  const passed = outcome.cases.filter((c) => c.ok).length;
  const first = outcome.cases.find((c) => !c.ok);
  return first ? { kind: 'wrong', passed, total, first } : { kind: 'passed', passed, total };
}

/** Si un envío con este veredicto cuenta como fallido. «Probar» (los ejemplos) nunca cuenta. */
export function countsAsFailed(batch: Batch, verdict: Verdict): boolean {
  if (batch === 'examples') return false;
  return verdict.kind === 'wrong' || verdict.kind === 'slow';
}

/** La frase del veredicto, para la consola y para quien usa un lector de pantalla. */
export function verdictText(verdict: Verdict, batch: Batch, fnName: string): string {
  switch (verdict.kind) {
    case 'missing':
      return `No encontré la función ${fnName}: tu código tiene que definirla con ese nombre exacto.`;
    case 'error':
      // Los mensajes ya dicen qué pasó y dónde: «Error de sintaxis: …», «Línea 3: TypeError: …», el tope de tiempo.
      return verdict.message;
    case 'slow':
      return `Correcta con las pruebas chicas, pero lenta: ${verdict.label} no terminó a tiempo. Busca una forma que no recorra los datos una vez por cada dato.`;
    case 'wrong': {
      const what = verdict.first.group === 'big' ? 'La prueba grande no pasó' : `Pasaron ${verdict.passed} de ${verdict.total} pruebas`;
      return `${what}. Mira el caso que falló.`;
    }
    case 'passed':
      return batch === 'examples'
        ? `Pasaron los ${verdict.total} ejemplos. Cuando quieras, envíala: corre también las pruebas ocultas.`
        : batch === 'big'
          ? 'La prueba grande pasó a tiempo.'
          : `Pasaron las ${verdict.total} pruebas.`;
  }
}
