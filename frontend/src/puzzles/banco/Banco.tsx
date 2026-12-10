// El Banco de pruebas en pantalla: el enunciado con sus ejemplos y restricciones, el editor con su lenguaje, «Probar»
// (solo los ejemplos, no cuenta) y «Enviar» (los ejemplos, las pruebas ocultas y, si la kata la tiene, la prueba
// grande con su propio tope de tiempo). Al resolverla se abren las soluciones de referencia y los comentarios del
// banco. Lo común con los otros juegos de programar (el selector de lenguaje, el editor, la consola) viene de
// codigo/Programa.tsx.

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useGame } from '../../state';
import { CodeBlock } from '../../ui/Code';
import { Inline, Markdown } from '../../ui/Markdown';
import { CodePane, ConsolePane, LangPicker, store, type ConsoleLine, type Mode } from '../codigo/Programa';
import type { Lang } from '../codigo/run';
import { startRun, type RunHandle } from '../codigo/runner-client';
import type { PuzzleProps } from '../types';
import { analyze, type Comment } from './analyzer';
import { expectedFor, type Batch, type CaseReport, type JudgeOutcome } from './judge';
import { kataResult, LANG_NAMES, LANGS, OUTCOME_NAMES, rememberLang, rememberSubmission, solvedLangs, submissionsOf, type Attempt, type Submission } from './rules';
import { starterFor } from './starters';
import type { KataDef } from './types';
import { showCall, showValue } from './values';
import { countsAsFailed, verdictOf, verdictText, type Verdict } from './verdict';
import './banco.css';

/** El tope de la prueba grande, sin contar lo que tarda en cargar Python. Una solución rápida tarda décimas. */
export const BIG_LIMIT_MS = 4000;

const LANG_MODES = LANGS.map((id) => ({ id: id as Mode, name: LANG_NAMES[id] }));
const LANG_KEY = 'poliglota.banco.lang';
const draftKey = (kataId: string, lang: Lang) => `poliglota.banco.${kataId}.${lang}`;
const isLang = (v: string | null): v is Lang => (LANGS as readonly string[]).includes(v ?? '');

/** Lo que muestra el panel de resultados después de una tanda. */
interface Report {
  batch: Batch;
  verdict: Verdict;
  cases: CaseReport[];
  /** Si esta tanda resolvió la kata. */
  solved: boolean;
}

export function Banco(props: PuzzleProps<KataDef>) {
  // Otra kata empieza de cero: el editor, la consola y los resultados.
  return <Kata key={props.puzzle.id} {...props} />;
}

function Kata({ puzzle: kata, onSolved }: PuzzleProps<KataDef>) {
  const ids = useId();
  // Resuelta en otra visita (en cualquier dispositivo): las soluciones quedan abiertas, sin la advertencia.
  const { progress } = useGame();
  const [solvedBefore] = useState(() => Boolean(progress.puzzles?.[`banco/${kata.id}`]));
  const [lang, setLang] = useState<Lang>(() => {
    const saved = store.get(LANG_KEY);
    return isLang(saved) ? saved : 'javascript';
  });
  const [code, setCode] = useState(() => store.get(draftKey(kata.id, lang)) ?? starterFor(kata, lang));
  const [phase, setPhase] = useState<'idle' | 'loading' | 'running'>('idle');
  const [running, setRunning] = useState<Batch | null>(null);
  const [lines, setLines] = useState<ConsoleLine[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [announce, setAnnounce] = useState('');
  const [solvedIn, setSolvedIn] = useState<Lang[]>(() => solvedLangs(kata.id));
  const [solvedHere, setSolvedHere] = useState(false);
  const [history, setHistory] = useState<Submission[]>(() => submissionsOf(kata.id));
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [asking, setAsking] = useState(false);
  // Los envíos fallidos de esta vuelta: se leen al terminar una corrida, que puede llegar después de varios renders.
  const attempt = useRef<Attempt>({ failed: 0, revealed: false });
  const run = useRef<RunHandle | null>(null);

  useEffect(
    () => () => {
      run.current?.cancel();
    },
    [],
  );

  const chooseLang = (next: Mode) => {
    if (next === 'other' || next === lang) return;
    setLang(next);
    store.set(LANG_KEY, next);
    setCode(store.get(draftKey(kata.id, next)) ?? starterFor(kata, next));
  };

  const changeCode = (value: string) => {
    setCode(value);
    // Se guarda en cada cambio: un borrador no se pierde nunca.
    store.set(draftKey(kata.id, lang), value);
  };

  const restoreStarter = () => {
    store.remove(draftKey(kata.id, lang));
    setCode(starterFor(kata, lang));
  };

  const say = (line: ConsoleLine) => setLines((ls) => [...ls, line]);

  /** Cierra una tanda: el panel, la consola, lo que se anuncia y, si cuenta, un envío fallido más. */
  const conclude = (batch: Batch, verdict: Verdict, cases: CaseReport[], solved: boolean) => {
    const name = lang === 'python' ? kata.pyFn : kata.fn;
    const text = solved ? '¡Aceptada! Pasó todas las pruebas.' : verdictText(verdict, batch, name);
    if (countsAsFailed(batch, verdict)) attempt.current = { ...attempt.current, failed: attempt.current.failed + 1 };
    say({ kind: solved || (verdict.kind === 'passed' && batch === 'examples') ? 'good' : 'bad', text });
    setReport({ batch, verdict, cases, solved });
    // «Probar» no deja rastro; un envío, sí: el historial muestra el camino hasta la aceptada.
    if (batch !== 'examples') {
      const outcome = solved || verdict.kind === 'passed' ? 'accepted' : verdict.kind;
      const counts = verdict.kind === 'wrong' ? { passed: verdict.passed, total: verdict.total } : {};
      setHistory(rememberSubmission(kata.id, { at: Date.now(), lang, outcome, ...counts }));
    }
    setAnnounce(text);
    setPhase('idle');
    setRunning(null);
    run.current = null;
  };

  const accept = (cases: CaseReport[], total: number) => {
    const result = kataResult(attempt.current);
    onSolved(result);
    // La próxima vuelta (otro lenguaje, otra forma) empieza sin envíos fallidos; las soluciones vistas siguen vistas.
    attempt.current = { failed: 0, revealed: attempt.current.revealed };
    setSolvedIn(rememberLang(kata.id, lang));
    setSolvedHere(true);
    setComments(analyze(code, lang));
    conclude('submit', { kind: 'passed', passed: total, total }, cases, true);
  };

  const start = (batch: Batch) => {
    if (phase !== 'idle') return;
    run.current?.cancel();
    setLines([]);
    setReport(null);
    setAnnounce('');
    setPhase('running');
    setRunning(batch);
    const onLoading = () => {
      setPhase('loading');
      say({ kind: 'note', text: 'Cargando Python (unos 12 MB la primera vez; después queda en tu navegador)…' });
    };
    // Con las pruebas chicas, pasar el tope es casi siempre un bucle que no termina: se explica como error y no cuenta.
    const onFailed = (message: string) => conclude(batch, { kind: 'error', message }, [], false);
    const showOutput = (outcome: JudgeOutcome) => {
      setLines((ls) => [...ls.filter((l) => l.kind !== 'note'), ...outcome.output]);
    };
    run.current = startRun(
      'banco',
      kata.id,
      lang,
      code,
      {
        loading: onLoading,
        failed: onFailed,
        done: (outcome) => {
          showOutput(outcome);
          const verdict = verdictOf(outcome);
          if (batch === 'submit' && verdict.kind === 'passed' && kata.big) {
            // Las chicas pasaron: falta la grande, en una corrida aparte con su propio tope.
            say({ kind: 'note', text: `Pasaron las ${verdict.total} pruebas. Corre la prueba grande: ${kata.big.label}…` });
            const smallCases = outcome.cases;
            run.current = startRun(
              'banco',
              kata.id,
              lang,
              code,
              {
                loading: onLoading,
                failed: (message, timedOut) =>
                  timedOut ? conclude('big', { kind: 'slow', label: kata.big!.label }, smallCases, false) : conclude('big', { kind: 'error', message }, smallCases, false),
                done: (big) => {
                  showOutput(big);
                  const v = verdictOf(big);
                  if (v.kind === 'passed') accept([...smallCases, ...big.cases], smallCases.length + big.cases.length);
                  else conclude('big', v.kind === 'wrong' ? { ...v, passed: smallCases.length, total: smallCases.length + 1 } : v, [...smallCases, ...big.cases], false);
                },
              },
              {
                data: 'big',
                limitMs: BIG_LIMIT_MS,
                timeoutMessage: `La prueba grande (${kata.big.label}) no terminó en ${BIG_LIMIT_MS / 1000} segundos.`,
              },
            );
            return;
          }
          if (batch === 'submit' && verdict.kind === 'passed') accept(outcome.cases, verdict.total);
          else conclude(batch, verdict, outcome.cases, false);
        },
      },
      { data: batch },
    );
  };

  const stop = () => {
    run.current?.cancel();
    run.current = null;
    say({ kind: 'note', text: 'Detuviste las pruebas.' });
    setPhase('idle');
    setRunning(null);
  };

  const reveal = () => {
    setRevealed(true);
    setAsking(false);
    if (!solvedHere) attempt.current = { ...attempt.current, revealed: true };
  };

  const busy = phase !== 'idle';
  const name = lang === 'python' ? kata.pyFn : kata.fn;
  const others = LANGS.filter((l) => !solvedIn.includes(l));

  return (
    <div className="prg banco">
      {/* Dos columnas en pantallas anchas (banco.css): lo que se lee a un lado, lo que se escribe al otro. */}
      <div className="banco-side">
      <div className="banco-brief">
        <Markdown source={kata.story} syntax={lang === 'python' ? 'python' : 'javascript'} />
        <ul className="banco-tags" aria-label="Temas">
          {kata.tags.map((t) => (
            <li key={t} className="pill">
              {t}
            </li>
          ))}
        </ul>
        <section aria-labelledby={`${ids}-limits`}>
          <h3 className="pane-title" id={`${ids}-limits`}>
            Restricciones
          </h3>
          <ul className="banco-limits">
            {kata.constraints.map((c) => (
              <li key={c}>
                <Inline text={c} />
              </li>
            ))}
            {kata.big && (
              <li>
                Hay una prueba grande ({kata.big.label}) con un tope de {BIG_LIMIT_MS / 1000} segundos.
              </li>
            )}
          </ul>
        </section>
        <Examples kata={kata} lang={lang} />
        <details className="banco-hint">
          <summary>Una pista</summary>
          <p>
            <Inline text={kata.hint} />
          </p>
        </details>
      </div>

      {solvedIn.length > 0 && (
        <p className="banco-langs small">
          Resuelta en: <strong>{solvedIn.map((l) => LANG_NAMES[l]).join(', ')}</strong>.
          {others.length > 0 && ` ¿Y en ${others.map((l) => LANG_NAMES[l]).join(' o ')}? Cada lenguaje lo hace a su manera.`}
        </p>
      )}
      {history.length > 0 && <History history={history} />}
      </div>

      <div className="banco-work">
      <LangPicker mode={lang} onChange={chooseLang} modes={LANG_MODES} />
      <CodePane
        mode={lang}
        code={code}
        phase={phase === 'idle' ? 'idle' : phase}
        onChange={changeCode}
        onRun={() => start('examples')}
        onStop={stop}
        onRestore={restoreStarter}
        title="Tu solución"
        runKeyText="prueba con los ejemplos"
        actions={
          <div className="prg-actions">
            {busy ? (
              <button className="btn primary" type="button" onClick={stop}>
                Detener
              </button>
            ) : (
              <>
                <button className="btn ghost" type="button" onClick={() => start('examples')}>
                  Probar
                </button>
                <button className="btn primary" type="button" onClick={() => start('submit')}>
                  Enviar
                </button>
              </>
            )}
            {phase === 'loading' && <span className="muted small">Cargando Python…</span>}
            {phase === 'running' && <span className="muted small">{running === 'examples' ? 'Probando con los ejemplos…' : 'Corriendo las pruebas…'}</span>}
            {!busy && <span className="muted small">Probar no cuenta; cada envío que falla quita una estrella.</span>}
          </div>
        }
      />

      {report && <Results report={report} fnName={name} />}
      <ConsolePane lines={lines} placeholder={`Lo que imprima tu función (${lang === 'python' ? 'print' : 'console.log'}) y el veredicto de cada envío aparecen aquí.`} />
      </div>

      {solvedHere && comments && <Comments comments={comments} />}
      <Solutions kata={kata} lang={lang} open={revealed || solvedHere || solvedBefore} asking={asking} solved={solvedHere} onAsk={() => setAsking(true)} onCancel={() => setAsking(false)} onReveal={reveal} />

      <p className="sr-only" role="status">
        {announce}
      </p>
    </div>
  );
}

/** Los ejemplos del enunciado: la llamada y lo que tiene que devolver. */
function Examples({ kata, lang }: { kata: KataDef; lang: Lang }) {
  const ids = useId();
  const name = lang === 'python' ? kata.pyFn : kata.fn;
  const rows = useMemo(() => kata.examples.map((args) => ({ call: showCall(name, args, lang), expected: showValue(expectedFor(kata, args), lang) })), [kata, name, lang]);
  return (
    <section aria-labelledby={`${ids}-examples`}>
      <h3 className="pane-title" id={`${ids}-examples`}>
        Ejemplos
      </h3>
      <ul className="banco-examples">
        {rows.map((r) => (
          <li key={r.call}>
            <code className="inline-code">{r.call}</code> <span aria-hidden="true">→</span>
            <span className="sr-only">devuelve</span> <code className="inline-code">{r.expected}</code>
          </li>
        ))}
      </ul>
    </section>
  );
}

const WHEN = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Los envíos de esta kata en este navegador, del más nuevo al más viejo: plegado, para no competir con el enunciado. */
function History({ history }: { history: Submission[] }) {
  return (
    <details className="banco-history">
      <summary>
        Tus envíos <span className="muted">({history.length})</span>
      </summary>
      <ol aria-label="Tus envíos">
        {history.map((s) => (
          <li key={s.at} className={s.outcome === 'accepted' ? 'is-ok' : 'is-ko'}>
            <span className="banco-mark" aria-hidden="true">
              {s.outcome === 'accepted' ? '✓' : '✗'}
            </span>
            <span className="banco-history-what">
              {OUTCOME_NAMES[s.outcome]}
              {s.passed !== undefined && s.total !== undefined && ` · ${s.passed} de ${s.total}`}
            </span>
            <span className="muted small">
              {LANG_NAMES[s.lang]} · <time dateTime={new Date(s.at).toISOString()}>{WHEN.format(s.at)}</time>
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}

const GROUP_NAMES: Record<CaseReport['group'], string> = { example: 'Ejemplo', hidden: 'Prueba oculta', big: 'Prueba grande' };

/** El resultado de la última tanda: el veredicto, cada ejemplo con su ✓ o ✗ y el caso que falló, con todo su detalle. */
function Results({ report, fnName }: { report: Report; fnName: string }) {
  const ids = useId();
  const { verdict, cases, batch, solved } = report;
  const examples = cases.filter((c) => c.group === 'example');
  const failing = verdict.kind === 'wrong' ? verdict.first : null;
  const title = solved
    ? 'Aceptada'
    : verdict.kind === 'passed'
      ? 'Los ejemplos pasan'
      : verdict.kind === 'wrong'
        ? 'Respuesta equivocada'
        : verdict.kind === 'slow'
          ? 'Tiempo límite'
          : verdict.kind === 'missing'
            ? 'Falta la función'
            : 'Error';
  return (
    <section className={`card banco-results ${solved || verdict.kind === 'passed' ? 'is-good' : 'is-bad'}`} aria-labelledby={`${ids}-title`}>
      <h3 id={`${ids}-title`}>
        <span aria-hidden="true">{solved || verdict.kind === 'passed' ? '✓ ' : '✗ '}</span>
        {title}
      </h3>
      <p>{solved ? 'Pasó todas las pruebas, también las ocultas.' : verdictText(verdict, batch, fnName)}</p>
      {examples.length > 0 && (
        <ul className="banco-cases" aria-label="Ejemplos">
          {examples.map((c, i) => (
            <li key={i} className={c.ok ? 'is-ok' : 'is-ko'}>
              <span className="banco-mark" aria-hidden="true">
                {c.ok ? '✓' : '✗'}
              </span>
              <span className="sr-only">{c.ok ? 'Pasó:' : 'Falló:'}</span> <code className="inline-code">{c.call}</code>
            </li>
          ))}
        </ul>
      )}
      {failing && <FailedCase c={failing} />}
    </section>
  );
}

function FailedCase({ c }: { c: CaseReport }) {
  return (
    <dl className="banco-failed">
      <div>
        <dt>{GROUP_NAMES[c.group]} que falló</dt>
        <dd>
          <code className="inline-code">{c.call}</code>
        </dd>
      </div>
      <div>
        <dt>Se esperaba</dt>
        <dd>
          <code className="inline-code">{c.expected}</code>
        </dd>
      </div>
      {c.got !== undefined && (
        <div>
          <dt>Devolvió</dt>
          <dd>
            <code className="inline-code">{c.got}</code>
          </dd>
        </div>
      )}
      {c.error && (
        <div>
          <dt>Qué pasó</dt>
          <dd>
            Devolvió o lanzó <Inline text={c.error} />
          </dd>
        </div>
      )}
    </dl>
  );
}

function Comments({ comments }: { comments: Comment[] }) {
  const ids = useId();
  return (
    <section className="card banco-comments" aria-labelledby={`${ids}-title`}>
      <h3 id={`${ids}-title`}>Comentarios del banco</h3>
      {comments.length === 0 ? (
        <p className="muted">Nada que comentar sobre el estilo: está limpia.</p>
      ) : (
        <ul>
          {comments.map((c) => (
            <li key={c.id}>
              <span className="pill">{c.kind === 'sugerencia' ? 'Sugerencia' : 'Nota'}</span> <Inline text={c.text} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Solutions(props: { kata: KataDef; lang: Lang; open: boolean; solved: boolean; asking: boolean; onAsk: () => void; onCancel: () => void; onReveal: () => void }) {
  const ids = useId();
  const { kata, lang, open } = props;
  return (
    <section className="card banco-solutions" aria-labelledby={`${ids}-title`}>
      <h3 id={`${ids}-title`}>Otras formas de resolverla</h3>
      {!open ? (
        props.asking ? (
          <>
            <p>Si las ves antes de resolverla, esta kata te da a lo más una estrella. ¿Las muestro?</p>
            <div className="prg-actions">
              <button className="btn primary" type="button" onClick={props.onReveal}>
                Mostrarlas
              </button>
              <button className="btn ghost" type="button" onClick={props.onCancel}>
                Sigo intentando
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="muted">Se abren al resolverla: {kata.solutions.length} soluciones de referencia, con su idea y su complejidad.</p>
            <button className="btn ghost small-btn" type="button" onClick={props.onAsk}>
              Verlas ahora
            </button>
          </>
        )
      ) : (
        <ol className="banco-solution-list">
          {kata.solutions.map((s) => (
            <li key={s.label}>
              <p>
                <span className="pill">{s.label}</span> <Inline text={s.idea} />
              </p>
              {lang === 'typescript' && <p className="muted small">En JavaScript: en TypeScript es lo mismo con los tipos.</p>}
              <CodeBlock code={lang === 'python' ? s.python : s.javascript} syntax={lang === 'python' ? 'python' : 'javascript'} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
