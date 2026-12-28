// Lo común de las pantallas de los juegos de programar (el Invernadero, la Fábrica): elegir el lenguaje, el borrador
// que se guarda en cada tecla, correr el programa en el worker, el reloj de la reproducción con su pausa y su paso,
// la consola, el panel del puente para otros lenguajes y la tabla de órdenes. Cada juego pone su mundo: cómo se
// prepara la reproducción con lo que devolvió el programa, qué es un paso y cómo se cuenta el final.

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { SyntaxId } from '../../core/types';
import { CodeBlock } from '../../ui/Code';
import { Inline } from '../../ui/Markdown';
import type { StarterId } from '../invernadero/starters';
import { CodeEditor } from './CodeEditor';
import type { GameId, Outcomes } from './games';
import type { Lang } from './run';
import { startRun, type RunHandle } from './runner-client';
import './programa.css';

export type Mode = Lang | 'other';

export const MODES: { id: Mode; name: string }[] = [
  { id: 'javascript', name: 'JavaScript' },
  { id: 'typescript', name: 'TypeScript' },
  { id: 'python', name: 'Python' },
  { id: 'other', name: 'Otro lenguaje' },
];

export type Speed = 'slow' | 'normal' | 'fast' | 'instant';
export const SPEEDS: { id: Speed; name: string; ms: number }[] = [
  { id: 'slow', name: 'Lenta', ms: 350 },
  { id: 'normal', name: 'Normal', ms: 120 },
  { id: 'fast', name: 'Rápida', ms: 30 },
  { id: 'instant', name: 'Al instante', ms: 0 },
];

export type Phase = 'idle' | 'loading' | 'running' | 'playing' | 'paused' | 'done';

export interface ConsoleLine {
  kind: 'out' | 'err' | 'note' | 'good' | 'bad';
  text: string;
}

/** Lo que dice la consola mientras Python se carga. */
export const LOADING_PYTHON = 'Cargando Python (unos 12 MB la primera vez; después queda en tu navegador)…';

const STARTER_SYNTAX: Record<StarterId, SyntaxId> = {
  python: 'python',
  javascript: 'javascript',
  typescript: 'typescript',
  rust: 'rust',
  go: 'go',
  c: 'c',
  bash: 'bash',
  ruby: 'plain',
};

// ── Lo que se guarda en este navegador (una comodidad, no progreso) ──────────
export const store = {
  get(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Sin almacenamiento (navegación privada): el borrador vive mientras la página esté abierta.
    }
  },
  remove(key: string) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Igual que arriba.
    }
  },
};

const isMode = (v: string | null): v is Mode => MODES.some((m) => m.id === v);

/** Lo que cada juego le dice a la pantalla común. Se lee siempre lo último (una ref), así puede cambiar entre vueltas. */
export interface GameHooks<G extends GameId> {
  /** Prepara el mundo para reproducir lo que devolvió el programa; devuelve si hay algo que reproducir. */
  load(outcome: Outcomes[G], say: (line: ConsoleLine) => void): boolean;
  /** Avanza un paso de la reproducción; devuelve false si ya no quedan. */
  step(say: (line: ConsoleLine) => void): boolean;
  /** Cuenta cómo terminó: la línea de la consola, lo que oye un lector de pantalla y, si ganó, avisa. */
  finish(): { line: ConsoleLine; announce: string } | null;
  /** Vuelve el mundo al comienzo, sin reproducción. */
  reset(): void;
}

export function useProgramGame<G extends GameId>(game: G, puzzleId: string, starterFor: (lang: Lang) => string, hooks: GameHooks<G>) {
  const langKey = `poliglota.${game}.lang`;
  const draftKey = (lang: Lang) => `poliglota.${game}.${puzzleId}.${lang}`;
  const [mode, setMode] = useState<Mode>(() => {
    const saved = store.get(langKey);
    return isMode(saved) ? saved : 'javascript';
  });
  const lang: Lang = mode === 'other' ? 'javascript' : mode;
  const [code, setCode] = useState(() => store.get(draftKey(lang)) ?? starterFor(lang));
  const [phase, setPhase] = useState<Phase>('idle');
  const [lines, setLines] = useState<ConsoleLine[]>([]);
  const [speed, setSpeed] = useState<Speed>('normal');
  const [announce, setAnnounce] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [, setFrame] = useState(0);
  const run = useRef<RunHandle | null>(null);
  // Lo último de cada juego, para las funciones que se llaman después (el reloj, el final de una corrida).
  const latest = useRef(hooks);
  useLayoutEffect(() => {
    latest.current = hooks;
  });

  const redraw = () => setFrame((f) => f + 1);
  const say = (line: ConsoleLine) => setLines((ls) => [...ls, line]);

  useEffect(
    () => () => {
      run.current?.cancel();
    },
    [],
  );

  const chooseMode = (next: Mode) => {
    setMode(next);
    store.set(langKey, next);
    if (next !== 'other') setCode(store.get(draftKey(next)) ?? starterFor(next));
  };

  const changeCode = (value: string) => {
    setCode(value);
    // Se guarda en cada cambio: un borrador no se pierde nunca (una queja que se repite en el género).
    store.set(draftKey(lang), value);
  };

  const restoreStarter = () => {
    store.remove(draftKey(lang));
    setCode(starterFor(lang));
  };

  const finish = () => {
    setPhase('done');
    const end = latest.current.finish();
    if (!end) return;
    say(end.line);
    setAnnounce(end.announce);
  };

  const stepOnce = (): boolean => latest.current.step(say);

  // El reloj de la reproducción: un paso por vuelta, o todos de una vez «al instante».
  useEffect(() => {
    if (phase !== 'playing') return;
    const ms = SPEEDS.find((s) => s.id === speed)!.ms;
    if (ms === 0) {
      while (stepOnce());
      redraw();
      finish();
      return;
    }
    const t = window.setTimeout(() => {
      const more = stepOnce();
      redraw();
      if (!more) finish();
    }, ms);
    return () => window.clearTimeout(t);
  });

  const resetWorld = () => {
    latest.current.reset();
    setLoaded(false);
    redraw();
  };

  /** Empieza a reproducir lo que ya preparó `load` (o la lectura de un código pegado). */
  const startPlayback = (more: boolean) => {
    setLoaded(true);
    redraw();
    if (more) setPhase('playing');
    else finish();
  };

  const runProgram = () => {
    if (mode === 'other' || phase === 'running' || phase === 'loading') return;
    run.current?.cancel();
    resetWorld();
    setLines([]);
    setAnnounce('');
    setPhase('running');
    run.current = startRun(game, puzzleId, lang, code, {
      loading: () => {
        setPhase('loading');
        say({ kind: 'note', text: LOADING_PYTHON });
      },
      done: (outcome) => {
        run.current = null;
        setLines((ls) => ls.filter((l) => l.kind !== 'note'));
        startPlayback(latest.current.load(outcome, say));
      },
      failed: (message) => {
        run.current = null;
        say({ kind: 'bad', text: message });
        setAnnounce(message);
        setPhase('idle');
      },
    });
  };

  const stopProgram = () => {
    run.current?.cancel();
    run.current = null;
    say({ kind: 'note', text: 'Detuviste el programa.' });
    setPhase('idle');
  };

  /** Para el código pegado de «Otro lenguaje»: corta lo que hubiera y deja la consola con una línea. */
  const beginReplay = (first: ConsoleLine) => {
    run.current?.cancel();
    run.current = null;
    setLines([first]);
    setAnnounce('');
  };

  const controls = {
    phase,
    loaded,
    speed,
    setSpeed,
    pause: () => setPhase('paused'),
    resume: () => setPhase('playing'),
    step: () => {
      setPhase('paused');
      const more = stepOnce();
      redraw();
      if (!more) finish();
    },
    toEnd: () => {
      while (stepOnce());
      redraw();
      finish();
    },
    reset: () => {
      resetWorld();
      setPhase('idle');
    },
  };

  return { mode, lang, code, chooseMode, changeCode, restoreStarter, phase, lines, say, announce, runProgram, stopProgram, startPlayback, beginReplay, controls };
}

export type PlaybackControls = ReturnType<typeof useProgramGame>['controls'];

// ── Piezas de la pantalla ────────────────────────────────────────────────────

/** La historia, los datos del puzzle en fichas y la pista. */
export function Brief({ story, facts, tip }: { story: string; facts: { label: string; value: ReactNode }[]; tip: string }) {
  return (
    <>
      <p className="prg-story">{story}</p>
      <ul className="prg-brief" aria-label="El puzzle">
        {facts.map((f) => (
          <li key={f.label}>
            <span className="prg-brief-k">{f.label}</span> {f.value}
          </li>
        ))}
      </ul>
      <p className="prg-tip">
        <Inline text={tip} />
      </p>
    </>
  );
}

/** «Nuevo»: las órdenes en código y lo demás en palabras. */
export function freshList(fresh: string[], isCommand: (name: string) => boolean): ReactNode {
  return fresh.map((f, i) => (
    <span key={f}>
      {i > 0 && ', '}
      {isCommand(f) ? <code className="inline-code">{f}</code> : f}
    </span>
  ));
}

export function PlaybackBar({ controls, busy, resetLabel }: { controls: PlaybackControls; busy: boolean; resetLabel: string }) {
  const { phase, loaded } = controls;
  const live = loaded && (phase === 'paused' || phase === 'playing');
  return (
    <div className="prg-playback" role="group" aria-label="Reproducción">
      {phase === 'playing' ? (
        <button className="btn ghost small-btn" type="button" onClick={controls.pause}>
          Pausa
        </button>
      ) : (
        <button className="btn ghost small-btn" type="button" disabled={!loaded || phase !== 'paused'} onClick={controls.resume}>
          Seguir
        </button>
      )}
      <button className="btn ghost small-btn" type="button" disabled={!live} onClick={controls.step}>
        Un paso
      </button>
      <button className="btn ghost small-btn" type="button" disabled={!live} onClick={controls.toEnd}>
        Al final
      </button>
      <button className="btn ghost small-btn" type="button" disabled={busy} onClick={controls.reset}>
        {resetLabel}
      </button>
      <label className="prg-speed">
        Velocidad{' '}
        <select value={controls.speed} onChange={(e) => controls.setSpeed(e.target.value as Speed)}>
          {SPEEDS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export function LangPicker({ mode, onChange, modes = MODES }: { mode: Mode; onChange: (mode: Mode) => void; modes?: readonly { id: Mode; name: string }[] }) {
  const ids = useId();
  return (
    <fieldset className="prg-langs">
      <legend>Lenguaje</legend>
      {modes.map((m) => (
        <label key={m.id} className={mode === m.id ? 'prg-lang is-on' : 'prg-lang'}>
          <input type="radio" name={`${ids}-lang`} value={m.id} checked={mode === m.id} onChange={() => onChange(m.id)} />
          {m.name}
        </label>
      ))}
    </fieldset>
  );
}

export function CodePane(props: {
  mode: Lang;
  code: string;
  phase: Phase;
  onChange: (code: string) => void;
  onRun: () => void;
  onStop: () => void;
  onRestore: () => void;
  /** El título del editor: «Tu programa» si no se dice otra cosa. */
  title?: string;
  /** Lo que hace Ctrl+Enter, para la ayuda bajo el editor: «corre el programa» si no se dice otra cosa. */
  runKeyText?: string;
  /** Cómo se llama el lenguaje y qué se dice de él bajo el editor, si no es lo de los juegos (los talleres revisan tipos). */
  language?: { name: string; note: string };
  /** Los botones de abajo, si no son Ejecutar y Detener (el Banco de pruebas tiene Probar y Enviar). */
  actions?: ReactNode;
}) {
  const ids = useId();
  const { mode, phase } = props;
  const busy = phase === 'running' || phase === 'loading';
  return (
    <div className="prg-code">
      <div className="prg-code-head">
        <label className="pane-title" htmlFor={`${ids}-code`}>
          {props.title ?? 'Tu programa'} · {props.language?.name ?? MODES.find((m) => m.id === mode)!.name}
        </label>
        <button className="btn ghost small-btn" type="button" onClick={props.onRestore}>
          Volver al inicial
        </button>
      </div>
      <CodeEditor id={`${ids}-code`} value={props.code} onChange={props.onChange} onRun={props.onRun} indent={mode === 'python' ? 4 : 2} describedBy={`${ids}-keys`} />
      <p className="muted small prg-keys" id={`${ids}-keys`}>
        Ctrl+Enter {props.runKeyText ?? 'corre el programa'}. Tab indenta; Esc y después Tab sale del editor.
        {props.language ? props.language.note && ` ${props.language.note}` : mode === 'typescript' && ' Los tipos se quitan antes de correr: no se revisan.'}
      </p>
      {props.actions ?? (
      <div className="prg-actions">
        {busy ? (
          <button className="btn primary" type="button" onClick={props.onStop}>
            Detener
          </button>
        ) : (
          <button className="btn primary" type="button" onClick={props.onRun}>
            Ejecutar
          </button>
        )}
        {phase === 'loading' && <span className="muted small">Cargando Python…</span>}
        {phase === 'running' && <span className="muted small">Corriendo tu programa…</span>}
      </div>
      )}
    </div>
  );
}

export function ConsolePane({ lines, placeholder }: { lines: ConsoleLine[]; placeholder: string }) {
  const ids = useId();
  return (
    <section className="prg-console-wrap" aria-labelledby={`${ids}-console`}>
      <h3 className="pane-title" id={`${ids}-console`}>
        Consola
      </h3>
      <pre className="prg-console" tabIndex={0}>
        {lines.length === 0 ? (
          <span className="muted">{placeholder}</span>
        ) : (
          lines.map((l, i) => (
            <span key={i} className={`prg-line is-${l.kind}`}>
              {l.text}
              {'\n'}
            </span>
          ))
        )}
      </pre>
    </section>
  );
}

export interface CommandRow {
  name: string;
  js: string;
  py: string;
  line: string;
  /** Qué hace y qué devuelve, en mini-markdown. */
  does: string;
  /** Lo que cuesta: «1», «gratis», «4»… */
  price: string;
}

export function CommandsTable(props: { title: string; mode: Mode; rows: readonly CommandRow[]; fresh: string[]; priceHeader: string; protocol: ReactNode }) {
  const { mode } = props;
  const column = mode === 'python' ? 'py' : mode === 'other' ? 'line' : 'js';
  const heading = mode === 'other' ? 'Línea del protocolo' : mode === 'python' ? 'En Python' : 'En JavaScript y TypeScript';
  return (
    <details className="prg-commands">
      <summary>{props.title}</summary>
      {mode === 'other' && <p className="small">{props.protocol}</p>}
      <div className="prg-table-wrap">
        <table className="prg-table">
          <thead>
            <tr>
              <th scope="col">{heading}</th>
              <th scope="col">Qué hace</th>
              <th scope="col">{props.priceHeader}</th>
            </tr>
          </thead>
          <tbody>
            {props.rows.map((c) => (
              <tr key={c.name}>
                <th scope="row">
                  <code className="inline-code">{c[column]}</code>
                  {props.fresh.includes(c.name) && <span className="pill prg-new">nuevo</span>}
                </th>
                <td>
                  <Inline text={c.does} />
                </td>
                <td>{c.price}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export interface StarterFile {
  id: StarterId;
  name: string;
  file: string;
  build?: string;
  run: string;
  code: string;
}

export function BridgePanel(props: {
  puzzleId: string;
  bridgeFile: string;
  prefix: string;
  /** Qué hace el puente en este juego, en una o dos oraciones. */
  explain: string;
  commandsTitle: string;
  starters: readonly StarterFile[];
  onReplay: (code: string) => string | null;
}) {
  const ids = useId();
  const { starters, bridgeFile, puzzleId, prefix } = props;
  const [starterId, setStarterId] = useState<StarterId>('python');
  const [pasted, setPasted] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState('');
  const starter = starters.find((s) => s.id === starterId)!;
  const command = useMemo(() => [starter.build, `node ${bridgeFile} ${puzzleId} -- ${starter.run}`].filter(Boolean).join('\n'), [starter, bridgeFile, puzzleId]);

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(`Copié ${what}.`);
    } catch {
      setCopied('No pude copiar: selecciónalo y cópialo a mano.');
    }
  };

  const download = () => {
    if (typeof URL.createObjectURL !== 'function') return;
    const url = URL.createObjectURL(new Blob([starter.code], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = starter.file;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const submit = (text: string) => setProblem(props.onReplay(text));

  return (
    <section className="prg-bridge" aria-labelledby={`${ids}-title`}>
      <h3 id={`${ids}-title`}>Cualquier lenguaje, en tu computador</h3>
      <p className="small">{props.explain}</p>
      <ol className="prg-steps">
        <li>
          <p>Descarga el puente. Necesita Node 18 o más nuevo.</p>
          <a className="btn ghost" href={bridgeFile} download>
            Descargar {bridgeFile}
          </a>
        </li>
        <li>
          <label htmlFor={`${ids}-starter`}>Toma un iniciador, con la biblioteca para tu lenguaje:</label>{' '}
          <select id={`${ids}-starter`} value={starterId} onChange={(e) => setStarterId(e.target.value as StarterId)}>
            {starters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <p className="muted small">¿Otro lenguaje? Cualquiera sirve: escribe una orden por línea y lee la respuesta (ver «{props.commandsTitle}»).</p>
          <div className="prg-starter">
            <CodeBlock code={starter.code} syntax={STARTER_SYNTAX[starter.id]} />
          </div>
          <div className="prg-actions">
            <button className="btn ghost small-btn" type="button" onClick={() => copy(starter.code, starter.file)}>
              Copiar {starter.file}
            </button>
            <button className="btn ghost small-btn" type="button" onClick={download}>
              Descargar {starter.file}
            </button>
          </div>
        </li>
        <li>
          <p>Córrelo en la misma carpeta:</p>
          <CodeBlock code={command} syntax="bash" />
          <button className="btn ghost small-btn" type="button" onClick={() => copy(command, 'el comando')}>
            Copiar el comando
          </button>
        </li>
        <li>
          <label htmlFor={`${ids}-replay`}>Pega el código que imprimió el puente (empieza con «{prefix}.»):</label>
          <textarea
            id={`${ids}-replay`}
            className="prg-replay"
            value={pasted}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            placeholder={`${prefix}.${puzzleId}.…`}
            onChange={(e) => {
              setPasted(e.target.value);
              setProblem(null);
            }}
          />
          <div className="prg-actions">
            <button className="btn primary" type="button" disabled={!pasted.trim()} onClick={() => submit(pasted)}>
              Reproducir
            </button>
            <label className="btn ghost small-btn prg-file">
              Subir el archivo
              <input
                type="file"
                accept=".txt,text/plain"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  e.target.value = '';
                  // Un código de verdad pesa unos KB; algo mucho más grande no es un código del puente.
                  if (file.size > 2_000_000) {
                    setProblem('Ese archivo es demasiado grande para ser un código del puente.');
                    return;
                  }
                  const text = await file.text();
                  setPasted(text.trim());
                  submit(text);
                }}
              />
            </label>
          </div>
          {problem && (
            <p className="prg-problem" role="alert">
              {problem}
            </p>
          )}
        </li>
      </ol>
      <p className="sr-only" role="status">
        {copied}
      </p>
    </section>
  );
}
