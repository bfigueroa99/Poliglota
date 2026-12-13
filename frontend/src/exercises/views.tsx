// Los ejercicios que se responden con "Comprobar": elegir, escribir, ordenar y encontrar el error.
// Cada vista es controlada: el valor vive en el reproductor del nivel, que también decide si está bien.

import { useMemo } from 'react';
import { checkInput, shuffledIndices } from '../core/answers';
import type { BugExercise, ChoiceExercise, Exercise, InputExercise, OrderExercise, SyntaxId } from '../core/types';
import { CodeBlock, Highlighted } from '../ui/Code';
import { Inline } from '../ui/Markdown';
import { lineName } from './lineName';

export type AnswerValue =
  | { kind: 'choice'; index: number | null }
  | { kind: 'input'; text: string }
  | { kind: 'order'; picked: number[] }
  | { kind: 'bug'; line: number | null };

export function emptyAnswer(ex: Exercise): AnswerValue | null {
  switch (ex.kind) {
    case 'choice':
    case 'trap':
      // La trampa se responde como una pregunta de opciones: qué va en el hueco.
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

export function grade(ex: Exercise, v: AnswerValue | null, syntax?: SyntaxId): boolean {
  if (!v) return false;
  if ((ex.kind === 'choice' || ex.kind === 'trap') && v.kind === 'choice') return v.index === ex.answer;
  if (ex.kind === 'input' && v.kind === 'input') return checkInput(ex, v.text, syntax);
  if (ex.kind === 'order' && v.kind === 'order') return v.picked.every((idx, i) => idx === i) && v.picked.length === ex.lines.length;
  if (ex.kind === 'bug' && v.kind === 'bug') return v.line === ex.answer;
  return false;
}

/** La respuesta correcta en palabras, para mostrarla cuando el jugador se equivoca. */
export function correctAnswerText(ex: Exercise): string {
  switch (ex.kind) {
    case 'choice':
    case 'trap':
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
  /** Tras comprobar, si la respuesta fue correcta. */
  correct?: boolean | null;
  syntax: SyntaxId;
  seed: number;
  onSubmit?: () => void;
}

/** Tras comprobar, cada opción dice si era la correcta o la elegida por error: con ícono y con texto. */
export function Verdict({ state }: { state: string }) {
  if (state === 'right') return <><span className="verdict-icon" aria-hidden="true">✓</span><span className="sr-only"> (correcta)</span></>;
  if (state === 'wrong') return <><span className="verdict-icon" aria-hidden="true">✗</span><span className="sr-only"> (tu respuesta, incorrecta)</span></>;
  return null;
}

export function ChoiceView({ ex, value, onChange, revealed, syntax, seed, onSubmit }: ViewProps<ChoiceExercise, Extract<AnswerValue, { kind: 'choice' }>>) {
  // Las opciones se muestran barajadas (con semilla: no cambian entre renders), para que la correcta no
  // quede siempre en el mismo lugar.
  const order = useMemo(() => shuffledIndices(ex.options.length, seed), [ex, seed]);
  const look = useMemo(() => optionsLook(ex), [ex]);
  return (
    <div className="choice">
      {ex.code && <CodeBlock code={ex.code} syntax={syntax} />}
      <div className="options" role="group" aria-labelledby="consigna">
        {order.map((idx, pos) => {
          const selected = value.index === idx;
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
                // Enter sobre la opción ya elegida, comprueba (la primera vez, la elige).
                if (e.key === 'Enter' && selected) {
                  e.preventDefault();
                  onSubmit?.();
                }
              }}
            >
              <span className="option-key" aria-hidden="true">{pos + 1}</span>
              <OptionText text={ex.options[idx]} look={look} syntax={syntax} />
              <Verdict state={state} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Cómo se ven las opciones, todas igual (si solo una se viera como código, la delataría):
 * - `prose`: frases, en la letra del texto y con su mini-markdown (`código`, [[teclas]]).
 * - `code`: fragmentos de código, en monoespaciada y resaltados.
 * - `output`: lo que imprime el código del ejercicio, en monoespaciada sin resaltar: «Hola, Ana!» no es Rust, y
 *   pintar sus palabras de colores no dice nada.
 */
export type OptionsLook = 'prose' | 'code' | 'output';

export function optionsLook(ex: Pick<ChoiceExercise, 'options' | 'code'>): OptionsLook {
  if (!ex.options.some((o) => looksLikeCode(o) && !looksLikeProse(o))) return 'prose';
  return ex.code ? 'output' : 'code';
}

function looksLikeCode(s: string): boolean {
  return /[(){};=<>[\]]|::|\.\w+\(/.test(s) && s.length < 80;
}

/**
 * Una frase en español: tres palabras seguidas en minúsculas («salta al comienzo», «se guarda el»). Un paréntesis
 * o un punto y coma no la vuelven código («Se guarda el archivo (w de write)»). El SQL (`SELECT nombre FROM`) no
 * cuenta: sus palabras clave van en mayúsculas.
 */
function looksLikeProse(s: string): boolean {
  return /(?:^|[\s(])[a-záéíóúüñ]+\s+[a-záéíóúüñ]+\s+[a-záéíóúüñ]{2,}(?=$|[\s,.;:)])/.test(s);
}

/** El texto de una opción según cómo se ven todas. Una opción entera entre comillas invertidas es código a secas. */
export function OptionText({ text, look, syntax }: { text: string; look: OptionsLook; syntax: SyntaxId }) {
  if (look === 'prose') {
    return <span className="option-text"><Inline text={text} /></span>;
  }
  const whole = /^`([^`]+)`$/.exec(text);
  const code = whole ? whole[1] : text;
  return (
    <span className="option-text is-code">
      {!whole && code.includes('`') ? <Inline text={code} /> : <Highlighted code={code} syntax={look === 'code' ? syntax : 'plain'} />}
    </span>
  );
}

export function InputView({ ex, value, onChange, revealed, correct, syntax, onSubmit }: ViewProps<InputExercise, Extract<AnswerValue, { kind: 'input' }>>) {
  return (
    <div className="input-ex">
      {ex.code && <CodeBlock code={ex.code} syntax={syntax} />}
      <input
        className={`answer-input ${revealed ? (correct ? 'right' : 'wrong') : ''}`}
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
        {value.picked.length === 0 && <li className="order-empty">Elige las líneas en el orden correcto</li>}
        {value.picked.map((idx, pos) => (
          <li key={idx}>
            <button
              type="button"
              className={`code-line ${revealed ? (idx === pos ? 'right' : 'wrong') : ''}`}
              disabled={revealed}
              onClick={() => onChange({ kind: 'order', picked: value.picked.filter((x) => x !== idx) })}
              aria-label={revealed ? `${lineName(ex.lines[idx])}${idx === pos ? ' (correcta)' : ' (tu respuesta, incorrecta)'}` : `Quitar: ${lineName(ex.lines[idx])}`}
            >
              <span className="code-line-text"><Highlighted code={ex.lines[idx]} syntax={syntax} /></span>
              {revealed && <Verdict state={idx === pos ? 'right' : 'wrong'} />}
            </button>
          </li>
        ))}
      </ol>
      {remaining.length > 0 && (
        <div className="order-pool" role="group" aria-label="Líneas por ubicar">
          {remaining.map((idx) => (
            <button
              key={idx}
              type="button"
              className="code-line"
              disabled={revealed}
              onClick={() => onChange({ kind: 'order', picked: [...value.picked, idx] })}
              aria-label={lineName(ex.lines[idx])}
            >
              <span className="code-line-text"><Highlighted code={ex.lines[idx]} syntax={syntax} /></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function BugView({ ex, value, onChange, revealed, syntax, onSubmit }: ViewProps<BugExercise, Extract<AnswerValue, { kind: 'bug' }>>) {
  return (
    <div className="bug" role="group" aria-labelledby="consigna">
      {ex.code.map((line, i) => {
        const selected = value.line === i;
        const state = revealed ? (i === ex.answer ? 'right' : selected ? 'wrong' : '') : selected ? 'selected' : '';
        return (
          <button
            key={i}
            type="button"
            aria-pressed={selected}
            className={`bug-line ${state}`}
            disabled={revealed}
            onClick={() => onChange({ kind: 'bug', line: i })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && selected) {
                e.preventDefault();
                onSubmit?.();
              }
            }}
          >
            <span className="bug-num"><span className="sr-only">Línea </span>{i + 1}</span>
            <code><Highlighted code={line || ' '} syntax={syntax} /></code>
            <Verdict state={state} />
          </button>
        );
      })}
    </div>
  );
}
