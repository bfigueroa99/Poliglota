// Una tanda de pruebas de una kata, de principio a fin: «Probar» corre los ejemplos; «Enviar», los ejemplos y las
// ocultas y, si pasan y la kata la tiene, la prueba grande en una corrida aparte con su propio tope. Lo usan el Banco
// (Banco.tsx) y la ronda contra el reloj (screens/KataTurn.tsx), así las dos juzgan igual.

import type { ConsoleLine } from '../codigo/Programa';
import type { Lang } from '../codigo/run';
import { startRun, type RunHandle } from '../codigo/runner-client';
import type { Batch, CaseReport, JudgeOutcome } from './judge';
import type { KataDef } from './types';
import { verdictOf, type Verdict } from './verdict';

/** El tope de la prueba grande, sin contar lo que tarda en cargar Python. Una solución rápida tarda décimas. */
export const BIG_LIMIT_MS = 4000;

/** Cómo terminó una tanda. `batch` es la que decidió: «Enviar» puede terminar en la grande. */
export interface Judged {
  batch: Batch;
  verdict: Verdict;
  cases: CaseReport[];
  /** Pasó todo lo que pide la kata. */
  solved: boolean;
}

export interface JudgingCallbacks {
  /** Python se está cargando: tarda unos segundos la primera vez. */
  loading(): void;
  /** Terminó de cargar: el programa empieza a correr. */
  started?(): void;
  /** Lo que el programa imprimió en una corrida. */
  output(lines: JudgeOutcome['output']): void;
  /** Las chicas pasaron y empieza la grande. */
  note(line: ConsoleLine): void;
  done(judged: Judged): void;
}

export function judgeKata(kata: KataDef, lang: Lang, code: string, batch: 'examples' | 'submit', on: JudgingCallbacks): RunHandle {
  const big = kata.big;
  // Con las pruebas chicas, pasar el tope es casi siempre un bucle que no termina: se explica como error y no cuenta.
  const failed = (message: string) => on.done({ batch, verdict: { kind: 'error', message }, cases: [], solved: false });
  let current: RunHandle | null = null;

  const runBig = (label: string, small: CaseReport[]) => {
    const end = (verdict: Verdict, cases: CaseReport[] = []) => on.done({ batch: 'big', verdict, cases: [...small, ...cases], solved: false });
    current = startRun(
      'banco',
      kata.id,
      lang,
      code,
      {
        loading: on.loading,
        started: on.started,
        failed: (message, timedOut) => end(timedOut ? { kind: 'slow', label } : { kind: 'error', message }),
        done: (outcome) => {
          on.output(outcome.output);
          const v = verdictOf(outcome);
          if (v.kind === 'passed') {
            const cases = [...small, ...outcome.cases];
            on.done({ batch: 'submit', verdict: { kind: 'passed', passed: cases.length, total: cases.length }, cases, solved: true });
          } else end(v.kind === 'wrong' ? { ...v, passed: small.length, total: small.length + 1 } : v, outcome.cases);
        },
      },
      { data: 'big', limitMs: BIG_LIMIT_MS, timeoutMessage: `La prueba grande (${label}) no terminó en ${BIG_LIMIT_MS / 1000} segundos.` },
    );
  };

  current = startRun(
    'banco',
    kata.id,
    lang,
    code,
    {
      loading: on.loading,
      started: on.started,
      failed,
      done: (outcome) => {
        on.output(outcome.output);
        const verdict = verdictOf(outcome);
        const passed = batch === 'submit' && verdict.kind === 'passed';
        if (passed && big) {
          on.note({ kind: 'note', text: `Pasaron las ${verdict.total} pruebas. Corre la prueba grande: ${big.label}…` });
          runBig(big.label, outcome.cases);
        } else on.done({ batch, verdict, cases: outcome.cases, solved: passed });
      },
    },
    { data: batch },
  );
  return { cancel: () => current?.cancel() };
}
