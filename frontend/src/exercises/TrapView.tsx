// La trampa: Peuco frente a un peligro, el código con que va a salir (con un hueco) y lo que puede ir en el hueco.
// Elegir una opción la pone en el código; al comprobar, Peuco corre esa versión: la escena se anima con lo que pasó y
// la consola dice qué hizo el código. Se responde como una pregunta de opciones (el valor es un `choice`).

import { useMemo } from 'react';
import { shuffledIndices } from '../core/answers';
import type { SyntaxId, TrapExercise } from '../core/types';
import { SlotCodeBlock } from '../ui/Code';
import { TRAP_OUTCOME, TRAP_SCENE_NAME, TrapStage, type TrapOutcome } from './TrapScene';
import { OptionText, Verdict, type AnswerValue } from './views';

/** Lo que pasó al correr una opción, en palabras: la salida de la consola y cómo terminó Peuco. */
export function trapReport(ex: TrapExercise, index: number): { ok: boolean; output: string; outcome: string } {
  const ok = index === ex.answer;
  return { ok, output: ex.outputs[index], outcome: TRAP_OUTCOME[ex.scene][ok ? 'safe' : 'fail'] };
}

export function TrapView({ ex, value, onChange, revealed, syntax, seed, onSubmit }: {
  ex: TrapExercise;
  value: Extract<AnswerValue, { kind: 'choice' }>;
  onChange: (v: AnswerValue) => void;
  revealed: boolean;
  syntax: SyntaxId;
  seed: number;
  onSubmit?: () => void;
}) {
  const order = useMemo(() => shuffledIndices(ex.options.length, seed), [ex, seed]);
  const chosen = value.index;
  const report = revealed && chosen !== null ? trapReport(ex, chosen) : null;
  const outcome: TrapOutcome = report ? (report.ok ? 'safe' : 'fail') : 'idle';
  return (
    <div className="trap">
      <div className="trap-stage">
        <TrapStage scene={ex.scene} outcome={outcome} />
        <div className={`trap-console is-${outcome}`}>
          <span className="sr-only">Consola de la escena: {TRAP_SCENE_NAME[ex.scene]}. </span>
          {report ? (
            <>
              <p className="trap-output">
                <span className="trap-mark" aria-hidden="true">{report.ok ? '✓' : '✗'}</span>
                <span className="sr-only">{report.ok ? 'Funcionó: ' : 'Falló: '}</span>
                {report.output}
              </p>
              <p className="trap-outcome">{report.outcome}</p>
            </>
          ) : (
            <p className="trap-wait">
              <span aria-hidden="true">&gt; </span>
              {chosen === null ? 'Peuco espera tu código.' : 'Listo para correr: comprueba.'}
            </p>
          )}
        </div>
      </div>
      <SlotCodeBlock
        code={ex.code}
        syntax={syntax}
        fill={chosen === null ? null : ex.options[chosen]}
        fillClass={report ? (report.ok ? 'right' : 'wrong') : undefined}
      />
      <div className="options" role="group" aria-labelledby="consigna">
        {order.map((idx, pos) => {
          const selected = chosen === idx;
          const state = revealed ? (idx === ex.answer ? 'right' : selected ? 'wrong' : '') : selected ? 'selected' : '';
          return (
            <button
              key={idx}
              type="button"
              aria-pressed={selected}
              className={`option ${state}`}
              disabled={revealed}
              onClick={() => onChange({ kind: 'choice', index: idx })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && selected) {
                  e.preventDefault();
                  onSubmit?.();
                }
              }}
            >
              <span className="option-key" aria-hidden="true">{pos + 1}</span>
              <OptionText text={ex.options[idx]} look="code" syntax={syntax} />
              <Verdict state={state} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
