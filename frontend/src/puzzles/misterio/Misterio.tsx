// Un caso del Misterio SQL en pantalla: la historia, las tablas del caso, un editor de consultas que corre SQLite de
// verdad (en un worker, client.ts) con sus filas en una tabla, y el campo para acusar. Consultar no cuesta nada; cada
// acusación equivocada quita una estrella. Al cerrar el caso se ve una consulta que lo resuelve y qué une.

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Inline, Markdown } from '../../ui/Markdown';
import { plural } from '../../ui/plural';
import type { PuzzleProps } from '../types';
import { runSql } from './client';
import { explainError, type QueryOutcome } from './engine';
import { misterioResult, partOfName, sameName } from './rules';
import type { MisterioDef } from './types';
import './misterio.css';

export function Misterio(props: PuzzleProps<MisterioDef>) {
  // Otro caso empieza de cero: la consulta, el resultado y las acusaciones.
  return <Case key={props.puzzle.id} {...props} />;
}

function Case({ puzzle, onSolved }: PuzzleProps<MisterioDef>) {
  const ids = useId();
  const [query, setQuery] = useState(puzzle.starter);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<QueryOutcome | null>(null);
  const [queries, setQueries] = useState(0);
  const [answer, setAnswer] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [wrong, setWrong] = useState(0);
  const [solved, setSolved] = useState(false);
  const [announce, setAnnounce] = useState('');
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const run = async () => {
    if (busy) return;
    if (!query.trim()) {
      setOutcome({ ok: false, local: true, error: 'Escribe una consulta antes de ejecutarla.' });
      return;
    }
    setBusy(true);
    setAnnounce('Consultando…');
    const result = await runSql(puzzle.setup, query);
    if (!alive.current) return;
    setBusy(false);
    setOutcome(result);
    setQueries((n) => n + 1);
    setAnnounce(
      !result.ok ? 'La consulta dio un error.' : result.result ? `La consulta devolvió ${plural(result.result.total, 'fila')}.` : 'La consulta corrió y no devolvió filas.',
    );
  };

  const submitQuery = (e: FormEvent) => {
    e.preventDefault();
    void run();
  };

  const onEditorKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void run();
    }
  };

  const accuse = (e: FormEvent) => {
    e.preventDefault();
    if (solved) return;
    const given = answer.trim();
    if (!given) {
      setProblem('Escribe el nombre de quien acusas.');
      return;
    }
    if (partOfName(given, puzzle.answer)) {
      setProblem(`Escribe el nombre completo, con nombre y apellido. Esto no cuenta como acusación.`);
      return;
    }
    if (!sameName(given, puzzle.answer)) {
      setWrong((n) => n + 1);
      setProblem(`«${given}» no es quien buscas. Revisa que tu consulta use todas las pistas del caso.`);
      return;
    }
    setProblem(null);
    setSolved(true);
    setAnnounce(`¡Caso cerrado! Fue ${puzzle.answer}.`);
    onSolved(misterioResult(wrong));
  };

  return (
    <div className="msq">
      <section className="msq-story" aria-labelledby={`${ids}-story`}>
        <h3 id={`${ids}-story`}>El caso</h3>
        <Markdown source={puzzle.story} syntax="sql" />
      </section>

      <section className="msq-tables" aria-labelledby={`${ids}-tables`}>
        <h3 id={`${ids}-tables`}>Las tablas del caso</h3>
        <ul>
          {puzzle.tables.map((t) => (
            <li key={t.name}>
              <code className="inline-code">
                {t.name} ({t.columns.join(', ')})
              </code>{' '}
              <Inline text={t.about} />
            </li>
          ))}
        </ul>
      </section>

      <form className="msq-query" onSubmit={submitQuery}>
        <label htmlFor={`${ids}-query`}>Tu consulta (SQL)</label>
        <textarea
          id={`${ids}-query`}
          className="msq-editor"
          value={query}
          rows={6}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-describedby={`${ids}-keys`}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onEditorKey}
        />
        <div className="msq-actions">
          <button className="btn primary" type="submit" disabled={busy}>
            {busy ? 'Consultando…' : 'Ejecutar'}
          </button>
          <span className="muted small" id={`${ids}-keys`}>
            Ctrl+Enter también la corre. {queries > 0 && `Llevas ${plural(queries, 'consulta')}.`}
          </span>
        </div>
      </form>

      {outcome && <Outcome outcome={outcome} />}

      {solved ? (
        <section className="card msq-closed" aria-labelledby={`${ids}-closed`}>
          <h3 id={`${ids}-closed`}>Caso cerrado: fue {puzzle.answer}</h3>
          <p>Una consulta que lo resuelve:</p>
          {/* Con foco y nombre: en un teléfono la consulta se desplaza a lo ancho, también con el teclado. */}
          <pre className="msq-solution" tabIndex={0} role="region" aria-label="Consulta que resuelve el caso">
            <code>{puzzle.solution}</code>
          </pre>
          <Markdown source={puzzle.epilogue} syntax="sql" />
        </section>
      ) : (
        <form className="card msq-accuse" onSubmit={accuse} noValidate>
          <label htmlFor={`${ids}-answer`}>¿Quién fue? Escribe su nombre completo</label>
          <div className="msq-accuse-row">
            <input
              id={`${ids}-answer`}
              className="msq-answer"
              value={answer}
              autoComplete="off"
              spellCheck={false}
              aria-describedby={problem ? `${ids}-problem` : undefined}
              aria-invalid={problem ? true : undefined}
              onChange={(e) => {
                setAnswer(e.target.value);
                setProblem(null);
              }}
            />
            <button className="btn primary" type="submit">
              Acusar
            </button>
          </div>
          {problem && (
            <p className="msq-problem" id={`${ids}-problem`} role="alert">
              {problem}
            </p>
          )}
          <p className="muted small">
            Consultar no cuesta nada; cada acusación equivocada quita una estrella.
            {wrong > 0 && ` Llevas ${plural(wrong, 'acusación equivocada', 'acusaciones equivocadas')}.`}
          </p>
        </form>
      )}

      <p className="sr-only" role="status">
        {announce}
      </p>
    </div>
  );
}

/** Lo que devolvió la última consulta: sus filas en una tabla, o el error con una pista. */
function Outcome({ outcome }: { outcome: QueryOutcome }) {
  const ids = useId();
  if (!outcome.ok) {
    return (
      <section className="msq-error" aria-labelledby={`${ids}-title`}>
        <h3 id={`${ids}-title`}>Error de SQL</h3>
        <p>{outcome.local ? outcome.error : explainError(outcome.error)}</p>
        {!outcome.local && (
          <p className="small">
            SQLite dice: <code className="inline-code">{outcome.error}</code>
          </p>
        )}
      </section>
    );
  }
  const result = outcome.result;
  if (!result) {
    return (
      <section className="msq-result" aria-labelledby={`${ids}-title`}>
        <h3 id={`${ids}-title`}>Resultado</h3>
        <p>La consulta corrió y no devolvió filas.</p>
      </section>
    );
  }
  const shown = result.rows.length;
  return (
    <section className="msq-result" aria-labelledby={`${ids}-title`}>
      <h3 id={`${ids}-title`}>Resultado</h3>
      <p className="small muted">
        {result.total === 0
          ? 'Ninguna fila cumple la consulta.'
          : shown < result.total
            ? `Se muestran ${shown} de ${result.total} filas.`
            : plural(result.total, 'fila')}
        {result.clipped && ' Los textos muy largos se recortaron (terminan en «…») para que la página no se trabe.'}
      </p>
      {/* Con foco y nombre: una tabla ancha se desplaza con el teclado. */}
      <div className="msq-table-wrap" tabIndex={0} role="region" aria-label="Filas del resultado">
        <table className="msq-table">
          <thead>
            <tr>
              {result.columns.map((c, i) => (
                <th key={i} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row, r) => (
              <tr key={r}>
                {row.map((v, c) => (
                  <td key={c} className={v === null ? 'msq-null' : typeof v === 'number' ? 'msq-num' : undefined}>
                    {v === null ? 'NULL' : String(v)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
