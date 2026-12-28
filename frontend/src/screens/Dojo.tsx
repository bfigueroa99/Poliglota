// Práctica: el reto del día, el repaso (y repasar por adelantado), la práctica libre de cada pista, Vim libre (con la
// ronda contra el reloj, VimTimed.tsx), mecanografía libre (con las teclas débiles) y código (con la ronda de katas,
// KataTimed.tsx).

import { useId, useMemo, useState } from 'react';
import { allLevels, dayOf, isUnlocked, trackStats } from '../core/game';
import { loadKeyStats, loadTypingRecords, recordKeyStats, saveTypingRecords } from '../core/storage';
import type { TypingExercise, VimExercise } from '../core/types';
import {
  CODE_WORLD,
  MIN_KEY_SAMPLES,
  PRACTICE_MODE_LABELS,
  PRACTICE_MODES,
  RECORD_MIN_ACCURACY,
  RECORD_MIN_CHARS,
  recordAttempt,
  typingTexts,
  weakKeys,
  weakKeyText,
  type KeyStats,
  type PracticeMode,
  type RecordOutcome,
  type TypingRecord,
  type TypingRecords,
} from '../core/typing';
import { TypingChallenge } from '../exercises/TypingChallenge';
import { CodeLab } from '../practice/CodeLab';
import { TrackBadge } from '../ui/common';
import { Medal } from '../ui/Icons';
import { plural } from '../ui/plural';
import { VimChallenge, vimVerdict } from '../exercises/VimChallenge';
import { hrefFor, useFullTrack, useGame } from '../state';
import { Keycap } from '../ui/common';
import { Inline } from '../ui/Markdown';
import { MascotSays, useMascotLine } from '../ui/Mascot';
import { play } from '../ui/sound';
import { VimEditor } from '../vim/VimEditor';
import { DailyCard } from './DailyCard';
import { AHEAD_RULE } from './Sessions';
import { KataTimed } from './KataTimed';
import { VimTimed } from './VimTimed';

/** Desde cuántos caracteres un texto de la pista cuenta como largo para «al azar», por tipo de texto. */
const LONG_TEXT = { palabras: 60, codigo: 40 } as const;

/** La meta del texto de las teclas débiles: la misma que la de un texto propio. */
const WEAK_PRACTICE_WPM = 25;

const SANDBOX = `// Editor libre: aquí puedes probar cualquier comando.
fn main() {
    let lenguajes = vec!["vim", "rust", "python"];
    for l in &lenguajes {
        println!("Aprendiendo {}", l);
    }
}

Una línea de texto para practicar movimientos por palabras.
"Comillas", (paréntesis) y [corchetes] para los objetos de texto.`;

const CHEATSHEET: { title: string; rows: [string, string][] }[] = [
  { title: 'Moverse', rows: [['h j k l', 'izquierda, abajo, arriba, derecha'], ['w b e', 'palabra siguiente, anterior, final'], ['0 ^ $', 'inicio, primer carácter, final de línea'], ['gg G', 'primera y última línea'], ['f t F T', 'saltar a un carácter de la línea'], ['% { }', 'paréntesis pareja; párrafo anterior y siguiente'], ['H M L', 'primera, media y última línea que se ve'], ['Ctrl+o Ctrl+i', 'volver a donde estabas antes de saltar, y adelantar'], ['g; g,', 'ir a los cambios anteriores, y volver']] },
  { title: 'Insertar', rows: [['i a', 'antes y después del cursor'], ['I A', 'inicio y final de la línea'], ['o O', 'línea nueva abajo y arriba'], ['Esc', 'volver al modo normal']] },
  { title: 'Editar', rows: [['x r', 'borrar y reemplazar un carácter'], ['dd D', 'borrar línea, borrar hasta el final'], ['cc C', 'cambiar línea, cambiar hasta el final'], ['yy p P', 'copiar línea, pegar después y antes'], ['u Ctrl+r', 'deshacer y rehacer'], ['.', 'repetir el último cambio']] },
  { title: 'Operador + movimiento', rows: [['d c y', 'borrar, cambiar, copiar'], ['dw cw', 'una palabra'], ['d$ c0', 'hasta el final o el inicio'], ['d3w 3dd', 'con conteo'], ['> <', 'sangrar y quitar sangría']] },
  { title: 'Objetos de texto', rows: [['iw aw', 'palabra (sin y con espacio)'], ['i" a"', 'entre comillas'], ['i( a(', 'entre paréntesis'], ['i{ a{', 'entre llaves'], ['is as', 'oración'], ['ip ap', 'párrafo'], ['it at', 'entre etiquetas de HTML']] },
  { title: 'Visual, búsqueda y comandos', rows: [['v V Ctrl+v', 'seleccionar caracteres, líneas o un bloque'], ['/ ? n N', 'buscar y repetir'], ['* #', 'buscar la palabra del cursor'], [':s/a/b/g', 'reemplazar en la línea'], [':%s/a/b/g', 'reemplazar en todo el archivo'], ['&', 'repetir el último reemplazo en esta línea'], [':m0 :t.', 'mover la línea al principio, duplicarla'], ['qa … q @a', 'grabar y reproducir una macro']] },
];

type Tab = 'repaso' | 'pistas' | 'vim' | 'mecanografia' | 'codigo';

const TABS: { id: Tab; label: string }[] = [
  { id: 'repaso', label: 'Repaso' },
  { id: 'pistas', label: 'Por pista' },
  { id: 'vim', label: 'Vim libre' },
  { id: 'mecanografia', label: 'Mecanografía' },
  { id: 'codigo', label: 'Código' },
];

export function Dojo() {
  const { progress } = useGame();
  const today = dayOf(new Date());
  const due = Object.values(progress.review ?? {}).filter((it) => it.due <= today).length;
  const queued = Object.keys(progress.review ?? {}).length;
  const [tab, setTab] = useState<Tab>(due > 0 ? 'repaso' : 'pistas');

  return (
    <main className="page">
      <h1>Práctica</h1>
      <p className="muted">Lo que no se repasa se olvida. Aquí no hay vidas: equivócate sin miedo.</p>
      <DailyCard />
      <PuzzlesLink />
      <div className="tabs practice-tabs" role="tablist" aria-label="Tipo de práctica">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            className={tab === t.id ? 'tab active' : 'tab'}
            onClick={(e) => {
              setTab(t.id);
              // En el celular el riel de pestañas se desplaza de lado: la elegida queda entera a la vista.
              e.currentTarget.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
            }}
          >
            {t.label}
            {t.id === 'repaso' && due > 0 && <span className="tab-count">{due}</span>}
          </button>
        ))}
      </div>
      <section role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="practice-panel">
        {tab === 'repaso' && <ReviewPanel due={due} queued={queued} />}
        {tab === 'pistas' && <TracksPanel />}
        {tab === 'vim' && <VimPanel />}
        {tab === 'mecanografia' && <TypingPanel />}
        {tab === 'codigo' && <CodePanel />}
      </section>
    </main>
  );
}

/** Un enlace a la sección Puzzles: otra forma de practicar, también sin vidas. */
function PuzzlesLink() {
  return (
    <a className="card puzzles-link" href={hrefFor({ name: 'puzzles' })}>
      <Medal glyph="puzzle" kind="reto" size={44} />
      <span className="grow puzzles-link-text">
        <strong>Puzzles</strong>
        <span className="muted small">Laberintos de Vim, regex, Bash, katas con pruebas, acertijos de diciembre y más. Sin vidas.</span>
      </span>
      <span className="puzzles-link-go" aria-hidden="true">
        →
      </span>
    </a>
  );
}

function ReviewPanel({ due, queued }: { due: number; queued: number }) {
  const emptyLine = useMascotLine('repasoVacio', `practica|${dayOf(new Date())}`);
  return (
    <div className="card practice-card">
      <h2>Repaso del día</h2>
      {due > 0 ? (
        <>
          <p>
            Hoy {due === 1 ? 'toca' : 'tocan'} <strong>{plural(due, 'ejercicio')}</strong> de lo que te costó. Cada acierto lo
            aleja en el tiempo (1, 3, 7, 21 y 60 días); cada error lo trae de vuelta mañana.
          </p>
          <a className="btn primary big" href={hrefFor({ name: 'review' })}>Repasar ahora</a>
        </>
      ) : queued > 0 ? (
        <>
          <MascotSays mood="durmiendo" line={emptyLine} />
          <p className="muted">Nada para hoy. Tienes {plural(queued, 'ejercicio')} esperando su día.</p>
          <a className="btn ghost" href={hrefFor({ name: 'ahead' })}>Repasar por adelantado</a>
          <p className="muted small ahead-note">{AHEAD_RULE}</p>
        </>
      ) : (
        <>
          <MascotSays mood="durmiendo" line={emptyLine} />
          <p className="muted">
            Todavía no hay nada que repasar: lo que te cueste en un nivel (un error, pedir ayuda, ver la solución) aparece aquí al
            día siguiente.
          </p>
        </>
      )}
    </div>
  );
}

function TracksPanel() {
  const { progress, tracks } = useGame();
  return (
    <div className="practice-tracks">
      {tracks.map((t) => {
        const s = trackStats(progress, t);
        return (
          <div key={t.id} className="card practice-track">
            <TrackBadge track={t} size={40} />
            <span className="grow">
              <strong>{t.name}</strong>
              <br />
              <span className="muted small">{s.done > 0 ? `${plural(s.done, 'nivel', 'niveles')} para practicar` : 'Termina un nivel para practicarlo aquí'}</span>
            </span>
            {s.done > 0 ? (
              <a className="btn ghost" href={hrefFor({ name: 'practice', trackId: t.id })}>Practicar<span className="sr-only"> {t.name}</span></a>
            ) : (
              <a className="btn ghost" href={hrefFor({ name: 'track', trackId: t.id })}>Empezar<span className="sr-only"> {t.name}</span></a>
            )}
          </div>
        );
      })}
    </div>
  );
}

function CodePanel() {
  // Durante la ronda, la zona de código se esconde sin desmontarse: lo escrito sigue ahí al volver.
  const [racing, setRacing] = useState(false);
  return (
    <div className="dojo-main">
      <div className="card practice-card" hidden={racing}>
        <CodeLab />
      </div>
      <KataTimed onRunning={setRacing} />
    </div>
  );
}

function VimPanel() {
  const [reset, setReset] = useState(0);
  // Durante una ronda contra el reloj, el editor libre y el reto al azar se esconden (sin desmontarse: lo escrito sigue
  // ahí al volver) y el reto queda arriba, a la vista en el celular.
  const [racing, setRacing] = useState(false);
  return (
    <div className="dojo">
      <div className="dojo-main">
        <section className="card dojo-editor" hidden={racing}>
          <div className="pane-title">
            Editor libre
            <button className="link-btn" type="button" onClick={() => setReset((r) => r + 1)}>Reiniciar</button>
          </div>
          <VimEditor start={SANDBOX} resetToken={reset} label="Editor Vim de práctica libre" />
        </section>

        {/* El reto al azar, junto al editor: al final de la guía quedaba 1.300 px más abajo. */}
        <div hidden={racing}>
          <RandomChallenge />
        </div>

        <VimTimed onRunning={setRacing} />
      </div>

      {/* En la computadora la guía se desplaza sola (styles.css, .cheatsheet): con tabIndex también se recorre con
          las flechas del teclado, que no tiene otra forma de llegar a lo que queda abajo. */}
      <aside className="card cheatsheet" aria-label="Guía rápida de Vim" tabIndex={0}>
        {CHEATSHEET.map((g) => (
          <div key={g.title} className="cheat-group">
            <h2>{g.title}</h2>
            <dl>
              {g.rows.map(([k, d]) => (
                <div key={k} className="cheat-row">
                  <dt>{k.split(' ').map((x, i) => <Keycap key={i} k={x} />)}</dt>
                  <dd>{d}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </aside>
    </div>
  );
}

/** Un reto de Vim de los niveles ya abiertos, elegido al azar. */
function RandomChallenge() {
  const { progress } = useGame();
  const [challenge, setChallenge] = useState<{ ex: VimExercise; n: number } | null>(null);
  const [solved, setSolved] = useState<number | null>(null);
  const vim = useFullTrack('vim');

  const pool = useMemo(() => {
    if (!vim) return [];
    return allLevels(vim)
      .filter((l) => isUnlocked(progress, vim, l.id))
      .flatMap((l) => l.exercises.filter((e): e is VimExercise => e.kind === 'vim'));
  }, [vim, progress]);

  const randomChallenge = () => {
    if (pool.length === 0) return;
    let ex = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && ex === challenge?.ex) ex = pool[(pool.indexOf(ex) + 1) % pool.length];
    setChallenge((c) => ({ ex, n: (c?.n ?? 0) + 1 }));
    setSolved(null);
  };

  return (
    <section className="card dojo-random">
      <div className="pane-title">
        Reto al azar
        <button className="btn primary" type="button" onClick={randomChallenge} disabled={pool.length === 0}>
          {challenge ? 'Otro reto' : 'Dame un reto'}
        </button>
      </div>
      {pool.length === 0 && <p className="muted">Abre niveles de la pista de Vim para tener retos aquí.</p>}
      {challenge && (
        <div key={challenge.n}>
          <h2 className="prompt"><Inline text={challenge.ex.prompt} /></h2>
          <VimChallenge
            ex={challenge.ex}
            locked={solved !== null}
            showSolution={solved !== null}
            onSolved={({ keys }) => {
              play('good');
              setSolved(keys);
            }}
          />
          {solved !== null && (
            <p className="banner goal">{vimVerdict(solved, challenge.ex, false)}</p>
          )}
        </div>
      )}
    </section>
  );
}

const pct = (x: number) => `${Math.round(x * 100)} %`;
const mark = (r: TypingRecord) => `${r.wpm} PPM con ${pct(r.accuracy)} de precisión`;

/** Qué pasó con la marca al terminar un texto, dicho en una frase. */
function recordLine(mode: PracticeMode, o: RecordOutcome): string {
  const name = PRACTICE_MODE_LABELS[mode];
  switch (o.kind) {
    case 'first':
      return `Primera marca en ${name}: ${mark(o.record)}.`;
    case 'beaten':
      return `¡Nueva marca en ${name}! ${mark(o.record)} (antes, ${o.previous.wpm} PPM con ${pct(o.previous.accuracy)}).`;
    case 'kept':
      return `Esta vez, ${mark(o.attempt)}. Tu marca en ${name} sigue en ${o.record.wpm} PPM con ${pct(o.record.accuracy)}.`;
    case 'inaccurate':
      return `Esta vez, ${mark(o.attempt)}: la marca cuenta desde ${pct(RECORD_MIN_ACCURACY)} de precisión.`;
    case 'short':
      return `Este texto es muy corto para una marca: cuenta desde ${RECORD_MIN_CHARS} caracteres.`;
  }
}

function TypingPanel() {
  const typing = useFullTrack('mecanografia');
  const [n, setN] = useState(0);
  const [custom, setCustom] = useState('');
  // El texto en juego, su tipo (cada uno con su marca) y, si es la práctica de teclas débiles, cuáles marcar.
  const [current, setCurrent] = useState<{ ex: TypingExercise; mode: PracticeMode; weak?: string[] } | null>(null);
  const [done, setDone] = useState(false);
  const [keyStats, setKeyStats] = useState<KeyStats>(loadKeyStats);
  const [records, setRecords] = useState<TypingRecords>(loadTypingRecords);
  const [outcome, setOutcome] = useState<RecordOutcome | null>(null);
  const recordsId = useId();
  const [note, setNote] = useState('');
  const weak = useMemo(() => weakKeys(keyStats), [keyStats]);
  const weakId = useId();

  // Los textos de la pista, separados en prosa y código: cada uno tiene su marca.
  const pools = useMemo(() => {
    const of = (code: boolean) =>
      (typing?.worlds ?? [])
        .filter((w) => (w.id === CODE_WORLD) === code)
        .flatMap((w) => w.levels.flatMap((l) => l.exercises.filter((e): e is TypingExercise => e.kind === 'typing')));
    return { palabras: of(false), codigo: of(true) };
  }, [typing]);
  const texts = useMemo(() => (typing ? typingTexts(typing) : []), [typing]);

  const start = (ex: TypingExercise, mode: PracticeMode, weakKeysToMark?: string[]) => {
    setCurrent({ ex, mode, weak: weakKeysToMark });
    setDone(false);
    setOutcome(null);
    setN((k) => k + 1);
  };
  /** Un texto con palabras de la pista que tienen las teclas débiles (core/typing.ts, weakKeyText). */
  const practiceWeak = () => {
    const keys = weak.map((w) => w.key);
    const text = weakKeyText(keys, texts, Math.floor(Math.random() * 2 ** 31));
    if (!text) {
      setNote('No encontré palabras con esas teclas en los textos de la pista. Prueba con un texto propio que las tenga.');
      return;
    }
    setNote('');
    start({ kind: 'typing', prompt: 'Tus teclas débiles', explain: '', text, targetWpm: WEAK_PRACTICE_WPM }, 'debiles', keys);
  };
  const random = (mode: 'palabras' | 'codigo') => {
    // Los textos más largos de la pista, que son los que entrenan el ritmo. El código es más corto: con 60 caracteres
    // quedaban 2 textos de 35, y con 40 quedan 12.
    const pool = pools[mode];
    const long = pool.filter((e) => e.text.length >= LONG_TEXT[mode]);
    const list = long.length ? long : pool;
    if (list.length) start(list[Math.floor(Math.random() * list.length)], mode);
  };
  const fromCustom = () => {
    const text = custom.replace(/\t/g, '    ').replace(/[ ]+\n/g, '\n').trim().slice(0, 400);
    if (text) start({ kind: 'typing', prompt: 'Tu texto', explain: '', text, targetWpm: 25 }, 'propio');
  };
  /** Otro texto del mismo tipo; el propio se vuelve a escribir. */
  const again = () => {
    if (!current) return;
    if (current.mode === 'debiles') practiceWeak();
    else if (current.mode === 'propio') start(current.ex, 'propio');
    else random(current.mode);
  };

  return (
    <div className="card practice-card">
      <h2>Mecanografía libre</h2>
      <div className="weak-keys">
        <h3 id={weakId}>Tus teclas débiles</h3>
        {weak.length === 0 ? (
          <p className="muted small">Escribe un poco más para saber cuáles te cuestan: cada tecla necesita al menos {MIN_KEY_SAMPLES} pulsaciones.</p>
        ) : (
          <>
            <p className="muted small">Las que más te cuestan, por errores y lentitud, de lo que escribiste en este dispositivo.</p>
            <ul className="weak-list" aria-labelledby={weakId}>
              {weak.map((w) => (
                <li key={w.key}>
                  <kbd className="weak-key">{w.key}</kbd>: {pct(w.errorRate)} de errores
                  {w.meanMs !== null && ` · ${Math.round(w.meanMs)} ms en promedio`}
                </li>
              ))}
            </ul>
            <button className="btn primary" type="button" onClick={practiceWeak} disabled={texts.length === 0}>Practicar estas teclas</button>
            {note && <p className="muted small" role="status">{note}</p>}
          </>
        )}
      </div>
      <div className="typing-records">
        <h3 id={recordsId}>Tus marcas</h3>
        <p className="muted small">
          La mejor velocidad de cada tipo de texto, en este dispositivo. Cuenta con al menos {pct(RECORD_MIN_ACCURACY)} de precisión.
        </p>
        <ul className="records-list" aria-labelledby={recordsId}>
          {PRACTICE_MODES.map((m) => {
            const r = records[m];
            return (
              <li key={m}>
                {PRACTICE_MODE_LABELS[m]}: {r ? `${r.wpm} PPM · ${pct(r.accuracy)}` : <span className="muted">sin marca todavía</span>}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="typing-practice-actions">
        <button className="btn primary" type="button" onClick={() => random('palabras')} disabled={pools.palabras.length === 0}>Un texto al azar</button>
        <button className="btn primary" type="button" onClick={() => random('codigo')} disabled={pools.codigo.length === 0}>Código al azar</button>
        <span className="muted small">o pega el tuyo (hasta 400 caracteres):</span>
      </div>
      <div className="typing-custom">
        <label htmlFor="texto-propio" className="sr-only">Tu texto para escribir</label>
        <textarea id="texto-propio" value={custom} onChange={(e) => setCustom(e.target.value)} rows={3} maxLength={600} placeholder="Pega aquí un texto o un fragmento de código" />
        <button className="btn ghost" type="button" onClick={fromCustom} disabled={!custom.trim()}>Usar mi texto</button>
      </div>
      {current && (
        <div key={n} className="typing-practice">
          <TypingChallenge
            ex={current.ex}
            locked={done}
            weak={current.weak}
            onSolved={(stats, keys) => {
              setDone(true);
              // Lo escrito suma a las teclas débiles de este dispositivo, y la lista de arriba se pone al día.
              setKeyStats(recordKeyStats(keys));
              // La marca se lee de lo guardado: otra pestaña pudo haberla movido.
              const stored = loadTypingRecords();
              const next = recordAttempt(stored, current.mode, stats, current.ex.text.length);
              if (next.records !== stored) saveTypingRecords(next.records);
              setRecords(next.records);
              setOutcome(next.outcome);
              play(next.outcome.kind === 'beaten' ? 'win' : 'good');
            }}
          />
          {/* La región de la marca existe desde que empieza el texto: al terminar, el campo se bloquea y el foco se
              pierde, y un lector de pantalla solo anuncia lo que cambia dentro de una región que ya estaba. */}
          <div className={done ? 'banner goal typing-done' : undefined}>
            <p role="status" aria-label="Tu marca" className={outcome?.kind === 'beaten' ? 'record-new' : undefined}>
              {outcome && (outcome.kind === 'beaten' ? <strong>{recordLine(current.mode, outcome)}</strong> : recordLine(current.mode, outcome))}
            </p>
            {done && (
              <p>
                ¡Listo!{' '}
                <button className="link-btn" type="button" onClick={again}>
                  {current.mode === 'debiles' ? 'Otra práctica' : current.mode === 'propio' ? 'Escribirlo otra vez' : 'Otro texto'}
                </button>
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
