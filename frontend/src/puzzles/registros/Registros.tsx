// Un puzzle de Registros en pantalla: lo que se pide, la entrada de ejemplo con la salida pedida, el editor del programa
// (un textarea: lo lee cualquier lector de pantalla y se usa con el teclado del teléfono), y tres botones. «Probar»
// corre el ejemplo entero; «Un paso», de a una instrucción. La corrida se ve en texto y en tablas: el programa con la
// instrucción que sigue marcada, los registros que nombra, la memoria que no está en 0, lo leído y lo escrito; cada paso
// se anuncia en palabras. «Enviar» corre todas las entradas y da las estrellas por los dos pares.

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Inline, Markdown } from '../../ui/Markdown';
import { plural } from '../../ui/plural';
import type { PuzzleProps } from '../types';
import { asmErrorText, assemble, describeStep, initialState, MAX_SOURCE, registersUsed, run, runErrorText, step, type AsmError, type Instr, type RunError, type State } from './machine';
import { registrosResult, showList, submit, type RegistrosDef, type Submission } from './puzzles';
import './registros.css';

export function Registros(props: PuzzleProps<RegistrosDef>) {
  // Otro puzzle empieza de cero: el programa, la corrida y los envíos.
  return <Board key={props.puzzle.id} {...props} />;
}

interface Trace {
  program: Instr[];
  state: State;
  error?: RunError;
  /** Qué hizo la última instrucción, si se fue de a un paso. */
  last?: string;
}

function Board({ puzzle, onSolved }: PuzzleProps<RegistrosDef>) {
  const ids = useId();
  const [source, setSource] = useState('');
  const [trace, setTrace] = useState<Trace | null>(null);
  const [asmError, setAsmError] = useState<AsmError | null>(null);
  const [sent, setSent] = useState<Submission | null>(null);
  const [solved, setSolved] = useState(false);
  const [announce, setAnnounce] = useState('');
  // Cuántas veces se apretó algo: la clave del aviso, para que uno igual al anterior se vuelva a leer.
  const [presses, setPresses] = useState(0);
  // «Enviar» desaparece al resolverlo: el foco pasa al título de lo resuelto, en vez de quedar perdido en el <body>.
  const doneTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (solved) doneTitle.current?.focus();
  }, [solved]);

  const expected = puzzle.spec(puzzle.example);

  const edit = (text: string) => {
    setSource(text);
    setTrace(null);
    setAsmError(null);
    setSent(null);
  };

  /** El programa leído, o null si tiene un problema (que queda a la vista). */
  const program = (): Instr[] | null => {
    setPresses((p) => p + 1);
    const a = assemble(source);
    if ('error' in a) {
      setAsmError(a.error);
      setTrace(null);
      setAnnounce('');
      return null;
    }
    setAsmError(null);
    return a.program;
  };

  const tryAll = () => {
    const p = program();
    if (!p) return;
    const r = run(p, puzzle.example);
    setTrace({ program: p, state: r.state, error: r.error });
    setSent(null);
    const same = !r.error && showList(r.state.out) === showList(expected);
    setAnnounce(
      r.error
        ? `Probar: se detuvo. ${plain(runErrorText(r.error))}`
        : `Probar: terminó en ${plural(r.state.steps, 'paso')}. Escribió ${showList(r.state.out)}; ${same ? 'es lo pedido' : `se pide ${showList(expected)}`}.`,
    );
  };

  const oneStep = () => {
    // Desde donde iba, o de nuevo desde el comienzo si la corrida terminó o se detuvo.
    let t = trace;
    let again = false;
    if (!t || t.state.done || t.error) {
      const p = program();
      if (!p) return;
      again = t !== null;
      t = { program: p, state: initialState() };
    } else setPresses((n) => n + 1);
    const before = t.state;
    if (before.pc >= t.program.length) return;
    const r = step(t.program, puzzle.example, before);
    if ('error' in r) {
      setTrace({ ...t, state: r.state, error: r.error, last: undefined });
      setAnnounce(`Se detuvo. ${plain(runErrorText(r.error))}`);
      return;
    }
    const what = describeStep(t.program, puzzle.example, before);
    const line = t.program[before.pc].line;
    setTrace({ program: t.program, state: r.state, last: what });
    setSent(null);
    const next = r.state.done ? 'El programa terminó.' : `Sigue la línea ${t.program[r.state.pc].line}.`;
    setAnnounce(`${again ? 'De nuevo desde el comienzo. ' : ''}Paso ${r.state.steps}, línea ${line}: ${plain(what)} ${next}`);
  };

  const send = (e: FormEvent) => {
    e.preventDefault();
    if (solved) return;
    setPresses((p) => p + 1);
    const s = submit(puzzle, source);
    setSent(s);
    if (s.kind === 'asm') {
      setAsmError(s.error);
      setTrace(null);
      return;
    }
    setAsmError(null);
    if (s.kind === 'solved') {
      setSolved(true);
      const result = registrosResult(puzzle, s.size, s.steps);
      setAnnounce(`¡Resuelto! ${result.detail}.`);
      onSolved(result);
    }
  };

  const errorId = `${ids}-error`;
  return (
    <div className="rg">
      <Markdown source={puzzle.story} syntax="plain" />

      <section aria-labelledby={`${ids}-ex`}>
        <h3 id={`${ids}-ex`}>El ejemplo</h3>
        <dl className="rg-io">
          <dt>Entrada</dt>
          <dd className="rg-nums">{showList(puzzle.example)}</dd>
          <dt>Salida pedida</dt>
          <dd className="rg-nums">{showList(expected)}</dd>
        </dl>
        <p className="muted small">
          Par: {plural(puzzle.parSize, 'instrucción', 'instrucciones')} y {plural(puzzle.parSteps, 'paso')}. «Enviar» corre {plural(puzzle.hidden.length, 'entrada', 'entradas')} más.
        </p>
      </section>

      {solved && sent?.kind === 'solved' ? (
        <section className="card rg-done" aria-labelledby={`${ids}-done`}>
          <h3 id={`${ids}-done`} ref={doneTitle} tabIndex={-1}>
            Resuelto: las {plural(sent.results.length, 'entrada')} dan lo pedido
          </h3>
          <p>
            Tu programa: {plural(sent.size, 'instrucción', 'instrucciones')} (par {puzzle.parSize}) y {plural(sent.steps, 'paso')} en la entrada que más pide (par {puzzle.parSteps}).
          </p>
          <Markdown source={puzzle.explain} syntax="plain" />
          <p>Un programa que cumple los dos pares:</p>
          {/* Con foco y nombre: en un teléfono una línea larga se desplaza a lo ancho, también con el teclado. */}
          <pre className="rg-code" tabIndex={0} role="region" aria-label="Programa de referencia">
            <code>{puzzle.solution}</code>
          </pre>
        </section>
      ) : null}

      <form className="rg-form" onSubmit={send} aria-labelledby={`${ids}-prog`}>
        <h3 id={`${ids}-prog`}>Tu programa</h3>
        <label htmlFor={`${ids}-src`} className="rg-label">
          Programa en ensamblador
        </label>
        <textarea
          id={`${ids}-src`}
          className="rg-editor"
          value={source}
          rows={9}
          maxLength={MAX_SOURCE}
          readOnly={solved}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          inputMode="text"
          aria-invalid={asmError ? true : undefined}
          aria-describedby={`${ids}-help${asmError ? ` ${errorId}` : ''}`}
          onChange={(ev) => edit(ev.target.value)}
        />
        <p className="muted small" id={`${ids}-help`}>
          Una instrucción por línea, como <code className="inline-code">in x5</code>. Las etiquetas van al comienzo, con dos puntos: <code className="inline-code">otra:</code>.
        </p>
        {asmError && (
          <p className="rg-problem" id={errorId} role="alert" key={`asm-${presses}`}>
            <Inline text={asmErrorText(asmError)} />
          </p>
        )}
        {!solved && (
          <div className="rg-actions">
            <button className="btn" type="button" onClick={tryAll}>
              Probar
            </button>
            <button className="btn" type="button" onClick={oneStep}>
              Un paso
            </button>
            <button className="btn primary" type="submit">
              Enviar
            </button>
          </div>
        )}
        {sent?.kind === 'fail' && <Failure key={`fail-${presses}`} sent={sent} />}
      </form>

      {trace && <Run trace={trace} puzzle={puzzle} expected={expected} />}

      {!solved && (
        <details className="rg-hint">
          <summary>Una pista</summary>
          <p>
            <Inline text={puzzle.hint} />
          </p>
        </details>
      )}

      {/* Con la clave de lo apretado: un aviso igual al anterior se monta de nuevo y el lector lo vuelve a leer. */}
      <p className="sr-only" role="status" key={`status-${presses}`}>
        {announce}
      </p>
    </div>
  );
}

/** El texto de un aviso sin las comillas del mini-markdown: así lo lee el lector de pantalla. */
const plain = (md: string) => md.replace(/`/g, '');

function Failure({ sent }: { sent: Extract<Submission, { kind: 'fail' }> }) {
  const f = sent.failed;
  const which = sent.index === 0 ? 'Con la entrada de ejemplo' : `Con otra entrada (${sent.index + 1}.ª de las que corre «Enviar»)`;
  return (
    <div className="rg-problem" role="alert">
      <p>
        Todavía no. {which}, {showList(f.input)}:
      </p>
      <ul>
        <li>se pide {showList(f.expected)};</li>
        <li>
          tu programa escribió {showList(f.output)}
          {f.error ? (
            <>
              {' '}
              y se detuvo: <Inline text={runErrorText(f.error)} />
            </>
          ) : (
            '.'
          )}
        </li>
      </ul>
      {sent.passed > 0 && <p className="muted small">{sent.passed === 1 ? 'La entrada anterior sí dio lo pedido.' : `Las ${sent.passed} entradas anteriores sí dieron lo pedido.`}</p>}
    </div>
  );
}

/** La corrida de la entrada de ejemplo: cómo va, el programa con la instrucción que sigue, los registros y la memoria. */
function Run({ trace, puzzle, expected }: { trace: Trace; puzzle: RegistrosDef; expected: number[] }) {
  const ids = useId();
  const { program, state, error } = trace;
  const regs = registersUsed(program);
  const mem = state.mem.flatMap((v, k) => (v === 0 ? [] : [[4 * k, v] as const]));
  const status = error ? null : state.done ? `Terminó en ${plural(state.steps, 'paso')}.` : `${plural(state.steps, 'paso')} hasta ahora. Sigue la línea ${program[state.pc].line}.`;
  const same = !error && state.done && showList(state.out) === showList(expected);
  return (
    <section className="rg-run" aria-labelledby={`${ids}-run`}>
      <h3 id={`${ids}-run`}>
        La corrida <span className="muted small">· con la entrada de ejemplo</span>
      </h3>
      {trace.last && (
        <p className="rg-last">
          <Inline text={trace.last} />
        </p>
      )}
      {error ? (
        <p className="rg-problem">
          <Inline text={runErrorText(error)} />
        </p>
      ) : (
        <p>
          {status}
          {state.done && (same ? ' La salida es la pedida.' : ' La salida no es la pedida.')}
          {state.done && <span className="muted small"> El par de pasos se cuenta en la entrada de «Enviar» que más pasos pide, no solo en el ejemplo.</span>}
        </p>
      )}

      <dl className="rg-io">
        <dt>Leído</dt>
        <dd className="rg-nums">
          {showList(puzzle.example.slice(0, state.read))}
          <span className="muted"> · {state.read < puzzle.example.length ? `quedan ${showList(puzzle.example.slice(state.read))}` : 'no queda nada'}</span>
        </dd>
        <dt>Escrito</dt>
        <dd className="rg-nums">{showList(state.out)}</dd>
        <dt>Pedido</dt>
        <dd className="rg-nums">{showList(expected)}</dd>
      </dl>

      <div className="rg-grid">
        <div>
          <h4 id={`${ids}-code`}>El programa</h4>
          <ol className="rg-listing" aria-labelledby={`${ids}-code`}>
            {program.map((ins, k) => {
              const current = !state.done && k === state.pc;
              return (
                <li key={k} className={current ? 'is-current' : undefined} aria-current={current ? 'step' : undefined}>
                  <span className="rg-line">{ins.line}</span>
                  <code>{ins.text}</code>
                  {current && <span className="rg-mark"> ← sigue</span>}
                </li>
              );
            })}
          </ol>
        </div>
        <div>
          <table className="rg-table" aria-labelledby={`${ids}-regs`}>
            <caption id={`${ids}-regs`}>Registros</caption>
            <thead>
              <tr>
                <th scope="col">Registro</th>
                <th scope="col">Vale</th>
              </tr>
            </thead>
            <tbody>
              {regs.map((r) => (
                <tr key={r}>
                  <th scope="row">x{r}</th>
                  <td>{state.regs[r]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {mem.length === 0 ? (
            <p className="muted small">La memoria está toda en 0.</p>
          ) : (
            <table className="rg-table" aria-labelledby={`${ids}-mem`}>
              <caption id={`${ids}-mem`}>Memoria (lo que no está en 0)</caption>
              <thead>
                <tr>
                  <th scope="col">Dirección</th>
                  <th scope="col">Vale</th>
                </tr>
              </thead>
              <tbody>
                {mem.map(([a, v]) => (
                  <tr key={a}>
                    <th scope="row">{a}</th>
                    <td>{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}
