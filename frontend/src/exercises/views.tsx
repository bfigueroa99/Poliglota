// Los ejercicios que se responden con "Comprobar": elegir, escribir, ordenar, encontrar el error, arreglarlo y emparejar.
// Cada vista es controlada: el valor vive en el reproductor del nivel, que también decide si está bien.

import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { checkFix, checkInput, normalizeAnswer, shuffledIndices } from '../core/answers';
import type { BugExercise, ChoiceExercise, Exercise, FixExercise, InputExercise, MatchExercise, OrderExercise, SyntaxId } from '../core/types';
import { CodeBlock, Highlighted } from '../ui/Code';
import { Inline } from '../ui/Markdown';
import { lineName } from './lineName';

export type AnswerValue =
  | { kind: 'choice'; index: number | null }
  | { kind: 'input'; text: string }
  | { kind: 'order'; picked: number[] }
  | { kind: 'bug'; line: number | null }
  | { kind: 'fix'; line: number | null; text: string }
  /** `links[i]`: con qué derecha quedó unida la izquierda del par `i` (el índice de su par), o null. */
  | { kind: 'match'; links: (number | null)[] };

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
    case 'fix':
      return { kind: 'fix', line: null, text: '' };
    case 'match':
      return { kind: 'match', links: ex.pairs.map(() => null) };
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
    case 'fix':
      // Con la línea elegida y ya cambiada: tal como venía no es una respuesta.
      return ex.kind === 'fix' && v.line !== null && v.text.trim() !== '' && normalizeAnswer(v.text, true) !== normalizeAnswer(ex.code[v.line], true);
    case 'match':
      return ex.kind === 'match' && v.links.length === ex.pairs.length && v.links.every((r) => r !== null);
  }
}

export function grade(ex: Exercise, v: AnswerValue | null, syntax?: SyntaxId): boolean {
  if (!v) return false;
  if ((ex.kind === 'choice' || ex.kind === 'trap') && v.kind === 'choice') return v.index === ex.answer;
  if (ex.kind === 'input' && v.kind === 'input') return checkInput(ex, v.text, syntax);
  if (ex.kind === 'order' && v.kind === 'order') return v.picked.every((idx, i) => idx === i) && v.picked.length === ex.lines.length;
  if (ex.kind === 'bug' && v.kind === 'bug') return v.line === ex.answer;
  if (ex.kind === 'fix' && v.kind === 'fix') return v.line === ex.answer && checkFix(ex, v.text, syntax);
  if (ex.kind === 'match' && v.kind === 'match') return v.links.length === ex.pairs.length && v.links.every((r, i) => r === i);
  return false;
}

/** La respuesta correcta en palabras, para mostrarla cuando el jugador se equivoca. */
export function correctAnswerText(ex: Exercise): string {
  switch (ex.kind) {
    case 'choice':
    case 'trap':
      return ex.options[ex.answer];
    case 'input':
    case 'fix':
      return ex.answers[0];
    case 'order':
      return ex.lines.join('\n');
    case 'match':
      return ex.pairs.map(([a, b]) => `${a} → ${b}`).join('\n');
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

interface CodeLinesProps {
  ex: BugExercise | FixExercise;
  line: number | null;
  onPick: (line: number) => void;
  /** Enter sobre la línea ya elegida. */
  onEnter?: () => void;
  revealed: boolean;
  syntax: SyntaxId;
}

/** El código de un ejercicio de encontrar el error: cada línea es un botón. */
function CodeLines({ ex, line: picked, onPick, onEnter, revealed, syntax }: CodeLinesProps) {
  return (
    <div className="bug" role="group" aria-labelledby="consigna">
      {ex.code.map((line, i) => {
        const selected = picked === i;
        const state = revealed ? (i === ex.answer ? 'right' : selected ? 'wrong' : '') : selected ? 'selected' : '';
        return (
          <button
            key={i}
            type="button"
            aria-pressed={selected}
            className={`bug-line ${state}`}
            disabled={revealed}
            onClick={() => onPick(i)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && selected) {
                e.preventDefault();
                onEnter?.();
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

export function BugView({ ex, value, onChange, revealed, syntax, onSubmit }: ViewProps<BugExercise, Extract<AnswerValue, { kind: 'bug' }>>) {
  return <CodeLines ex={ex} line={value.line} onPick={(line) => onChange({ kind: 'bug', line })} onEnter={onSubmit} revealed={revealed} syntax={syntax} />;
}

/** Arreglar el error: se elige la línea y se escribe corregida en la caja, que parte con lo que dice. */
export function FixView({ ex, value, onChange, revealed, correct, syntax, onSubmit }: ViewProps<FixExercise, Extract<AnswerValue, { kind: 'fix' }>>) {
  const box = useRef<HTMLInputElement>(null);
  const { line } = value;
  // Al elegir una línea se sigue escribiendo: el foco pasa a la caja, con el cursor al final de lo que dice.
  useLayoutEffect(() => {
    const el = box.current;
    if (line === null || !el || el.disabled) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [line]);
  const pick = (i: number) => {
    if (i === line) box.current?.focus();
    // La sangría no se escribe: la línea la conserva.
    else onChange({ kind: 'fix', line: i, text: ex.code[i].trim() });
  };
  return (
    <div className="fix">
      <CodeLines ex={ex} line={line} onPick={pick} onEnter={() => box.current?.focus()} revealed={revealed} syntax={syntax} />
      {line === null ? (
        <p className="muted small">Elige la línea con el error para escribirla corregida.</p>
      ) : (
        <label className="fix-line">
          <span>Línea {line + 1}, corregida</span>
          <input
            ref={box}
            className={`answer-input ${revealed ? (correct ? 'right' : 'wrong') : ''}`}
            type="text"
            value={value.text}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            disabled={revealed}
            onChange={(e) => onChange({ kind: 'fix', line, text: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                onSubmit?.();
              }
            }}
          />
        </label>
      )}
    </div>
  );
}

/** El orden de las dos columnas de un `match`: cada una barajada por su lado, y nunca las dos en el mismo orden. */
export function matchColumns(n: number, seed: number): { left: number[]; right: number[] } {
  // Cada lista con su propia semilla, mezclada: con `seed` y `seed + 1` tal cual, las semillas chicas y seguidas del
  // reproductor daban barajas correlacionadas, y la pareja quedaba a la misma altura casi la mitad de las veces.
  const left = shuffledIndices(n, mixSeed(seed, 1));
  let right = shuffledIndices(n, mixSeed(seed, 2));
  // En el mismo orden, cada pareja quedaría a la altura de la suya: se adivinaría sin leer. Se baraja otra vez (rotar
  // siempre igual hacía de ese giro el patrón más común).
  for (let salt = 3; salt < 40 && right.every((r, i) => r === left[i]); salt++) right = shuffledIndices(n, mixSeed(seed, salt));
  if (right.every((r, i) => r === left[i])) right = [...right.slice(1), right[0]];
  return { left, right };
}

/** Una semilla nueva a partir de otra y de una sal (el final de splitmix32): dos sales dan dos secuencias sin relación. */
function mixSeed(seed: number, salt: number): number {
  let z = (seed + Math.imul(salt, 0x9e3779b9)) | 0;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  return (z ^ (z >>> 16)) >>> 0;
}

type Side = 'left' | 'right';

/**
 * Emparejar: se toca un texto de una lista y después su pareja en la otra (en cualquier orden). Tocar uno ya unido
 * lo suelta y lo deja elegido, para unirlo con otro. Enter y Espacio hacen siempre lo mismo que tocar: se comprueba con
 * «Comprobar», como al ordenar líneas. Las flechas recorren las listas (arriba y abajo en una, a los lados de una a la otra); Enter o Espacio eligen.
 */
export function MatchView({ ex, value, onChange, revealed, seed }: ViewProps<MatchExercise, Extract<AnswerValue, { kind: 'match' }>>) {
  const { left, right } = useMemo(() => matchColumns(ex.pairs.length, seed), [ex, seed]);
  const [picked, setPicked] = useState<{ side: Side; pair: number } | null>(null);
  // Lo que acaba de pasar, para el lector de pantalla: la unión o lo soltado, y cuántos pares van.
  const [said, setSaid] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const { links } = value;
  const partnerOf = (side: Side, pair: number): number | null => (side === 'left' ? links[pair] : links.indexOf(pair) === -1 ? null : links.indexOf(pair));
  // El número de cada unión: el lugar de su izquierda en la columna, para verla al lado de su pareja.
  const tag = (leftPair: number) => left.indexOf(leftPair) + 1;

  const unlink = (next: (number | null)[], side: Side, pair: number) => {
    if (side === 'left') next[pair] = null;
    else next.forEach((r, i) => r === pair && (next[i] = null));
  };
  const textOf = (side: Side, pair: number) => ex.pairs[pair][side === 'left' ? 0 : 1].replace(/`/g, '');
  const tell = (what: string, next: (number | null)[]) =>
    setSaid(`${what} ${next.filter((r) => r !== null).length} de ${ex.pairs.length} unidos.`);
  const press = (side: Side, pair: number) => {
    if (revealed) return;
    if (picked && picked.side !== side) {
      const next = [...links];
      unlink(next, side, pair);
      unlink(next, picked.side, picked.pair);
      if (side === 'left') next[pair] = picked.pair;
      else next[picked.pair] = pair;
      onChange({ kind: 'match', links: next });
      const [l, r] = side === 'left' ? [pair, picked.pair] : [picked.pair, pair];
      tell(`«${textOf('left', l)}» unido con «${textOf('right', r)}».`, next);
      setPicked(null);
    } else if (picked?.side === side && picked.pair === pair) {
      setPicked(null);
    } else {
      if (partnerOf(side, pair) !== null) {
        const next = [...links];
        unlink(next, side, pair);
        onChange({ kind: 'match', links: next });
        tell(`«${textOf(side, pair)}» suelto.`, next);
      }
      setPicked({ side, pair });
    }
  };

  // Arriba y abajo dentro de la columna; a los lados, a la misma altura en la otra.
  const move = (e: KeyboardEvent<HTMLButtonElement>, side: Side, row: number) => {
    const step: Record<string, [Side, number]> = {
      ArrowUp: [side, row - 1],
      ArrowDown: [side, row + 1],
      ArrowLeft: ['left', row],
      ArrowRight: ['right', row],
    };
    const to = step[e.key];
    if (!to) return;
    e.preventDefault();
    const [toSide, toRow] = to;
    const n = ex.pairs.length;
    root.current?.querySelectorAll<HTMLButtonElement>(`[data-side="${toSide}"] button`)[(toRow + n) % n]?.focus();
  };

  const column = (side: Side, order: number[], label: string) => (
    <div className="match-col" role="group" aria-label={label} data-side={side}>
      {order.map((pair, row) => {
        const partner = partnerOf(side, pair);
        const leftPair = partner === null ? null : side === 'left' ? pair : partner;
        const selected = picked?.side === side && picked.pair === pair;
        // Tras comprobar, cada texto dice si su unión era la correcta, con ícono y con palabras.
        const state = revealed ? (partner === pair ? 'right' : 'wrong') : selected ? 'selected' : partner !== null ? 'linked' : '';
        const text = ex.pairs[pair][side === 'left' ? 0 : 1];
        const other = partner === null ? null : ex.pairs[partner][side === 'left' ? 1 : 0];
        return (
          <button
            key={pair}
            type="button"
            aria-pressed={selected}
            className={`option match-item ${state}`}
            disabled={revealed}
            onClick={() => press(side, pair)}
            onKeyDown={(e) => move(e, side, row)}
          >
            {leftPair !== null && (
              <span className="option-key match-tag" aria-hidden="true">{tag(leftPair)}</span>
            )}
            <span className="option-text"><Inline text={text} /></span>
            {other !== null && <span className="sr-only">, unido con «<Inline text={other} />»</span>}
            <Verdict state={state} />
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="match" ref={root}>
      <p className="muted small match-help">
        Toca un texto de una lista y después su pareja en la otra. Tocar uno ya unido lo suelta.
      </p>
      <p className="sr-only" role="status">{revealed ? '' : said}</p>
      <div className="match-cols">
        {column('left', left, 'Primera lista')}
        {column('right', right, 'Segunda lista')}
      </div>
    </div>
  );
}
