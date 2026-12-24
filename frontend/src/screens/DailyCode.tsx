// El reto de código del día (`#reto-codigo`): la cuarta parte del reto del día, opcional. Una función corta con cinco
// pruebas, la misma para todos ese día (core/daily.ts elige del banco de workshops/daily.ts), en JavaScript o en
// Python. Corre en el worker de los talleres (puzzles/codigo/runner-client.ts): el corredor llama a la función con
// cada prueba y aquí se compara lo que devolvió. Pasar las cinco da DAILY_XP una vez al día (`applyDailyCode`); no
// hacerlo no quita nada. «Días anteriores» (#313) abre el de cada uno de los últimos 30 días (`#reto-codigo-AAAA-MM-DD`):
// se juega igual, pero no da XP ni cuenta para la racha; solo queda marcado (`markCodeDay`).

import { useEffect, useId, useRef, useState } from 'react';
import { CODE_ARCHIVE_DAYS, codeArchiveDays, dailyCodeIndex, dayText, isCodeDaySolved, isDailyCodeDone, isDailyDone, withCodeLine } from '../core/daily';
import { applyDailyCode, DAILY_XP, dayOf, markCodeDay, type AppliedResult } from '../core/game';
import { loadDailyShare, saveDailyShare } from '../core/storage';
import { CodePane, ConsolePane, LangPicker, store, type ConsoleLine } from '../puzzles/codigo/Programa';
import { CODE_TIMEOUT_MESSAGE, startRun, type RunHandle } from '../puzzles/codigo/runner-client';
import { hrefFor, useGame } from '../state';
import { focusScreenTitle, useFocusTitleOnMount } from '../ui/focus';
import { Glyph } from '../ui/Icons';
import { Markdown } from '../ui/Markdown';
import { callText, DAILY_CODE, dailyCodeInspect, dailyCodeStart, gradeDailyCode, literal, type DailyCodeChallenge, type DailyCodeResult } from '../workshops/daily';
import type { WorkshopLang } from '../workshops/types';
import { DayChips, NewAchievements, NewMedals, XpGain } from './Player';
import '../workshops/workshops.css';

const LANGS: WorkshopLang[] = ['javascript', 'python'];
// Los mismos nombres que en Talleres; aquí aparte, para no traer con la pantalla el contenido de todos los talleres.
const LANG_NAMES: Record<WorkshopLang, string> = { javascript: 'JavaScript', python: 'Python' };
/** El lenguaje que eligió la última vez, en este navegador. */
const LANG_KEY = 'poliglota.reto-codigo.lenguaje';
/**
 * El borrador de hoy en cada lenguaje. Lleva el id del reto: si el banco crece, el reto de un día cambia
 * (`dailyCodeIndex` recorre el banco por su largo) y el borrador de otro reto no se carga en este.
 */
const draftKey = (day: string, id: string, lang: WorkshopLang) => `poliglota.reto-codigo.${day}.${id}.${lang}`;

function savedLang(): WorkshopLang {
  const v = store.get(LANG_KEY);
  return v === 'python' ? 'python' : 'javascript';
}

/** El reto de código de un día: el mismo para todos, y el de un día pasado, el que tocó entonces. */
const challengeOf = (day: string) => DAILY_CODE[dailyCodeIndex(day, DAILY_CODE.length)];

export function DailyCode({ day }: { day?: string }) {
  useFocusTitleOnMount();
  // Qué día es se vuelve a mirar al cambiar de enlace: pasada la medianoche, «El reto de hoy» tiene que ser el nuevo.
  const [opened, setOpened] = useState(() => ({ day, today: dayOf(new Date()) }));
  if (opened.day !== day) setOpened({ day, today: dayOf(new Date()) });
  const { today } = opened;
  const archived = day !== undefined && codeArchiveDays(today).includes(day);
  const shownDay = archived ? day : today;
  const challenge = challengeOf(shownDay);
  // Otro día (la pestaña quedó abierta pasada la medianoche, o se abrió uno anterior), otro reto desde cero.
  return (
    <Challenge
      key={`${shownDay}|${challenge.id}`}
      day={shownDay}
      today={today}
      c={challenge}
      missing={day !== undefined && !archived && day !== today ? day : undefined}
      onNewDay={() => {
        // Con la fecha en el enlace, primero se sale de ella. Sin ella la dirección no cambia: el foco se lleva a mano.
        window.location.hash = hrefFor({ name: 'dailyCode' });
        setOpened({ day, today: dayOf(new Date()) });
        requestAnimationFrame(focusScreenTitle);
      }}
    />
  );
}

/** Los retos de los últimos 30 días, con su fecha y si se resolvieron. */
function Archive({ today, current }: { today: string; current: string }) {
  const { progress } = useGame();
  const titleId = useId();
  const days = codeArchiveDays(today);
  const solved = days.filter((d) => isCodeDaySolved(progress, d)).length;
  return (
    <details className="puzzle-howto code-archive" open={current !== today}>
      <summary>
        <span id={titleId}>Días anteriores</span>{' '}
        <span className="muted small">
          {solved} de {CODE_ARCHIVE_DAYS} resueltos
        </span>
      </summary>
      <div className="puzzle-howto-body">
        <p className="muted small">Se juegan igual que el de hoy, pero no dan XP ni cuentan para la racha.</p>
        <ol className="code-archive-list" aria-labelledby={titleId}>
          {days.map((d) => (
            <li key={d}>
              <span className="code-archive-what">
                <a href={hrefFor({ name: 'dailyCode', day: d })} aria-current={d === current ? 'page' : undefined}>
                  {challengeOf(d).title}
                </a>
                <time className="muted small" dateTime={d}>
                  {dayText(d)}
                </time>
              </span>
              {isCodeDaySolved(progress, d) ? <span className="pill done">Resuelto</span> : <span className="muted small">Sin resolver</span>}
            </li>
          ))}
        </ol>
      </div>
    </details>
  );
}

type RunPhase = 'idle' | 'loading' | 'running';

interface Checked {
  results: DailyCodeResult[];
  passed: boolean;
  code: string;
  lang: WorkshopLang;
}

interface ChallengeProps {
  /** El día del reto que se juega; si no es `today`, es uno de «Días anteriores». */
  day: string;
  today: string;
  c: DailyCodeChallenge;
  /** El día que pedía el enlace, si el archivo no lo tiene (es de hace más de 30 días, o todavía no llega). */
  missing?: string;
  onNewDay: () => void;
}

function Challenge({ day, today, c, missing, onNewDay }: ChallengeProps) {
  const archived = day !== today;
  const { progress, setProgress, tracks } = useGame();
  const ids = useId();
  const [lang, setLang] = useState<WorkshopLang>(savedLang);
  const [code, setCode] = useState(() => store.get(draftKey(day, c.id, lang)) ?? dailyCodeStart(c, lang));
  const [phase, setPhase] = useState<RunPhase>('idle');
  const [lines, setLines] = useState<ConsoleLine[]>([]);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [announce, setAnnounce] = useState('');
  const [gained, setGained] = useState<AppliedResult | null>(null);
  // Pasó la medianoche con la pantalla abierta: este reto ya no es el de hoy y no da XP.
  const [stale, setStale] = useState(false);
  const [askReset, setAskReset] = useState(false);
  const run = useRef<RunHandle | null>(null);
  const startedAt = useRef(Date.now());
  // El progreso de ahora para cuando vuelve la corrida: Python puede tardar, y entretanto pudo llegar la fusión.
  const latest = useRef(progress);
  useEffect(() => {
    latest.current = progress;
  }, [progress]);
  const passTitle = useRef<HTMLHeadingElement>(null);
  useEffect(
    () => () => {
      run.current?.cancel();
    },
    [],
  );
  const doneToday = isDailyCodeDone(progress, day);

  const switchLang = (next: WorkshopLang) => {
    if (next === lang) return;
    run.current?.cancel();
    run.current = null;
    store.set(LANG_KEY, next);
    setLang(next);
    setCode(store.get(draftKey(day, c.id, next)) ?? dailyCodeStart(c, next));
    setPhase('idle');
    setLines([]);
    setChecked(null);
    setAskReset(false);
    setAnnounce(`Ahora en ${LANG_NAMES[next]}.`);
  };

  const changeCode = (value: string) => {
    setCode(value);
    store.set(draftKey(day, c.id, lang), value);
  };

  const reset = () => {
    store.remove(draftKey(day, c.id, lang));
    setCode(dailyCodeStart(c, lang));
    setChecked(null);
    setLines([]);
    setAskReset(false);
    setAnnounce('Volviste al código de partida.');
  };

  const pass = (results: DailyCodeResult[], submitted: string, submittedLang: WorkshopLang) => {
    const now = latest.current;
    const isStale = !archived && dayOf(new Date()) !== day;
    setStale(isStale);
    if (archived || isStale) {
      setProgress((p) => markCodeDay(p, day));
      setGained(null);
    } else if (!isDailyCodeDone(now, day)) {
      const r = applyDailyCode(now, tracks, new Date(), { seconds: (Date.now() - startedAt.current) / 1000 });
      setProgress(r.progress);
      setGained(r);
      // Si el reto del día ya se terminó, su texto para compartir suma la línea del código.
      const share = loadDailyShare(day);
      if (share) saveDailyShare(day, withCodeLine(share));
    } else {
      setGained(null);
    }
    setChecked({ results, passed: true, code: submitted, lang: submittedLang });
    setAnnounce(isStale ? '¡Pasan las cinco pruebas! Pero ya es otro día: este reto era el de ayer.' : '¡Pasan las cinco pruebas!');
  };

  const check = () => {
    if (phase !== 'idle') return;
    if (checked?.passed && checked.code === code && checked.lang === lang) return;
    run.current?.cancel();
    setPhase('running');
    setLines([]);
    setAnnounce('');
    const submitted = code;
    const submittedLang = lang;
    run.current = startRun(
      'taller',
      `reto-${c.id}`,
      submittedLang,
      submitted,
      {
        loading: () => {
          setPhase('loading');
          // La consola no es una región viva: quien usa un lector de pantalla se entera por el aviso.
          setAnnounce('Cargando Python…');
          setLines([{ kind: 'note', text: 'Cargando Python (unos 12 MB la primera vez; después queda en tu navegador)…' }]);
        },
        done: (outcome) => {
          run.current = null;
          setPhase('idle');
          const out: ConsoleLine[] = [...outcome.output];
          if (outcome.error) out.push({ kind: 'bad', text: outcome.error });
          // Lo que imprimió la función en cada prueba va aparte de lo que hizo el programa: es lo que más ayuda a
          // encontrar el error (un print o un console.log dentro de la función).
          outcome.calls.forEach((call, i) => {
            if (!call.ok || call.printed.length === 0) return;
            out.push({ kind: 'note', text: `Prueba ${i + 1}, ${callText(c, c.tests[i], submittedLang)}:` });
            for (const line of call.printed) out.push({ kind: 'out', text: line });
          });
          setLines(out);
          const results = gradeDailyCode(c, submittedLang, outcome);
          if (results.every((r) => r.passed)) {
            pass(results, submitted, submittedLang);
            return;
          }
          const failed = results.filter((r) => !r.passed).length;
          setChecked({ results, passed: false, code: submitted, lang: submittedLang });
          setAnnounce(
            outcome.error
              ? `Tu código lanzó un error: ${outcome.error}`
              : `${failed === 1 ? 'Falta una prueba' : `Faltan ${failed} pruebas`} de 5.`,
          );
        },
        failed: (message) => {
          run.current = null;
          setPhase('idle');
          setLines([{ kind: 'bad', text: message }]);
          setChecked(null);
          setAnnounce(message);
        },
      },
      { data: JSON.stringify(dailyCodeInspect(c, submittedLang)), timeoutMessage: CODE_TIMEOUT_MESSAGE },
    );
  };

  const stop = () => {
    run.current?.cancel();
    run.current = null;
    setPhase('idle');
    setLines((ls) => [...ls, { kind: 'note', text: 'Detuviste tu código.' }]);
  };

  // Al pasar, el foco va al cierre: dice lo ganado y qué sigue.
  useEffect(() => {
    if (checked?.passed) passTitle.current?.focus({ preventScroll: false });
  }, [checked]);

  const busy = phase !== 'idle';
  const shown = checked?.lang === lang ? checked : null;
  const passedNow = shown?.passed && shown.code === code;

  return (
    <main className="page workshop daily-code">
      <header className="ws-head">
        {archived ? (
          <>
            <a className="back-link" href={hrefFor({ name: 'dailyCode' })}>
              ‹ El reto de hoy
            </a>
            <p className="eyebrow">Días anteriores</p>
            <h1>Reto de código del {dayText(day)}</h1>
            <p className="muted">
              Una función con cinco pruebas. No da XP ni cuenta para la racha: al pasar las cinco, queda marcado.{' '}
              {isCodeDaySolved(progress, day) && <span className="pill done">Resuelto</span>}
            </p>
          </>
        ) : (
          <>
            <a className="back-link" href={hrefFor({ name: 'dojo' })}>
              ‹ Práctica
            </a>
            <p className="eyebrow">Reto del día · opcional</p>
            <h1>Reto de código</h1>
            {missing && (
              <p>
                El reto del {dayText(missing, today)} no está en «Días anteriores», que llega a los últimos {CODE_ARCHIVE_DAYS} días. Este es el
                de hoy.
              </p>
            )}
            <p className="muted">
              Una función con cinco pruebas, la misma para todos hoy. Pasar las cinco da {DAILY_XP} XP una vez al día; si no lo
              haces, no pierdes nada.{' '}
              {doneToday && (
                <span className="pill done">
                  Hecho hoy
                </span>
              )}
            </p>
          </>
        )}
      </header>

      <div className="ws-layout">
        <section className="card ws-brief" aria-labelledby={`${ids}-brief`}>
          <h2 id={`${ids}-brief`} className="pane-title">
            {c.title}
          </h2>
          <LangPicker mode={lang} onChange={(m) => (m === 'javascript' || m === 'python') && switchLang(m)} modes={LANGS.map((l) => ({ id: l, name: LANG_NAMES[l] }))} />
          <p>
            Escribe la función <code>{c.names[lang]}</code>.
          </p>
          <Markdown source={c.prompt} syntax={lang} />
          <section className="ws-tests-wrap" aria-labelledby={`${ids}-tests`}>
            <h3 className="pane-title" id={`${ids}-tests`}>
              Pruebas
            </h3>
            <ol className="ws-tests">
              {c.tests.map((test, i) => {
                const r = shown?.results[i];
                const state = !r ? 'waiting' : r.passed ? 'pass' : 'fail';
                return (
                  <li key={i} className={`ws-test is-${state}`}>
                    <span className="ws-test-mark" aria-hidden="true">
                      {state === 'pass' ? '✓' : state === 'fail' ? '✗' : '·'}
                    </span>
                    <span className="ws-test-body">
                      <span className="sr-only">{state === 'pass' ? 'Pasa: ' : state === 'fail' ? 'No pasa: ' : 'Esperando: '}</span>
                      <code>{callText(c, test, lang)}</code> devuelve <code>{literal(test.expected, lang)}</code>
                      {state === 'fail' && r && <span className="ws-test-hint">{formatGot(r.got)}</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        </section>

        <section className="ws-work" aria-label="Tu código" aria-busy={busy}>
          <CodePane
            mode={lang}
            code={code}
            phase={phase}
            onChange={changeCode}
            onRun={check}
            onStop={stop}
            onRestore={() => setAskReset(true)}
            title="Tu código"
            runKeyText="comprueba tu código"
            actions={
              <div className="prg-actions">
                {busy ? (
                  <button className="btn primary" type="button" onClick={stop}>
                    Detener
                  </button>
                ) : (
                  <button className="btn primary" type="button" onClick={check} disabled={!!passedNow}>
                    Comprobar
                  </button>
                )}
                {phase === 'loading' && <span className="muted small">Cargando Python…</span>}
                {phase === 'running' && <span className="muted small">Corriendo tu código…</span>}
              </div>
            }
          />
          {askReset && (
            <div className="ws-confirm" role="group" aria-label="Volver al código de partida">
              <p className="small">¿Vuelves al código de partida? Se pierde lo que escribiste en {LANG_NAMES[lang]}.</p>
              <div className="prg-actions">
                <button type="button" className="btn primary small-btn" onClick={reset}>
                  Volver al inicial
                </button>
                <button type="button" className="btn ghost small-btn" onClick={() => setAskReset(false)}>
                  Cancelar
                </button>
              </div>
            </div>
          )}
          <p className="sr-only" role="status" aria-live="polite">
            {announce}
          </p>
          {checked?.passed && <Passed titleRef={passTitle} gained={gained} archived={archived} stale={stale} onNewDay={onNewDay} dailyDone={isDailyDone(progress, day)} />}
          <ConsolePane lines={lines} placeholder="Lo que imprima tu código aparece aquí al comprobar." />
        </section>
      </div>
      <Archive today={today} current={day} />
    </main>
  );
}

/** «Devolvió `3`» o el error, con lo que va entre comillas invertidas dibujado como código. */
function formatGot(got: string) {
  return got.split(/(`[^`]*`)/).map((part, i) => (part.startsWith('`') && part.endsWith('`') && part.length > 1 ? <code key={i}>{part.slice(1, -1)}</code> : part));
}

function Passed({
  titleRef,
  gained,
  archived,
  stale,
  onNewDay,
  dailyDone,
}: {
  titleRef: React.RefObject<HTMLHeadingElement | null>;
  gained: AppliedResult | null;
  archived: boolean;
  stale: boolean;
  onNewDay: () => void;
  dailyDone: boolean;
}) {
  const titleId = useId();
  return (
    <section className="card ws-pass" aria-labelledby={titleId}>
      <h2 className="ws-pass-title" id={titleId} ref={titleRef} tabIndex={-1}>
        <Glyph name="check" size={20} /> ¡Pasan las cinco pruebas!
      </h2>
      {archived ? (
        <>
          <p className="muted small">Quedó marcado en «Días anteriores», más abajo. Elige otro, o vuelve al de hoy.</p>
          <div className="result-actions">
            <a className="btn primary" href={hrefFor({ name: 'dailyCode' })}>
              Ver el reto de hoy
            </a>
          </div>
        </>
      ) : stale ? (
        <>
          <p className="muted small">Pero ya es otro día: este reto era el de ayer y no suma XP. Hoy hay otro.</p>
          <div className="result-actions">
            <button type="button" className="btn primary" onClick={onNewDay}>
              Ver el reto de hoy
            </button>
          </div>
        </>
      ) : gained ? (
        <>
          <XpGain result={gained} />
          <DayChips result={gained} />
          <NewAchievements result={gained} />
          <NewMedals result={gained} />
        </>
      ) : (
        <p className="muted small">Ya lo habías resuelto hoy: esta vez no suma XP. Mañana hay otro.</p>
      )}
      {!archived && !stale && (
        <div className="result-actions">
          {dailyDone ? (
            <a className="btn primary" href={hrefFor({ name: 'dojo' })}>
              Volver a Práctica
            </a>
          ) : (
            <>
              <a className="btn primary" href={hrefFor({ name: 'daily' })}>
                Jugar el reto del día
              </a>
              <a className="btn ghost" href={hrefFor({ name: 'dojo' })}>
                Volver a Práctica
              </a>
            </>
          )}
        </div>
      )}
    </section>
  );
}
