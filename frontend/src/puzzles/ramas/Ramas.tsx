// Un reto de Ramas en pantalla: el grafo objetivo, el tuyo y una terminal que entiende los comandos de Git que mueven
// ramas (repo.ts). Se resuelve solo, cuando los dos grafos son el mismo; las estrellas salen de cuántos comandos hicieron
// falta. Equivocarse no cuesta: un comando que no se pudo no cuenta, y «Deshacer» quita el último.

import { useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Inline, Markdown } from '../../ui/Markdown';
import { plural } from '../../ui/plural';
import { rate } from '../tuberias/rules';
import type { PuzzleProps } from '../types';
import { Grafo } from './Grafo';
import { parOf, play, type RamasDef } from './puzzles';
import { compare, headBranch, headCommit, reachable, run, type Repo } from './repo';
import './ramas.css';

export function Ramas(props: PuzzleProps<RamasDef>) {
  // Otro reto empieza de cero: el grafo, la terminal y el contador.
  return <Reto key={props.puzzle.id} {...props} />;
}

interface Entry {
  line: string;
  text: string;
  ok: boolean;
  /** Un botón, no un comando: ↑ no lo trae. */
  button?: boolean;
}

function Reto({ puzzle, onSolved }: PuzzleProps<RamasDef>) {
  const ids = useId();
  const start = useMemo(() => play(puzzle.setup), [puzzle]);
  // Sin lo que la solución deja sin rama: no es parte de lo que se pide.
  const goal = useMemo(() => {
    const end = play(puzzle.solution, start);
    const live = reachable(end);
    return { ...end, commits: end.commits.filter((c) => live.has(c.id)) };
  }, [puzzle, start]);
  const fixed = useMemo(() => new Set(start.commits.map((c) => c.id)), [start]);
  const par = parOf(puzzle);
  // Cada comando que cambió algo deja su estado: «Deshacer» vuelve al anterior.
  const [states, setStates] = useState<Repo[]>([start]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [line, setLine] = useState('');
  const [solved, setSolved] = useState(false);
  const [announce, setAnnounce] = useState('');
  /** Qué línea anterior se está mirando con ↑ y ↓, desde el final. */
  const back = useRef(0);
  const input = useRef<HTMLInputElement>(null);

  const repo = states[states.length - 1];
  const used = states.length - 1;

  /** Lo que se oye: el resultado de un comando, si el grafo ya es el que se pide y dónde quedó HEAD. */
  const say = (text: string) => setAnnounce((prev) => (prev === text ? `${text} ` : text));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (solved || !line.trim()) return;
    const out = run(repo, line);
    back.current = 0;
    if (!out.ok) {
      // La línea se queda para corregirla: ya es la última que se escribió, y ↑ sigue con la de antes.
      back.current = 1;
      setEntries((es) => [...es, { line, text: out.text, ok: false }]);
      say(out.text);
      return;
    }
    let text = out.text;
    if (out.changed) {
      setStates([...states, out.repo]);
      const match = compare(out.repo, goal, fixed);
      if (match.head) {
        setSolved(true);
        onSolved(rate(used + 1, par));
        text += ' ¡Es el grafo que se pedía!';
      } else if (match.graph) {
        text += ` Las ramas ya calzan; falta que HEAD quede en ${headBranch(goal) ?? headCommit(goal)}.`;
      }
    }
    setEntries((es) => [...es, { line, text, ok: true }]);
    say(text);
    setLine('');
  };

  /** ↑ y ↓ recorren lo que ya se escribió, como en una terminal. */
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    const typed = entries.filter((en) => !en.button);
    const next = back.current + (e.key === 'ArrowUp' ? 1 : -1);
    if (next < 0 || next > typed.length) return;
    e.preventDefault();
    back.current = next;
    setLine(next === 0 ? '' : typed[typed.length - next].line);
  };

  const undo = () => {
    if (used === 0 || solved) return;
    setStates(states.slice(0, -1));
    setEntries((es) => [...es, { line: 'Deshacer', text: 'Volviste a como estaba antes del último comando.', ok: true, button: true }]);
    say('Volviste a como estaba antes del último comando.');
    input.current?.focus();
  };

  const restart = () => {
    if (entries.length === 0 || solved) return;
    setStates([start]);
    setEntries([]);
    setLine('');
    back.current = 0;
    say('El repositorio volvió al comienzo.');
    input.current?.focus();
  };

  return (
    <div className="ramas">
      <Markdown source={puzzle.story} syntax="bash" />
      <div className="ramas-graphs">
        <section aria-labelledby={`${ids}-goal`}>
          <h3 id={`${ids}-goal`}>El objetivo</h3>
          <Grafo repo={goal} label="El grafo objetivo" />
        </section>
        <section aria-labelledby={`${ids}-mine`}>
          <h3 id={`${ids}-mine`}>Tu repositorio</h3>
          <Grafo repo={repo} label="El grafo de tu repositorio" />
        </section>
      </div>

      <section className="ramas-terminal" aria-labelledby={`${ids}-terminal`}>
        <h3 id={`${ids}-terminal`}>Terminal</h3>
        {entries.length > 0 && (
          <ol className="ramas-log" aria-label="Lo que ya escribiste">
            {entries.map((en, i) => (
              <li key={i}>
                <code>{en.button ? en.line : `$ ${en.line}`}</code>
                <span className={en.ok ? undefined : 'is-error'}>
                  <Inline text={en.ok ? en.text : `✗ ${en.text}`} />
                </span>
              </li>
            ))}
          </ol>
        )}
        <form className="ramas-form" onSubmit={submit}>
          <label htmlFor={`${ids}-line`}>Tu comando</label>
          <div className="ramas-input-row">
            <input
              ref={input}
              id={`${ids}-line`}
              className="ramas-input"
              value={line}
              readOnly={solved}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              aria-describedby={`${ids}-help`}
              onChange={(e) => setLine(e.target.value)}
              onKeyDown={onKey}
            />
            <button className="btn primary" type="submit" aria-disabled={solved}>
              Ejecutar
            </button>
          </div>
          <p className="muted small" id={`${ids}-help`}>
            Hay <code className="inline-code">commit</code>, <code className="inline-code">branch</code>, <code className="inline-code">switch</code>,{' '}
            <code className="inline-code">checkout</code>, <code className="inline-code">merge</code> y <code className="inline-code">rebase</code>, siempre con{' '}
            <code className="inline-code">git</code> delante. ↑ trae lo anterior.
          </p>
        </form>
        <div className="ramas-actions">
          <button className="btn ghost small-btn" type="button" aria-disabled={used === 0 || solved} onClick={undo}>
            Deshacer
          </button>
          <button className="btn ghost small-btn" type="button" aria-disabled={entries.length === 0 || solved} onClick={restart}>
            Volver al comienzo
          </button>
          <span className="muted small">
            {used === 0 ? `Se puede con ${plural(par, 'comando')}.` : `Llevas ${plural(used, 'comando')}; se puede con ${par}.`}
          </span>
        </div>
      </section>

      {solved ? (
        <section className="card ramas-lesson" aria-labelledby={`${ids}-lesson`}>
          <h3 id={`${ids}-lesson`}>Lo que hizo Git</h3>
          <Markdown source={puzzle.lesson} syntax="bash" />
          <p>{par === 1 ? 'El comando más corto:' : `Una forma con ${par} comandos:`}</p>
          <ol className="ramas-solution">
            {puzzle.solution.map((s, i) => (
              <li key={i}>
                <code className="inline-code">{s}</code>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <details className="ramas-hint">
          <summary>Una pista</summary>
          <p>
            <Inline text={puzzle.hint} />
          </p>
        </details>
      )}

      <p className="sr-only" role="status">
        {announce}
      </p>
    </div>
  );
}
