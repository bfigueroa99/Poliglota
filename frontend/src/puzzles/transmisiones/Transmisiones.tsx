// Una Transmisión en pantalla: el enunciado de la primera parte, tu entrada (para copiar, bajar o usar aquí mismo), un
// editor para resolverla en el navegador con JavaScript, TypeScript o Python, y el campo de la respuesta. Al acertar
// la primera parte se abre la segunda, sobre la misma entrada; al acertar las dos, el puzzle queda resuelto. Lo común
// con los otros juegos de programar (el selector de lenguaje, el editor, la consola) viene de codigo/Programa.tsx.

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Markdown } from '../../ui/Markdown';
import { plural } from '../../ui/plural';
import { CodePane, ConsolePane, LangPicker, MODES, store, type ConsoleLine, type Mode } from '../codigo/Programa';
import type { Lang } from '../codigo/run';
import { startRun, type RunHandle } from '../codigo/runner-client';
import type { PuzzleProps } from '../types';
import { deviceSeed, inputFor, loadDay, sameAnswer, saveDay, starterFor, transmisionResult, type DayState } from './rules';
import type { TransmisionDef } from './types';
import './transmisiones.css';

const LANG_KEY = 'poliglota.transmisiones.lang';
const draftKey = (id: string, lang: Lang) => `poliglota.transmisiones.${id}.${lang}`;
const isMode = (v: string | null): v is Mode => MODES.some((m) => m.id === v);
/** Las líneas de la entrada que se ven sin desplegarla: lo justo para ver su forma. */
const PREVIEW_LINES = 8;

export function Transmisiones(props: PuzzleProps<TransmisionDef>) {
  // Otro día empieza de cero: la entrada, el editor y las respuestas.
  return <Day key={props.puzzle.id} {...props} />;
}

function Day({ puzzle: day, onSolved }: PuzzleProps<TransmisionDef>) {
  const ids = useId();
  const [seed] = useState(deviceSeed);
  const input = useMemo(() => inputFor(day, seed), [day, seed]);
  const [state, setState] = useState<DayState>(() => loadDay(day.id, seed));
  const [mode, setMode] = useState<Mode>(() => {
    const saved = store.get(LANG_KEY);
    return isMode(saved) ? saved : 'javascript';
  });
  const lang: Lang = mode === 'other' ? 'javascript' : mode;
  const [code, setCode] = useState(() => store.get(draftKey(day.id, lang)) ?? starterFor(lang));
  const [phase, setPhase] = useState<'idle' | 'loading' | 'running'>('idle');
  const [lines, setLines] = useState<ConsoleLine[]>([]);
  const [proposal, setProposal] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const run = useRef<RunHandle | null>(null);
  const answerRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      run.current?.cancel();
    },
    [],
  );

  const part: 1 | 2 = state.part1 ? 2 : 1;
  const done = state.part2;

  const update = (next: DayState) => {
    setState(next);
    saveDay(day.id, next);
  };

  const chooseMode = (next: Mode) => {
    setMode(next);
    store.set(LANG_KEY, next);
    if (next !== 'other') setCode(store.get(draftKey(day.id, next)) ?? starterFor(next));
  };

  const changeCode = (value: string) => {
    setCode(value);
    store.set(draftKey(day.id, lang), value);
  };

  const say = (line: ConsoleLine) => setLines((ls) => [...ls, line]);

  /** Corre el programa con tu entrada o con el ejemplo. */
  const runWith = (which: 'input' | 'example') => {
    if (mode === 'other' || phase !== 'idle') return;
    run.current?.cancel();
    setLines([]);
    setProposal(null);
    setPhase('running');
    const data = which === 'input' ? input : day.example;
    run.current = startRun(
      'transmisiones',
      day.id,
      lang,
      code,
      {
        loading: () => {
          setPhase('loading');
          say({ kind: 'note', text: 'Cargando Python (unos 12 MB la primera vez; después queda en tu navegador)…' });
        },
        done: (outcome) => {
          run.current = null;
          setPhase('idle');
          setLines((ls) => [...ls.filter((l) => l.kind !== 'note'), ...outcome.output]);
          if (outcome.error) {
            say({ kind: 'bad', text: outcome.error });
            setAnnounce(outcome.error);
            return;
          }
          const last = [...outcome.output].reverse().find((l) => l.kind === 'out' && l.text.trim() !== '')?.text.trim() ?? null;
          if (last === null) {
            const text = 'Tu programa no imprimió nada: imprime la respuesta al final.';
            say({ kind: 'bad', text });
            setAnnounce(text);
            return;
          }
          if (which === 'example') {
            const want = day.exampleAnswers[part - 1];
            const ok = sameAnswer(last, want);
            const text = ok
              ? `Con el ejemplo, tu programa da ${last}: es la respuesta del enunciado. Ahora córrelo con tu entrada.`
              : `Con el ejemplo, tu programa da ${last} y la respuesta del enunciado es ${want}.`;
            say({ kind: ok ? 'good' : 'bad', text });
            setAnnounce(text);
            return;
          }
          setProposal(last);
          setAnnounce(`Tu programa imprimió ${last}.`);
        },
        failed: (message) => {
          run.current = null;
          setPhase('idle');
          say({ kind: 'bad', text: message });
          setAnnounce(message);
        },
      },
      { data },
    );
  };

  const stop = () => {
    run.current?.cancel();
    run.current = null;
    say({ kind: 'note', text: 'Detuviste el programa.' });
    setPhase('idle');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (done) return;
    const given = answer.trim();
    if (!given) {
      setProblem('Escribe una respuesta.');
      return;
    }
    const expected = part === 1 ? day.solve1(input) : day.solve2(input);
    if (!sameAnswer(given, expected)) {
      update({ ...state, wrong: state.wrong + 1 });
      setProblem(`«${given}» no es la respuesta. Prueba tu programa con el ejemplo: con él, la respuesta de esta parte es ${day.exampleAnswers[part - 1]}.`);
      return;
    }
    setProblem(null);
    setAnswer('');
    setProposal(null);
    if (part === 1) {
      update({ ...state, part1: true });
      setAnnounce('¡Primera parte resuelta! Se abrió la segunda, sobre la misma entrada.');
      return;
    }
    update({ ...state, part2: true });
    setAnnounce('¡Las dos partes resueltas!');
    onSolved(transmisionResult(state.wrong));
  };

  const busy = phase !== 'idle';
  return (
    <div className="prg trm">
      <p className="trm-day small">
        Transmisión del {day.day} de diciembre · {done ? 'las dos partes resueltas' : state.part1 ? 'parte 2 de 2' : 'parte 1 de 2'}
        {state.wrong > 0 && ` · ${plural(state.wrong, 'respuesta equivocada', 'respuestas equivocadas')}`}
      </p>

      <Part n={1} source={day.part1} solved={state.part1} answer={state.part1 ? String(day.solve1(input)) : null} />
      {state.part1 && <Part n={2} source={day.part2} solved={done} answer={done ? String(day.solve2(input)) : null} />}

      <InputPanel input={input} day={day.day} />

      {!done && (
        <>
          <LangPicker mode={mode} onChange={chooseMode} />
          {mode === 'other' ? (
            <p className="trm-other">
              Copia tu entrada (o bájala), córrela con tu programa en el lenguaje que quieras y escribe abajo la respuesta. Solo se
              entrega el resultado: tu código no sale de tu computador.
            </p>
          ) : (
            <>
              <CodePane
                mode={lang}
                code={code}
                phase={phase}
                onChange={changeCode}
                onRun={() => runWith('input')}
                onStop={stop}
                onRestore={() => {
                  store.remove(draftKey(day.id, lang));
                  setCode(starterFor(lang));
                }}
                runKeyText="lo corre con tu entrada"
                actions={
                  <div className="prg-actions">
                    {busy ? (
                      <button className="btn primary" type="button" onClick={stop}>
                        Detener
                      </button>
                    ) : (
                      <>
                        <button className="btn ghost" type="button" onClick={() => runWith('example')}>
                          Probar con el ejemplo
                        </button>
                        <button className="btn primary" type="button" onClick={() => runWith('input')}>
                          Ejecutar con mi entrada
                        </button>
                      </>
                    )}
                    {phase === 'loading' && <span className="muted small">Cargando Python…</span>}
                    {phase === 'running' && <span className="muted small">Corriendo tu programa…</span>}
                  </div>
                }
              />
              <ConsolePane lines={lines} placeholder="Lo que imprima tu programa aparece aquí. La última línea se propone como respuesta." />
              {proposal !== null && (
                <div className="prg-actions">
                  <button
                    className="btn ghost"
                    type="button"
                    onClick={() => {
                      setAnswer(proposal);
                      setProblem(null);
                      answerRef.current?.focus();
                    }}
                  >
                    Usar «{proposal.length > 40 ? `${proposal.slice(0, 40)}…` : proposal}» como respuesta
                  </button>
                </div>
              )}
            </>
          )}

          <form className="card trm-answer" onSubmit={submit} noValidate>
            <label htmlFor={`${ids}-answer`}>Respuesta de la parte {part}</label>
            <div className="trm-answer-row">
              <input
                id={`${ids}-answer`}
                ref={answerRef}
                className="trm-answer-input"
                value={answer}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                inputMode="text"
                aria-describedby={problem ? `${ids}-problem` : undefined}
                aria-invalid={problem ? true : undefined}
                onChange={(e) => {
                  setAnswer(e.target.value);
                  setProblem(null);
                }}
              />
              <button className="btn primary" type="submit">
                Enviar respuesta
              </button>
            </div>
            {problem && (
              <p className="trm-problem" id={`${ids}-problem`} role="alert">
                {problem}
              </p>
            )}
            <p className="muted small">Cada respuesta equivocada quita una estrella; probar con el ejemplo no cuesta nada.</p>
          </form>
        </>
      )}

      <p className="sr-only" role="status">
        {announce}
      </p>
    </div>
  );
}

function Part({ n, source, solved, answer }: { n: 1 | 2; source: string; solved: boolean; answer: string | null }) {
  const ids = useId();
  return (
    <section className="trm-part" aria-labelledby={`${ids}-title`}>
      <h3 className="trm-part-title" id={`${ids}-title`}>
        Parte {n}
        {solved && (
          <>
            {' '}
            <span className="pill done">Resuelta</span>
          </>
        )}
      </h3>
      <Markdown source={source} syntax="plain" />
      {answer !== null && (
        <p className="trm-solved">
          Tu respuesta: <code className="inline-code">{answer}</code>
        </p>
      )}
    </section>
  );
}

function InputPanel({ input, day }: { input: string; day: number }) {
  const ids = useId();
  const [copied, setCopied] = useState('');
  const [open, setOpen] = useState(false);
  const lines = input.split('\n');
  const file = `entrada-${String(day).padStart(2, '0')}.txt`;
  const kb = new Blob([input]).size / 1024;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(input);
      setCopied('Copié tu entrada.');
    } catch {
      setCopied('No pude copiar: despliega la entrada, selecciónala y cópiala a mano.');
    }
  };

  const download = () => {
    if (typeof URL.createObjectURL !== 'function') return;
    const url = URL.createObjectURL(new Blob([`${input}\n`], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = file;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section className="trm-input" aria-labelledby={`${ids}-title`}>
      <h3 className="pane-title" id={`${ids}-title`}>
        Tu entrada
      </h3>
      <p className="muted small">
        {plural(lines.length, 'línea')}, {kb < 1 ? 'menos de 1 KB' : `${kb.toFixed(1).replace('.', ',')} KB`}. Es única de este dispositivo: la misma
        para las dos partes.
      </p>
      <details className="trm-input-all" onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>{lines.length > PREVIEW_LINES ? `Ver las ${lines.length} líneas` : 'Ver la entrada'}</summary>
        <pre className="trm-input-text" tabIndex={0} aria-label="Tu entrada completa">
          {input}
        </pre>
      </details>
      {!open && lines.length > PREVIEW_LINES && (
        <pre className="trm-input-text trm-input-preview" aria-hidden="true">
          {`${lines.slice(0, PREVIEW_LINES).join('\n')}\n…`}
        </pre>
      )}
      <div className="prg-actions">
        <button className="btn ghost small-btn" type="button" onClick={copy}>
          Copiar la entrada
        </button>
        <button className="btn ghost small-btn" type="button" onClick={download}>
          Descargar {file}
        </button>
      </div>
      <p className="sr-only" role="status">
        {copied}
      </p>
    </section>
  );
}
