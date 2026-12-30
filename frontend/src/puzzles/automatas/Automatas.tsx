// Un puzzle de Autómatas en pantalla: el lenguaje pedido, las tarjetas de los estados donde se arma el autómata (cuál es
// el inicial, cuáles aceptan y a dónde lleva cada símbolo), su diagrama como ayuda visual, «Probar» con los ejemplos o con
// una cadena propia, y «Enviar», que lo compara con el de referencia y, si no es equivalente, da la cadena más corta en
// que difieren. Todo se hace con las tarjetas de los estados, también solo con el teclado (Tab, flechas y espacio); el
// diagrama repite lo mismo y queda fuera del lector.

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Inline, Markdown } from '../../ui/Markdown';
import { plural } from '../../ui/plural';
import type { PuzzleProps } from '../types';
import { accepts, automatasResult, difference, emptyDfa, minimalStates, run, showWord, stateName, usefulStates, type Dfa } from './dfa';
import { Diagram } from './Diagram';
import type { AutomataDef } from './puzzles';
import './automatas.css';

/** Más estados no hacen falta en ninguno, y el diagrama se mantiene legible a 320 px. */
export const MAX_STATES = 8;

export function Automatas(props: PuzzleProps<AutomataDef>) {
  // Otro puzzle empieza de cero: el autómata, las pruebas y los envíos.
  return <Board key={props.puzzle.id} {...props} />;
}

type Tried = { word: string; result: ReturnType<typeof run> } | { error: string };

function Board({ puzzle, onSolved }: PuzzleProps<AutomataDef>) {
  const ids = useId();
  const [dfa, setDfa] = useState<Dfa>(() => emptyDfa(puzzle.alphabet));
  const [examples, setExamples] = useState<boolean[] | null>(null);
  const [word, setWord] = useState('');
  const [tried, setTried] = useState<Tried | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [failed, setFailed] = useState(0);
  const [solved, setSolved] = useState(false);
  const [announce, setAnnounce] = useState('');
  // Cuántas veces se probaron los ejemplos: el aviso lo nombra, así un resultado igual al anterior se vuelve a anunciar.
  const [runs, setRuns] = useState(0);
  // «Enviar» desaparece al resolverlo: el foco pasa al título de lo resuelto, en vez de quedar perdido en el <body>.
  const doneTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (solved) doneTitle.current?.focus();
  }, [solved]);
  const par = useMemo(() => minimalStates(puzzle.solution), [puzzle.solution]);
  const n = dfa.accepting.length;
  const symbols = puzzle.alphabet.map((c) => `«${c}»`).join(' y ');

  // Cualquier cambio en la tabla deja viejas las pruebas y el último aviso de «Enviar».
  const edit = (next: Dfa) => {
    setDfa(next);
    setExamples(null);
    setTried(null);
    setProblem(null);
  };

  const setStart = (s: number) => edit({ ...dfa, start: s });
  const setAccepting = (s: number, on: boolean) => edit({ ...dfa, accepting: dfa.accepting.map((a, i) => (i === s ? on : a)) });
  const setTarget = (s: number, i: number, t: number | null) =>
    edit({ ...dfa, delta: dfa.delta.map((row, r) => (r === s ? row.map((x, c) => (c === i ? t : x)) : row)) });

  const addState = () => {
    if (n >= MAX_STATES) return;
    edit({ ...dfa, accepting: [...dfa.accepting, false], delta: [...dfa.delta, puzzle.alphabet.map(() => null)] });
    setAnnounce(`Se agregó ${stateName(n)}.`);
  };

  // Se quita siempre el último: así los nombres de los demás no cambian. Lo que llevaba a él queda sin transición.
  const removeState = () => {
    if (n <= 1) return;
    const last = n - 1;
    edit({
      ...dfa,
      start: dfa.start === last ? 0 : dfa.start,
      accepting: dfa.accepting.slice(0, last),
      delta: dfa.delta.slice(0, last).map((row) => row.map((t) => (t === last ? null : t))),
    });
    setAnnounce(`Se quitó ${stateName(last)}; lo que llevaba a ${stateName(last)} quedó sin transición.`);
  };

  const tryExamples = () => {
    const mine = puzzle.examples.map((w) => accepts(dfa, w));
    setExamples(mine);
    const ok = mine.filter((m, i) => m === accepts(puzzle.solution, puzzle.examples[i])).length;
    setRuns((r) => r + 1);
    setAnnounce(`Prueba ${runs + 1}: ${ok} de ${puzzle.examples.length} ejemplos dan lo que deben.`);
  };

  const tryWord = (e: FormEvent) => {
    e.preventDefault();
    const w = word.trim();
    const bad = [...w].find((c) => !puzzle.alphabet.includes(c));
    if (bad !== undefined) {
      setTried({ error: `«${bad}» no es un símbolo de este autómata: usa solo ${symbols}. Deja el campo vacío para probar la cadena vacía.` });
      return;
    }
    const result = run(dfa, w);
    setTried({ word: w, result });
    setAnnounce(`Con ${showWord(w)}, tu autómata ${result.accepted ? 'acepta' : 'rechaza'}.`);
  };

  const submit = () => {
    if (solved) return;
    const diff = difference(dfa, puzzle.solution);
    if (diff) {
      setFailed((f) => f + 1);
      const mine = diff.acceptedBy === 'first';
      setProblem(
        `Todavía no: tu autómata ${mine ? 'acepta' : 'rechaza'} ${showWord(diff.word)} y debería ${mine ? 'rechazarla' : 'aceptarla'}. Es la cadena más corta en que difiere del pedido.`,
      );
      return;
    }
    setProblem(null);
    setSolved(true);
    const result = automatasResult(usefulStates(dfa), par, failed);
    setAnnounce(`¡Resuelto! ${result.detail}.`);
    onSolved(result);
  };

  return (
    <div className="afd">
      <section className="afd-statement" aria-labelledby={`${ids}-lang`}>
        <h3 id={`${ids}-lang`}>El lenguaje</h3>
        <Markdown source={puzzle.statement} syntax="plain" />
        <p className="muted small">
          Alfabeto: {symbols}. El par es de {plural(par, 'estado')}: el mínimo, sin contar un estado trampa.
        </p>
      </section>

      <section className="afd-build" aria-labelledby={`${ids}-build`}>
        <h3 id={`${ids}-build`}>Tu autómata</h3>
        <Diagram dfa={dfa} />
        {/* Una tarjeta por estado, y no una tabla: a 320 px una fila con el inicial, la aceptación y los dos destinos no
            cabe con controles de 44 px. Cada tarjeta es un grupo con el nombre del estado. */}
        <div className="afd-states">
          {dfa.accepting.map((acc, s) => (
            <fieldset className="afd-state" key={s}>
              <legend>{stateName(s)}</legend>
              <div className="afd-flags">
                <label className="afd-check">
                  <input type="radio" name={`${ids}-start`} checked={dfa.start === s} aria-label={`${stateName(s)} es el inicial`} onChange={() => setStart(s)} />
                  Inicial
                </label>
                <label className="afd-check">
                  <input type="checkbox" checked={acc} aria-label={`${stateName(s)} acepta`} onChange={(e) => setAccepting(s, e.target.checked)} />
                  Acepta
                </label>
              </div>
              <div className="afd-moves">
                {puzzle.alphabet.map((c, i) => (
                  <label className="afd-move" key={c}>
                    <span>
                      Con <code className="inline-code">{c}</code>
                    </span>
                    <select
                      aria-label={`Desde ${stateName(s)} con ${c}`}
                      value={dfa.delta[s][i] ?? ''}
                      onChange={(e) => setTarget(s, i, e.target.value === '' ? null : Number(e.target.value))}
                    >
                      <option value="">— rechaza</option>
                      {dfa.accepting.map((_, t) => (
                        <option key={t} value={t}>
                          {stateName(t)}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        <div className="afd-actions">
          <button className="btn" type="button" onClick={addState} disabled={n >= MAX_STATES}>
            Agregar un estado
          </button>
          <button className="btn" type="button" onClick={removeState} disabled={n <= 1}>
            Quitar {stateName(n - 1)}
          </button>
          <span className="muted small">
            {plural(n, 'estado')} (máximo {MAX_STATES}). «— rechaza» es no tener transición: la cadena se rechaza ahí.
          </span>
        </div>
      </section>

      <section className="afd-try" aria-labelledby={`${ids}-try`}>
        <h3 id={`${ids}-try`}>Probar</h3>
        <p className="muted small">Probar no cuesta nada: solo cuentan los envíos.</p>
        <button className="btn" type="button" onClick={tryExamples}>
          Probar los ejemplos
        </button>
        {examples && (
          <table className="afd-table afd-examples">
            <caption className="sr-only">Los ejemplos</caption>
            <thead>
              <tr>
                <th scope="col">Cadena</th>
                <th scope="col">Tu autómata</th>
                <th scope="col">Debería</th>
                <th scope="col">¿Bien?</th>
              </tr>
            </thead>
            <tbody>
              {puzzle.examples.map((w, i) => {
                const want = accepts(puzzle.solution, w);
                const ok = examples[i] === want;
                return (
                  <tr key={w || 'ε'} className={ok ? 'afd-ok' : 'afd-bad'}>
                    <td>{w === '' ? 'ε (vacía)' : <code className="inline-code">{w}</code>}</td>
                    <td>{examples[i] ? 'acepta' : 'rechaza'}</td>
                    <td>{want ? 'aceptar' : 'rechazar'}</td>
                    <td>{ok ? '✓ sí' : '✗ no'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <form className="afd-word" onSubmit={tryWord} noValidate>
          <label htmlFor={`${ids}-word`}>Una cadena tuya</label>
          <div className="afd-word-row">
            <input
              id={`${ids}-word`}
              value={word}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-describedby={tried && 'error' in tried ? `${ids}-word-error` : undefined}
              aria-invalid={tried && 'error' in tried ? true : undefined}
              onChange={(e) => {
                setWord(e.target.value);
                setTried(null);
              }}
            />
            <button className="btn" type="submit">
              Correr
            </button>
          </div>
          {tried && 'error' in tried && (
            <p className="afd-problem" id={`${ids}-word-error`} role="alert">
              {tried.error}
            </p>
          )}
          {tried && 'result' in tried && <Trace word={tried.word} result={tried.result} />}
        </form>
      </section>

      {solved ? (
        <section className="card afd-done" aria-labelledby={`${ids}-done`}>
          <h3 id={`${ids}-done`} ref={doneTitle} tabIndex={-1}>
            Resuelto: acepta justo lo pedido
          </h3>
          <p>
            Tu autómata usa {plural(usefulStates(dfa), 'estado')}; el mínimo es {par}.
          </p>
          <Markdown source={puzzle.explain} syntax="plain" />
        </section>
      ) : (
        <div className="card afd-submit">
          <button className="btn primary" type="button" onClick={submit}>
            Enviar
          </button>
          {problem && (
            // Con la clave del envío: un aviso igual al anterior se monta de nuevo y el lector lo vuelve a leer.
            <p className="afd-problem" role="alert" key={failed}>
              {problem}
            </p>
          )}
          <p className="muted small">
            Enviar lo compara con todas las cadenas posibles, no solo con los ejemplos. Cada envío que no calza quita una
            estrella; pasar del par, otra.
            {failed > 0 && ` Llevas ${plural(failed, 'envío fallido', 'envíos fallidos')}.`}
          </p>
        </div>
      )}

      <p className="sr-only" role="status">
        {announce}
      </p>
    </div>
  );
}

/** El recorrido de una cadena: los estados por los que pasa, y dónde se detiene si falta una transición. */
function Trace({ word, result }: { word: string; result: ReturnType<typeof run> }) {
  const steps = result.path.map((s, i) => (i === 0 ? stateName(s) : `—${word[i - 1]}→ ${stateName(s)}`)).join(' ');
  const last = result.path[result.path.length - 1];
  const why = result.stuck
    ? `se detiene en ${stateName(last)}: no hay transición con «${word[result.path.length - 1]}», así que rechaza.`
    : result.accepted
      ? `termina en ${stateName(last)}, que acepta.`
      : `termina en ${stateName(last)}, que no acepta: rechaza.`;
  return (
    <p className={`afd-trace ${result.accepted ? 'afd-ok' : 'afd-bad'}`}>
      <Inline text={`${showWord(word)}: \`${steps}\` ${why}`} />
    </p>
  );
}
