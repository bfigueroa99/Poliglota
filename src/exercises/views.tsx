// Los ejercicios que se responden con "Comprobar": elegir, escribir, ordenar y encontrar el error.
// Cada vista es controlada: el valor vive en el reproductor del nivel, que también decide si está bien.

import { useMemo } from 'react';
import { checkInput, shuffledIndices } from '../core/answers';
import type { BugExercise, ChoiceExercise, Exercise, InputExercise, OrderExercise, SyntaxId } from '../core/types';
import { CodeBlock, Highlighted } from '../ui/Code';

export type AnswerValue =
  | { kind: 'choice'; index: number | null }
  | { kind: 'input'; text: string }
  | { kind: 'order'; picked: number[] }
  | { kind: 'bug'; line: number | null };

export function emptyAnswer(ex: Exercise): AnswerValue | null {
  switch (ex.kind) {
    case 'choice':
      return { kind: 'choice', index: null };
    case 'input':
      return { kind: 'input', text: '' };
    case 'order':
      return { kind: 'order', picked: [] };
    case 'bug':
      return { kind: 'bug', line: null };
    default:
      return null;
  }
}

/** Si ya hay algo que comprobar. */
export function isAnswered(ex: Exercise, v: AnswerValue | null): boolean {
  if (!v) return false;
  switch (v.kind) {
    case 'choice':
      return v.index !== null;
    case 'input':
      return v.text.trim() !== '';
    case 'order':
      return ex.kind === 'order' && v.picked.length === ex.lines.length;
    case 'bug':
      return v.line !== null;
  }
}

export function grade(ex: Exercise, v: AnswerValue | null): boolean {
  if (!v) return false;
  if (ex.kind === 'choice' && v.kind === 'choice') return v.index === ex.answer;
  if (ex.kind === 'input' && v.kind === 'input') return checkInput(ex, v.text);
  if (ex.kind === 'order' && v.kind === 'order') return v.picked.every((idx, i) => idx === i) && v.picked.length === ex.lines.length;
  if (ex.kind === 'bug' && v.kind === 'bug') return v.line === ex.answer;
  return false;
}

/** La respuesta correcta en palabras, para mostrarla cuando el jugador se equivoca. */
export function correctAnswerText(ex: Exercise): string {
  switch (ex.kind) {
    case 'choice':
      return ex.options[ex.answer];
    case 'input':
      return ex.answers[0];
    case 'order':
      return ex.lines.join('\n');
    case 'bug':
      return `Línea ${ex.answer + 1}: ${ex.code[ex.answer].trim()}`;
    case 'vim':
      return ex.solution;
    case 'typing':
      return ex.text;
  }
}

interface ViewProps<E extends Exercise, V extends AnswerValue> {
  ex: E;
  value: V;
  onChange: (v: V) => void;
  /** Tras comprobar: se marcan lo correcto y lo incorrecto, y no se puede cambiar. */
  revealed: boolean;
  syntax: SyntaxId;
  seed: number;
  onSubmit?: () => void;
}

export function ChoiceView({ ex, value, onChange, revealed, syntax, seed }: ViewProps<ChoiceExercise, Extract<AnswerValue, { kind: 'choice' }>>) {
  // Las opciones se muestran barajadas (con semilla: no cambian entre renders), para que la correcta no
  // quede siempre en el mismo lugar.
  const order = useMemo(() => shuffledIndices(ex.options.length, seed), [ex, seed]);
  return (
    <div className="choice">
      {ex.code && <CodeBlock code={ex.code} syntax={syntax} />}
      <div className="options" role="radiogroup">
        {order.map((idx, pos) => {
          const selected = value.index === idx;
          const state = revealed ? (idx === ex.answer ? 'right' : selected ? 'wrong' : '') : selected ? 'selected' : '';
          return (
            <button
              key={idx}
              type="button"
              role="radio"
              aria-checked={selected}
              className={`option ${state}`}
              disabled={revealed}
              onClick={() => onChange({ kind: 'choice', index: idx })}
            >
              <span className="option-key">{pos + 1}</span>
              <span className="option-text"><Highlighted code={ex.options[idx]} syntax={looksLikeCode(ex.options[idx]) ? syntax : 'plain'} /></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function looksLikeCode(s: string): boolean {
  return /[(){};=<>[\]]|::|\.\w+\(/.test(s) && s.length < 80;
}

export function InputView({ ex, value, onChange, revealed, syntax, onSubmit }: ViewProps<InputExercise, Extract<AnswerValue, { kind: 'input' }>>) {
  return (
    <div className="input-ex">
      {ex.code && <CodeBlock code={ex.code} syntax={syntax} />}
      <input
        className="answer-input"
        type="text"
        value={value.text}
        placeholder={ex.placeholder ?? 'Escribe tu respuesta'}
        autoFocus
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        disabled={revealed}
        aria-label="Tu respuesta"
        onChange={(e) => onChange({ kind: 'input', text: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            onSubmit?.();
          }
        }}
      />
    </div>
  );
}

export function OrderView({ ex, value, onChange, revealed, syntax, seed }: ViewProps<OrderExercise, Extract<AnswerValue, { kind: 'order' }>>) {
  const pool = useMemo(() => shuffledIndices(ex.lines.length, seed), [ex, seed]);
  const remaining = pool.filter((i) => !value.picked.includes(i));
  return (
    <div className="order">
      <ol className="order-answer" aria-label="Tu orden">
        {value.picked.length === 0 && <li className="order-empty">Toca las líneas en el orden correcto</li>}
        {value.picked.map((idx, pos) => (
          <li key={idx}>
            <button
              type="button"
              className={`code-line ${revealed ? (idx === pos ? 'right' : 'wrong') : ''}`}
              disabled={revealed}
              onClick={() => onChange({ kind: 'order', picked: value.picked.filter((x) => x !== idx) })}
              title="Quitar"
            >
              <Highlighted code={ex.lines[idx]} syntax={syntax} />
            </button>
          </li>
        ))}
      </ol>
      {remaining.length > 0 && (
        <div className="order-pool" aria-label="Líneas por ubicar">
          {remaining.map((idx) => (
            <button
              key={idx}
              type="button"
              className="code-line"
              disabled={revealed}
              onClick={() => onChange({ kind: 'order', picked: [...value.picked, idx] })}
            >
              <Highlighted code={ex.lines[idx]} syntax={syntax} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function BugView({ ex, value, onChange, revealed, syntax }: ViewProps<BugExercise, Extract<AnswerValue, { kind: 'bug' }>>) {
  return (
    <div className="bug" role="radiogroup" aria-label="Líneas del programa">
      {ex.code.map((line, i) => {
        const selected = value.line === i;
        const state = revealed ? (i === ex.answer ? 'right' : selected ? 'wrong' : '') : selected ? 'selected' : '';
        return (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`bug-line ${state}`}
            disabled={revealed}
            onClick={() => onChange({ kind: 'bug', line: i })}
          >
            <span className="bug-num">{i + 1}</span>
            <code><Highlighted code={line || ' '} syntax={syntax} /></code>
          </button>
        );
      })}
    </div>
  );
}
