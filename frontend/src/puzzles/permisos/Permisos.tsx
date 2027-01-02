// Un puzzle de Permisos en pantalla: quién es quién, los archivos como en `ls -l`, lo que cada uno tiene que poder o no
// poder hacer, y una terminal con `chmod`, `chown` y `chgrp` (perms.ts). Se resuelve solo, cuando se cumplen todas las
// reglas; las estrellas salen de cuántos comandos hicieron falta. Un comando que falla o no cambia nada no cuenta, y
// «Deshacer» quita el último.

import { useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Inline, joinDashes, Markdown } from '../../ui/Markdown';
import { plural } from '../../ui/plural';
import { rate } from '../tuberias/rules';
import type { PuzzleProps } from '../types';
import { evaluate, modeString, modeWords, ruleText, run, type World } from './perms';
import type { PermisosDef } from './puzzles';
import './permisos.css';

export function Permisos(props: PuzzleProps<PermisosDef>) {
  // Otro puzzle empieza de cero: los archivos, la terminal y el contador.
  return <Puzzle key={props.puzzle.id} {...props} />;
}

interface Entry {
  line: string;
  text: string;
  ok: boolean;
  /** Un botón, no un comando: ↑ no lo trae. */
  button?: boolean;
}

function Puzzle({ puzzle, onSolved }: PuzzleProps<PermisosDef>) {
  const ids = useId();
  const par = puzzle.solution.length;
  // Cada comando que cambió algo deja su estado: «Deshacer» vuelve al anterior.
  const [states, setStates] = useState<World[]>([puzzle.world]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [line, setLine] = useState('');
  const [solved, setSolved] = useState(false);
  const [announce, setAnnounce] = useState('');
  /** Qué línea anterior se está mirando con ↑ y ↓, desde el final. */
  const back = useRef(0);
  const input = useRef<HTMLInputElement>(null);

  const world = states[states.length - 1];
  const used = states.length - 1;
  const results = useMemo(() => evaluate(world, puzzle.rules), [world, puzzle.rules]);
  const held = results.filter((r) => r.holds).length;

  /** Lo que se oye, sin las comillas invertidas del mini-markdown: un lector de pantalla las leería. */
  const say = (md: string) => {
    const text = md.replace(/`/g, '');
    setAnnounce((prev) => (prev === text ? `${text} ` : text));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (solved || !line.trim()) return;
    const out = run(world, line);
    back.current = 0;
    if (!out.ok || !out.changed) {
      // La línea se queda para corregirla: ya es la última que se escribió, y ↑ sigue con la de antes.
      if (!out.ok) back.current = 1;
      setEntries((es) => [...es, { line, text: out.text, ok: out.ok }]);
      say(out.text);
      if (out.ok) setLine('');
      return;
    }
    const next = evaluate(out.world, puzzle.rules);
    const ok = next.filter((r) => r.holds).length;
    let text = out.text;
    if (ok === next.length) {
      setSolved(true);
      onSolved(rate(used + 1, par));
      text += ' ¡Se cumplen todas las reglas!';
    } else {
      text += ` Se cumplen ${ok} de ${next.length} reglas.`;
    }
    setStates([...states, out.world]);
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
    setStates([puzzle.world]);
    setEntries([]);
    setLine('');
    back.current = 0;
    say('Los archivos volvieron al comienzo.');
    input.current?.focus();
  };

  return (
    <div className="permisos">
      <Markdown source={puzzle.story} syntax="bash" />

      <div className="permisos-panels">
        <section aria-labelledby={`${ids}-users`}>
          <h3 id={`${ids}-users`}>Quién es quién</h3>
          <ul className="permisos-users">
            {Object.entries(world.users).map(([user, groups]) => (
              <li key={user}>
                <code className="inline-code">{user}</code>{' '}
                <span className="muted">
                  {groups.length === 1 ? 'grupo' : 'grupos'} {groups.join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby={`${ids}-files`}>
          <h3 id={`${ids}-files`}>Archivos</h3>
          <div className="permisos-table-wrap">
            <table className="permisos-files" aria-labelledby={`${ids}-files`}>
              <thead>
                <tr>
                  <th scope="col">Nombre</th>
                  <th scope="col">Permisos</th>
                  <th scope="col">Dueño y grupo</th>
                </tr>
              </thead>
              <tbody>
                {world.nodes.map((n) => (
                  <tr key={n.path}>
                    <th scope="row">
                      <code>{n.dir ? `${n.path}/` : n.path}</code>
                    </th>
                    <td>
                      {/* Las letras se ven; el lector de pantalla oye lo que dicen. */}
                      <code aria-hidden="true">{modeString(n.mode, n.dir)}</code>
                      <span className="sr-only">{modeWords(n.mode, n.dir)}</span>
                    </td>
                    {/* Uno sobre otro: así la tabla cabe en 320 px sin desplazarse. */}
                    <td>
                      <span className="sr-only">dueño </span>
                      <span className="permisos-who">{n.owner}</span>
                      <span className="sr-only">, grupo </span>
                      <span className="permisos-who">{n.group}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section aria-labelledby={`${ids}-rules`}>
        <h3 id={`${ids}-rules`}>
          Reglas <span className="muted small">· se cumplen {held} de {results.length}</span>
        </h3>
        <ul className="permisos-rules">
          {results.map(({ rule, holds, why }, i) => (
            <li key={i} className={holds ? 'is-ok' : 'is-bad'}>
              <span className="permisos-mark">{holds ? '✓ Se cumple' : '✗ Falta'}</span>
              <span>
                <Inline text={ruleText(rule, world)} />
                <span className="muted small permisos-why">
                  <Inline text={why} />
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="permisos-terminal" aria-labelledby={`${ids}-terminal`}>
        <h3 id={`${ids}-terminal`}>Terminal</h3>
        {entries.length > 0 && (
          <ol className="permisos-log" aria-label="Lo que ya escribiste">
            {entries.map((en, i) => (
              <li key={i}>
                <code>{en.button ? en.line : `# ${en.line}`}</code>
                <span className={en.ok ? undefined : 'is-error'}>
                  <Inline text={en.ok ? en.text : `✗ ${en.text}`} />
                </span>
              </li>
            ))}
          </ol>
        )}
        <form className="permisos-form" onSubmit={submit}>
          <label htmlFor={`${ids}-line`}>Tu comando</label>
          <div className="permisos-input-row">
            <input
              ref={input}
              id={`${ids}-line`}
              className="permisos-input"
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
            Hay <code className="inline-code">chmod</code>, <code className="inline-code">chown</code> y <code className="inline-code">chgrp</code>, con{' '}
            <code className="inline-code">{joinDashes('-R')}</code> si hace falta. Eres root: no hace falta <code className="inline-code">sudo</code>. ↑ trae lo anterior.
          </p>
        </form>
        <div className="permisos-actions">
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
        <section className="card permisos-lesson" aria-labelledby={`${ids}-lesson`}>
          <h3 id={`${ids}-lesson`}>Lo que hizo Linux</h3>
          <Markdown source={puzzle.lesson} syntax="bash" />
          <p>{par === 1 ? 'El comando más corto:' : `Una forma con ${par} comandos:`}</p>
          <ol className="permisos-solution">
            {puzzle.solution.map((s, i) => (
              <li key={i}>
                <code className="inline-code">{s}</code>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <details className="permisos-hint">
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
