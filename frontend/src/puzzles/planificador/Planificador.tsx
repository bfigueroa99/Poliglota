// Un puzzle del Planificador en pantalla: lo que pasa, los procesos en una tabla, las metas, y la respuesta (el plan de
// cada núcleo, o la política y el quantum). «Probar» arma la línea de tiempo (model.ts), la dibuja como diagrama de
// Gantt y la repite en tablas, que es lo que lee el lector de pantalla, y marca cada meta con su porqué. Un campo vacío
// o un plan que no se puede correr no cuenta; cada prueba que corre y falla quita una estrella.

import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { Inline, Markdown } from '../../ui/Markdown';
import { plural } from '../../ui/plural';
import type { PuzzleProps } from '../types';
import { MAX_PLAN, POLICY_NAMES, type Slice, type Stats } from './model';
import { emptyFields, evaluate, goalText, MAX_QUANTUM, ms, planificadorResult, policiesOf, type GoalResult, type PlanificadorDef } from './puzzles';
import './planificador.css';

export function Planificador(props: PuzzleProps<PlanificadorDef>) {
  // Otro puzzle empieza de cero: lo escrito, las pruebas y las metas.
  return <Board key={props.puzzle.id} {...props} />;
}

/** Lo que se explica de cada política al lado de su botón. */
const POLICY_NOTE = {
  fifo: 'por orden de llegada',
  sjf: 'el más corto de los que llegaron, sin interrumpir',
  srtf: 'el que tiene menos por delante, interrumpiendo',
  rr: 'turnos de un quantum',
  prio: 'la prioridad más alta, sin interrumpir',
  'prio-exp': 'la prioridad más alta, interrumpiendo',
} as const;

interface Run {
  slices: Slice[];
  stats: Stats;
}

function Board({ puzzle, onSolved }: PuzzleProps<PlanificadorDef>) {
  const ids = useId();
  const [values, setValues] = useState<Record<string, string>>({});
  const [results, setResults] = useState<GoalResult[] | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [failed, setFailed] = useState(0);
  const [tries, setTries] = useState(0);
  const [solved, setSolved] = useState(false);
  const [changed, setChanged] = useState(false);
  const [announce, setAnnounce] = useState('');
  // «Probar» desaparece al resolverlo: el foco pasa al título de lo resuelto, en vez de quedar perdido en el <body>.
  const doneTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (solved) doneTitle.current?.focus();
  }, [solved]);

  const set = (key: string, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setChanged(results !== null);
    setProblem(null);
  };

  const test = (e: FormEvent) => {
    e.preventDefault();
    if (solved) return;
    setTries((t) => t + 1);
    const empty = emptyFields(puzzle, values);
    if (empty.length) {
      setProblem(`Falta llenar: ${empty.map((l) => `«${l}»`).join(', ')}. Probar así no cuenta.`);
      return;
    }
    const ev = evaluate(puzzle, values);
    if (ev.problem !== null) {
      setProblem(`${ev.problem} Probar así no cuenta.`);
      return;
    }
    setResults(ev.results);
    setRun({ slices: ev.slices!, stats: ev.stats! });
    setChanged(false);
    if (ev.solved) {
      setProblem(null);
      setSolved(true);
      const result = planificadorResult(failed);
      setAnnounce(`¡Resuelto! Se cumplen todas las metas, ${result.detail}.`);
      onSolved(result);
      return;
    }
    setFailed((f) => f + 1);
    const held = ev.results!.filter((r) => r.holds).length;
    setProblem(`Se cumplen ${held} de ${plural(ev.results!.length, 'meta')}: cada una dice arriba por qué falla.`);
  };

  const hasPriority = puzzle.procs.some((p) => p.priority !== undefined);
  const hasDeadline = puzzle.procs.some((p) => p.deadline !== undefined);
  const held = results?.filter((r) => r.holds).length ?? 0;
  const tone = new Map(puzzle.procs.map((p, k) => [p.id, k]));

  const planHelp = puzzle.split
    ? 'Una letra corre lo que le queda; con un número, solo esos ms, como A2. Sepáralos con espacios.'
    : 'Las letras en el orden en que corren, separadas por espacios, como C A B. Cada una corre entera.';

  const answer: ReactNode =
    puzzle.mode === 'plan' ? (
      <div className="pl-fields">
        {(puzzle.cores === 1 ? ['core1'] : ['core1', 'core2']).map((key, k) => (
          <div key={key} className="pl-field">
            <label htmlFor={`${ids}-${key}`}>{puzzle.cores === 1 ? 'El orden en la CPU' : `El orden en el núcleo ${k + 1}`}</label>
            <input
              id={`${ids}-${key}`}
              className="pl-input"
              value={values[key] ?? ''}
              readOnly={solved}
              maxLength={MAX_PLAN}
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              inputMode="text"
              aria-describedby={`${ids}-help`}
              onChange={(ev) => set(key, ev.target.value)}
            />
          </div>
        ))}
        <p className="muted small" id={`${ids}-help`}>
          {planHelp}
        </p>
      </div>
    ) : (
      <div className="pl-fields">
        <fieldset className="pl-policies">
          <legend>La política</legend>
          {policiesOf(puzzle).map((p) => (
            <label key={p} className="pl-policy">
              <input type="radio" name={`${ids}-policy`} value={p} checked={values.policy === p} disabled={solved} onChange={() => set('policy', p)} />
              <span>
                <strong>{POLICY_NAMES[p]}</strong> <span className="muted small">· {POLICY_NOTE[p]}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="pl-field">
          <label htmlFor={`${ids}-quantum`}>Quantum (solo round robin)</label>
          <input
            id={`${ids}-quantum`}
            className="pl-input pl-quantum"
            value={values.quantum ?? ''}
            readOnly={solved}
            maxLength={6}
            autoComplete="off"
            spellCheck={false}
            inputMode="numeric"
            aria-describedby={`${ids}-qhelp`}
            onChange={(ev) => set('quantum', ev.target.value)}
          />
          <p className="muted small" id={`${ids}-qhelp`}>
            En ms, un entero de 1 a {MAX_QUANTUM}. Las otras políticas no lo usan.
          </p>
        </div>
      </div>
    );

  return (
    <div className="pl">
      <Markdown source={puzzle.story} syntax="plain" />

      <section aria-labelledby={`${ids}-procs`}>
        <h3 id={`${ids}-procs`}>Los procesos</h3>
        <table className="pl-table" aria-labelledby={`${ids}-procs`}>
          <thead>
            <tr>
              <th scope="col">Proceso</th>
              <th scope="col">Llega en</th>
              <th scope="col">Dura</th>
              {hasPriority && <th scope="col">Prioridad</th>}
              {hasDeadline && <th scope="col">Plazo</th>}
            </tr>
          </thead>
          <tbody>
            {puzzle.procs.map((p) => (
              <tr key={p.id}>
                <th scope="row" className="pl-id">
                  {p.id}
                </th>
                <td>t = {p.arrival}</td>
                <td>{p.burst} ms</td>
                {hasPriority && <td>{p.priority}</td>}
                {hasDeadline && <td>t = {p.deadline}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small">{puzzle.cores === 1 ? 'Una CPU de un núcleo.' : 'Una CPU de dos núcleos.'}</p>
      </section>

      <section aria-labelledby={`${ids}-goals`}>
        <h3 id={`${ids}-goals`}>
          Metas{' '}
          <span className="muted small">
            · {results ? `en la última prueba se cumplen ${held} de ${results.length}` : 'sin probar todavía'}
            {changed ? '; cambiaste algo después' : ''}
          </span>
        </h3>
        <ul className="pl-goals">
          {puzzle.goals.map((g, k) => {
            const r = results?.[k];
            return (
              <li key={k} className={r ? (r.holds ? 'is-ok' : 'is-bad') : undefined}>
                <span className="pl-mark">{r ? (r.holds ? '✓ Se cumple' : '✗ Falla') : '○ Sin probar'}</span>
                <span>
                  <Inline text={goalText(g)} />
                  {r && (
                    <span className="muted small pl-why">
                      <Inline text={r.why} />
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      {solved ? (
        <section className="card pl-done" aria-labelledby={`${ids}-done`}>
          <h3 id={`${ids}-done`} ref={doneTitle} tabIndex={-1}>
            Resuelto: se cumplen todas las metas
          </h3>
          <Markdown source={puzzle.explain} syntax="plain" />
        </section>
      ) : null}

      <form className="pl-form" onSubmit={test} aria-labelledby={`${ids}-answer`}>
        <h3 id={`${ids}-answer`}>{puzzle.mode === 'plan' ? 'Tu plan' : 'Tu política'}</h3>
        {answer}
        {!solved && (
          <>
            <div className="pl-actions">
              <button className="btn primary" type="submit">
                Probar
              </button>
              <span className="muted small">
                {failed === 0 ? 'Sin pruebas fallidas.' : `${plural(failed, 'prueba fallida', 'pruebas fallidas')}.`} Probar con algo vacío no cuenta.
              </span>
            </div>
            {problem && (
              // Con la clave de la prueba: un aviso igual al anterior se monta de nuevo y el lector lo vuelve a leer.
              <p className="pl-problem" role="alert" key={tries}>
                {problem}
              </p>
            )}
          </>
        )}
      </form>

      {run && <Timeline puzzle={puzzle} run={run} tone={tone} hasDeadline={hasDeadline} />}

      {!solved && (
        <details className="pl-hint">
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

/** Un instante, sin que «t = 8» se parta en dos líneas en una columna angosta. */
const at = (t: number) => `t\u00a0=\u00a0${t}`;

/** La línea de tiempo de la última prueba: el diagrama de Gantt, cada tramo en una tabla y cómo le fue a cada proceso. */
function Timeline({ puzzle, run, tone, hasDeadline }: { puzzle: PlanificadorDef; run: Run; tone: Map<string, number>; hasDeadline: boolean }) {
  const ids = useId();
  const end = Math.max(...run.slices.map((s) => s.end));
  const lanes = Array.from({ length: puzzle.cores }, (_, c) => c);
  const laneName = (c: number) => (puzzle.cores === 1 ? 'CPU' : `Núcleo ${c + 1}`);
  const n = puzzle.procs.length;
  return (
    <section aria-labelledby={`${ids}-tl`}>
      <h3 id={`${ids}-tl`}>
        La línea de tiempo <span className="muted small">· de la última prueba</span>
      </h3>
      <div className="pl-gantt" role="img" aria-label="El diagrama de Gantt: lo mismo que dice la tabla de abajo">
        {lanes.map((c) => (
          <div key={c} className="pl-lane">
            <span className="pl-lane-name">{laneName(c)}</span>
            <div className="pl-track">
              {run.slices
                .filter((s) => s.core === c)
                .map((s) => (
                  <span
                    key={`${s.proc}-${s.start}`}
                    className={`pl-slice is-p${tone.get(s.proc) ?? 0}`}
                    style={{ '--from': `${(s.start / end) * 100}%`, '--width': `${((s.end - s.start) / end) * 100}%` } as CSSProperties}
                  >
                    {s.proc}
                  </span>
                ))}
            </div>
          </div>
        ))}
        <div className="pl-axis">
          <span>t = 0</span>
          <span>t = {end}</span>
        </div>
      </div>

      <table className="pl-table" aria-labelledby={`${ids}-slices`}>
        <caption id={`${ids}-slices`}>Cada tramo</caption>
        <thead>
          <tr>
            {puzzle.cores > 1 && <th scope="col">Núcleo</th>}
            <th scope="col">Corre</th>
            <th scope="col">Desde</th>
            <th scope="col">Hasta</th>
          </tr>
        </thead>
        <tbody>
          {run.slices.map((s) => (
            <tr key={`${s.core}-${s.start}`}>
              {puzzle.cores > 1 && <td>{s.core + 1}</td>}
              <th scope="row" className="pl-id">
                {s.proc}
              </th>
              <td>t = {s.start}</td>
              <td>t = {s.end}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <table className="pl-table" aria-labelledby={`${ids}-stats`}>
        <caption id={`${ids}-stats`}>Cómo le fue a cada proceso</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Proceso</span>
            </th>
            <th scope="col">Termina</th>
            <th scope="col">Espera</th>
            <th scope="col">Retorno</th>
            {hasDeadline && <th scope="col">Plazo</th>}
          </tr>
        </thead>
        <tbody>
          {run.stats.procs.map((s) => {
            const deadline = puzzle.procs.find((p) => p.id === s.id)?.deadline;
            return (
              <tr key={s.id}>
                <th scope="row" className="pl-id">
                  {s.id}
                </th>
                <td>{at(s.finish)}</td>
                <td>{s.wait} ms</td>
                <td>{s.turnaround} ms</td>
                {hasDeadline && <td>{deadline === undefined ? '—' : s.finish <= deadline ? `${at(deadline)}, a tiempo` : `${at(deadline)}, tarde`}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="small">
        Espera promedio: {ms(run.stats.totalWait / n)} ms. Retorno promedio: {ms(run.stats.totalTurnaround / n)} ms.{' '}
        {plural(run.stats.switches, 'cambio de contexto', 'cambios de contexto')}.
      </p>
    </section>
  );
}
