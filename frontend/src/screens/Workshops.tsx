// La sección Talleres: armar un programa de verdad, paso a paso, con pruebas que dicen si cada paso ya está. Cada
// taller tiene su lab, el mismo tipo de programa sin guía: las historias de usuario y todas sus pruebas juntas. Es la
// idea de los currículos que enseñan construyendo proyectos, escrita de cero con la nave y Peuco.
//
// El índice (`#talleres`) agrupa por lenguaje; la pantalla de un taller (`#taller-<id>`) tiene las instrucciones y las
// pruebas del paso, el editor (Ctrl+Enter comprueba) y la consola. El código corre en el worker de los programas
// (puzzles/codigo/runner-client.ts) y las pruebas del paso se evalúan aquí con lo que el programa hizo.

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { applyWorkshopStep, dayOf, type AppliedResult } from '../core/game';
import { isWorkshopUnlocked, workshopOpensWith, workshopProgress } from '../core/unlocks';
import { currentStep, isWorkshopDone, stepsDone } from '../core/workshops';
import { workshopComments, type Comment } from '../puzzles/banco/analyzer';
import { CodePane, ConsolePane, store, type ConsoleLine } from '../puzzles/codigo/Programa';
import type { RunHandle } from '../puzzles/codigo/runner-client';
import { hrefFor, useGame } from '../state';
import { ProgressBar, TrackBadge } from '../ui/common';
import { useFocusTitleOnMount } from '../ui/focus';
import { Glyph } from '../ui/Icons';
import { Inline, Markdown } from '../ui/Markdown';
import { MascotSays, useMascotLine } from '../ui/Mascot';
import { plural } from '../ui/plural';
import { opensWithText } from '../ui/Unlocks';
import { allPassed, gradeStep, type TestResult } from '../workshops/grade';
import { previewDoc } from '../workshops/html';
import { reactPreview } from '../workshops/react-page';
import { findWorkshop, stepStart, WORKSHOPS } from '../workshops/index';
import { startStep } from '../workshops/start';
import type { StepRun, WorkshopDef, WorkshopKind, WorkshopLang } from '../workshops/types';
import { DayChips, NewAchievements, NewMedals, XpGain } from './Player';
import '../workshops/workshops.css';

export const LANG_NAMES: Record<WorkshopLang, string> = { javascript: 'JavaScript', typescript: 'TypeScript', python: 'Python', sql: 'SQL', html: 'HTML y CSS', react: 'React' };
export const KIND_NAMES: Record<WorkshopKind, string> = { taller: 'Taller', lab: 'Lab' };
const LANG_ORDER: WorkshopLang[] = ['javascript', 'typescript', 'python', 'sql', 'html', 'react'];
/** Lo que se baja la primera vez que se comprueba, y cómo se dice. JavaScript no baja nada, y SQLite pesa poco. */
const LOADING: Record<WorkshopLang, { short: string; long: string }> = {
  javascript: { short: '', long: '' },
  typescript: { short: 'Cargando el revisor de tipos…', long: 'Cargando el revisor de tipos de TypeScript (1 MB la primera vez; después queda en tu navegador)…' },
  sql: { short: '', long: '' },
  html: { short: '', long: '' },
  react: { short: 'Cargando el lector de React…', long: 'Cargando el lector de React, que lee tu componente sin correrlo (1 MB la primera vez; después queda en tu navegador)…' },
  python: { short: 'Cargando Python…', long: 'Cargando Python (unos 12 MB la primera vez; después queda en tu navegador)…' },
};

/** Lo que se dice de cada lenguaje bajo el editor. */
const LANG_NOTES: Record<WorkshopLang, string> = {
  javascript: '',
  typescript: 'Los tipos se revisan antes de correr.',
  python: '',
  sql: 'Cada vez se parte de una base vacía.',
  html: 'Nada corre: la página se lee y se ve en la vista previa.',
  react: 'Tu componente no corre: se lee, y la vista previa muestra lo que dibuja.',
};

/** El borrador de un paso: lo que el jugador escribió, en este navegador. */
const draftKey = (id: string, step: number) => `poliglota.taller.${id}.${step}`;

/** Cómo se anuncia un error: en TypeScript, uno de tipos o de sintaxis sale antes de que el programa corra. */
function errorTitle(lang: WorkshopLang, error: string): string {
  if (lang === 'typescript' && error.includes('error de tipos')) return 'Los tipos no calzan';
  if (lang === 'typescript' && error.includes('error de sintaxis')) return 'Tu código no llegó a correr';
  return 'Tu código lanzó un error';
}

/** El estado de un taller en palabras, para el índice y el enlace. */
function statusText(w: Pick<WorkshopDef, 'id' | 'kind'> & { steps: number }, done: number): string {
  if (done >= w.steps) return 'Terminado';
  if (done === 0) return 'Sin empezar';
  return `Paso ${done + 1} de ${w.steps}`;
}

// ── Índice ───────────────────────────────────────────────────────────────────

export function Workshops() {
  const { progress, tracks } = useGame();
  useFocusTitleOnMount();
  const line = useMascotLine('talleres', `talleres|${dayOf(new Date())}`);
  const totals = workshopProgress(progress, tracks);
  return (
    <main className="page workshops">
      <section className="puzzles-hero">
        <div className="puzzles-hero-text">
          <h1>Talleres</h1>
          <p className="muted">
            Arma programas de verdad, paso a paso. Cada paso agrega una o dos líneas, y sus pruebas te dicen si ya está:
            lo que imprime tu programa, lo que valen sus variables, lo que devuelven sus funciones. Después de cada taller
            viene su <strong>lab</strong>: un programa parecido, sin guía, solo con las historias de usuario y sus pruebas.
            Se van abriendo en el camino, al terminar el nivel que enseña lo que piden.
          </p>
          <p className="puzzles-total">
            <strong>{totals.done}</strong> de {plural(totals.total, 'proyecto')} terminados · {plural(totals.open, 'abierto')}
          </p>
          <ProgressBar value={totals.steps} max={totals.maxSteps} label="Avance en los talleres" valueText={`${totals.steps} de ${totals.maxSteps} pasos`} />
        </div>
        <MascotSays className="puzzles-mascot" mood="pensando" size={88} line={line} />
      </section>
      {LANG_ORDER.map((lang) => {
        const list = WORKSHOPS.filter((w) => w.lang === lang);
        const track = tracks.find((t) => t.id === list[0]?.trackId);
        return list.length > 0 && <LangSection key={lang} lang={lang} list={list} trackName={track?.name ?? LANG_NAMES[lang]} trackColor={track?.color} trackGlyph={track?.glyph} />;
      })}
    </main>
  );
}

function LangSection({ lang, list, trackName, trackColor, trackGlyph }: { lang: WorkshopLang; list: WorkshopDef[]; trackName: string; trackColor?: string; trackGlyph?: string }) {
  const { progress } = useGame();
  const titleId = useId();
  const trackId = list[0].trackId;
  const done = list.filter((w) => isWorkshopDone(progress.workshops, { id: w.id, steps: w.steps.length })).length;
  return (
    <section className="card puzzle-kind ws-lang" aria-labelledby={titleId}>
      <div className="puzzle-kind-head">
        <TrackBadge track={{ id: trackId, glyph: trackGlyph ?? LANG_NAMES[lang].slice(0, 2), color: trackColor ?? 'var(--accent)' }} size={48} />
        <div className="grow">
          <h2 id={titleId}>{LANG_NAMES[lang]}</h2>
          <p className="muted">
            {done} de {plural(list.length, 'proyecto')} terminados. Son los proyectos de la{' '}
            <a href={hrefFor({ name: 'certification', trackId })}>certificación de {trackName}</a>.
          </p>
        </div>
      </div>
      <ol className="ws-list">
        {list.map((w) => (
          <li key={w.id}>
            <WorkshopRow w={w} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function WorkshopRow({ w }: { w: WorkshopDef }) {
  const { progress, tracks } = useGame();
  const total = w.steps.length;
  const done = Math.min(stepsDone(progress.workshops, w.id), total);
  const finished = done >= total;
  const status = statusText({ id: w.id, kind: w.kind, steps: total }, done);
  if (!isWorkshopUnlocked(progress, w.id, tracks)) {
    return (
      <div className="ws-row is-locked">
        <span className="ws-row-top">
          <span className={`pill ws-kind is-${w.kind}`}>{KIND_NAMES[w.kind]}</span>{' '}
          <span className="ws-row-title">{w.title}</span> <Glyph name="lock" size={16} />
        </span>{' '}
        <span className="ws-row-tagline muted small">{w.tagline}</span>{' '}
        <span className="ws-status small">{opensWithText(workshopOpensWith(progress, w.id, tracks))}</span>
      </div>
    );
  }
  return (
    <a className={`ws-row ${finished ? 'is-done' : ''}`} href={hrefFor({ name: 'workshop', workshopId: w.id })}>
      <span className="ws-row-top">
        <span className={`pill ws-kind is-${w.kind}`}>{KIND_NAMES[w.kind]}</span>{' '}
        <span className="ws-row-title">{w.title}</span>{' '}
        {finished && <Glyph name="check" size={18} />}
      </span>{' '}
      <span className="ws-row-tagline muted small">{w.tagline}</span>{' '}
      <span className="ws-row-foot">
        <span className="ws-topics small">{w.topics.join(' · ')}</span>{' '}
        <span className="ws-status small">
          {w.kind === 'taller' ? `${status} · ${plural(total, 'paso')}` : finished ? 'Terminado' : done === 0 ? 'Sin empezar' : status}
        </span>
      </span>
      {w.kind === 'taller' && <ProgressBar value={done} max={total} label={`Avance de ${w.title}`} valueText={`${done} de ${plural(total, 'paso')}`} />}
    </a>
  );
}

// ── Un taller ────────────────────────────────────────────────────────────────

export function WorkshopPlay({ workshopId }: { workshopId: string }) {
  const { progress, tracks } = useGame();
  const w = findWorkshop(workshopId);
  useFocusTitleOnMount();
  if (!w) {
    return (
      <main className="page narrow center-page">
        <div className="card result-card">
          <h1>No encontré ese taller</h1>
          <p className="muted">Puede que el enlace esté mal: elige uno desde la sección.</p>
          <div className="result-actions">
            <a className="btn primary big" href={hrefFor({ name: 'workshops' })}>Ver los talleres</a>
          </div>
        </div>
      </main>
    );
  }
  if (!isWorkshopUnlocked(progress, w.id, tracks)) {
    // Un enlace directo a uno que el camino todavía no abre: dice qué nivel falta y lleva a su pista.
    const opens = workshopOpensWith(progress, w.id, tracks);
    return (
      <main className="page narrow center-page">
        <div className="card result-card">
          <p className="eyebrow">{KIND_NAMES[w.kind]}</p>
          <h1>{w.title}</h1>
          <p className="muted">Este {KIND_NAMES[w.kind].toLowerCase()} todavía está cerrado. {opensWithText(opens)}.</p>
          <div className="result-actions">
            {opens && <a className="btn primary big" href={hrefFor({ name: 'track', trackId: opens.trackId })}>Ir a {opens.trackName}</a>}
            <a className="btn ghost" href={hrefFor({ name: 'workshops' })}>Ver los talleres</a>
          </div>
        </div>
      </main>
    );
  }
  // Otro taller empieza de cero: el editor, la consola y las pruebas.
  return <Workshop key={w.id} w={w} />;
}

type RunPhase = 'idle' | 'loading' | 'running';

/** Lo que se ve después de comprobar: cada prueba y si todo pasó, con el código que se comprobó. */
interface Checked {
  results: TestResult[];
  passed: boolean;
  code: string;
  /** Solo React: la página de la vista previa, con lo que dibujó el componente; null si no dibujó nada. */
  preview?: string | null;
}

function Workshop({ w }: { w: WorkshopDef }) {
  const { progress, setProgress, tracks } = useGame();
  const ids = useId();
  const total = w.steps.length;
  const done = Math.min(stepsDone(progress.workshops, w.id), total);
  const [index, setIndex] = useState(() => currentStep(progress.workshops, { id: w.id, steps: total }));
  const step = w.steps[index];
  const [code, setCode] = useState(() => store.get(draftKey(w.id, index)) ?? stepStart(w, index));
  const [phase, setPhase] = useState<RunPhase>('idle');
  const [lines, setLines] = useState<ConsoleLine[]>([]);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [announce, setAnnounce] = useState('');
  // La XP del último paso nuevo («+5 XP») y, al terminar el taller, el cierre con todo lo ganado.
  const [gained, setGained] = useState<AppliedResult | null>(null);
  const [final, setFinal] = useState<AppliedResult | null>(null);
  const [askReset, setAskReset] = useState(false);
  const run = useRef<RunHandle | null>(null);
  const startedAt = useRef(Date.now());
  // El progreso de ahora, para cuando vuelve una corrida: Python puede tardar segundos, y si entretanto llegó la fusión
  // con el servidor, aplicar el paso sobre el progreso de cuando se apretó «Comprobar» la pisaría.
  const latest = useRef(progress);
  useEffect(() => {
    latest.current = progress;
  }, [progress]);
  const nextButton = useRef<HTMLButtonElement>(null);
  const htmlPreview = useMemo(() => (w.lang === 'html' && checked ? previewDoc(checked.code) : null), [w.lang, checked]);

  useEffect(
    () => () => {
      run.current?.cancel();
    },
    [],
  );

  const goTo = (i: number) => {
    run.current?.cancel();
    run.current = null;
    setIndex(i);
    setCode(store.get(draftKey(w.id, i)) ?? stepStart(w, i));
    setPhase('idle');
    setLines([]);
    setChecked(null);
    setAnnounce('');
    setGained(null);
    setAskReset(false);
    startedAt.current = Date.now();
    window.scrollTo({ top: 0 });
  };

  const changeCode = (value: string) => {
    setCode(value);
    // Se guarda en cada cambio: un borrador no se pierde nunca.
    store.set(draftKey(w.id, index), value);
  };

  const resetStep = () => {
    store.remove(draftKey(w.id, index));
    setCode(stepStart(w, index));
    setChecked(null);
    setLines([]);
    setAskReset(false);
    setAnnounce('Volviste al código de partida del paso.');
  };

  const pass = (results: TestResult[], checkedCode: string, preview?: string | null) => {
    const now = latest.current;
    const fresh = index === stepsDone(now.workshops, w.id);
    if (fresh) {
      const r = applyWorkshopStep(
        now,
        { workshopId: w.id, kind: w.kind, steps: total, step: index, seconds: (Date.now() - startedAt.current) / 1000 },
        tracks,
        new Date(),
      );
      setProgress(r.progress);
      if (index === total - 1) setFinal(r);
      else setGained(r);
    }
    setChecked({ results, passed: true, code: checkedCode, preview });
    // El foco va al botón para seguir y los comentarios quedan después: el aviso los nombra, para que quien usa un
    // lector de pantalla sepa que están.
    const comments = workshopComments(checkedCode, w.lang).length;
    const ideas = comments > 0 ? ` Hay ${plural(comments, 'idea')} para escribirlo mejor, más abajo.` : '';
    setAnnounce(`${index === total - 1 ? `¡Pasa! Terminaste ${w.kind === 'lab' ? 'el lab' : 'el taller'}.` : '¡Pasa! Tu código cumple el paso.'}${ideas}`);
  };

  const check = () => {
    // Ya pasó y no cambió nada: Ctrl+Enter sigue al paso siguiente, como «Enviar y seguir».
    if (checked?.passed && checked.code === code) {
      if (index < total - 1) goTo(index + 1);
      return;
    }
    if (phase !== 'idle') return;
    run.current?.cancel();
    setPhase('running');
    setLines([]);
    setAnnounce('');
    const submitted = code;
    run.current = startStep(
      w,
      step,
      submitted,
      {
        loading: () => {
          setPhase('loading');
          // La consola no es una región viva: quien usa un lector de pantalla se entera por el aviso.
          setAnnounce(LOADING[w.lang].short);
          setLines([{ kind: 'note', text: LOADING[w.lang].long }]);
        },
        done: (outcome) => {
          run.current = null;
          setPhase('idle');
          const out: ConsoleLine[] = [...outcome.output];
          if (outcome.error) out.push({ kind: 'bad', text: outcome.error });
          setLines(out);
          const results = gradeStep(step, outcome, submitted);
          const preview = previewOf(w, step.inspect?.renders, outcome);
          if (allPassed(results)) {
            pass(results, submitted, preview);
            return;
          }
          const failed = results.filter((r) => !r.passed).length;
          setChecked({ results, passed: false, code: submitted, preview });
          setAnnounce(
            outcome.error
              ? `${errorTitle(w.lang, outcome.error)}: ${outcome.error}`
              : `${failed === 1 ? 'Falta una prueba' : `Faltan ${failed} pruebas`}. Revisa la pista de la primera.`,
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
    );
  };

  const stop = () => {
    run.current?.cancel();
    run.current = null;
    setPhase('idle');
    setLines((ls) => [...ls, { kind: 'note', text: 'Detuviste tu programa.' }]);
  };

  // Al aprobar un paso, el botón para seguir recibe el foco: Enter sigue, como en el pie de un nivel.
  useEffect(() => {
    if (checked?.passed && index < total - 1) nextButton.current?.focus({ preventScroll: true });
  }, [checked, index, total]);

  const busy = phase !== 'idle';
  const firstFailed = checked && !checked.passed ? checked.results.findIndex((r) => !r.passed) : -1;
  const isLab = w.kind === 'lab';
  const kindName = isLab ? 'lab' : 'taller';
  const nextWorkshop = WORKSHOPS[WORKSHOPS.findIndex((x) => x.id === w.id) + 1];

  return (
    <main className="page workshop">
      <header className="ws-head">
        <a className="back-link" href={hrefFor({ name: 'workshops' })}>
          ‹ Talleres
        </a>
        <p className="eyebrow">
          {KIND_NAMES[w.kind]} de {LANG_NAMES[w.lang]}
        </p>
        <h1>{w.title}</h1>
        {!isLab && (
          <div className="ws-steps">
            <button type="button" className="btn ghost small-btn" disabled={index === 0} onClick={() => goTo(index - 1)} aria-label="Paso anterior">
              ‹
            </button>
            <p className="ws-step-count">
              Paso <strong>{index + 1}</strong> de {total}
            </p>
            <button type="button" className="btn ghost small-btn" disabled={index >= done || index >= total - 1} onClick={() => goTo(index + 1)} aria-label="Paso siguiente">
              ›
            </button>
            <div className="grow">
              <ProgressBar value={done} max={total} label={`Avance de ${w.title}`} valueText={`${done} de ${plural(total, 'paso')} aprobados`} />
            </div>
          </div>
        )}
      </header>

      <div className="ws-layout">
        {/* En escritorio la columna se desplaza sola (overflow: auto): con tabIndex se llega con el teclado y se desplaza
            con las flechas (axe, scrollable-region-focusable). Es una región con nombre: el lector dice dónde entró. */}
        <section className="card ws-brief" aria-labelledby={`${ids}-brief`} tabIndex={0}>
          <h2 id={`${ids}-brief`} className="pane-title">
            {isLab ? 'El lab' : `Paso ${index + 1}`}
          </h2>
          {(index === 0 || isLab) && (
            <div className="ws-intro">
              <Inline text={w.intro} />
            </div>
          )}
          <Markdown source={step.instructions} syntax={w.lang === 'html' ? 'plain' : w.lang === 'react' ? 'javascript' : w.lang} />
          <section className="ws-tests-wrap" aria-labelledby={`${ids}-tests`}>
            <h3 className="pane-title" id={`${ids}-tests`}>
              Pruebas
            </h3>
            <ol className="ws-tests">
              {step.tests.map((t, i) => {
                const r = checked?.results[i];
                const state = !r ? 'waiting' : r.passed ? 'pass' : 'fail';
                return (
                  <li key={i} className={`ws-test is-${state}`}>
                    <span className="ws-test-mark" aria-hidden="true">
                      {state === 'pass' ? '✓' : state === 'fail' ? '✗' : '·'}
                    </span>
                    <span className="ws-test-body">
                      <span className="sr-only">{state === 'pass' ? 'Pasa: ' : state === 'fail' ? 'No pasa: ' : 'Esperando: '}</span>
                      <Inline text={t.text} />
                      {state === 'fail' && i === firstFailed && (
                        <span className="ws-test-hint">
                          <strong>Pista:</strong> <Inline text={t.hint} />
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        </section>

        <section className="ws-work" aria-label="Tu código" aria-busy={busy}>
          <CodePane
            // SQL, HTML y React solo cambian la sangría del editor, que es la de JavaScript: dos espacios.
            mode={w.lang === 'sql' || w.lang === 'html' || w.lang === 'react' ? 'javascript' : w.lang}
            code={code}
            phase={phase}
            onChange={changeCode}
            onRun={check}
            onStop={stop}
            onRestore={() => setAskReset(true)}
            title="Tu código"
            language={{ name: LANG_NAMES[w.lang], note: LANG_NOTES[w.lang] }}
            runKeyText={checked?.passed ? 'sigue al paso siguiente' : 'comprueba tu código'}
            actions={
              <div className="prg-actions">
                {busy ? (
                  <button className="btn primary" type="button" onClick={stop}>
                    Detener
                  </button>
                ) : (
                  <button className="btn primary" type="button" onClick={check} disabled={!!checked?.passed && checked.code === code}>
                    Comprobar
                  </button>
                )}
                {phase === 'loading' && <span className="muted small">{LOADING[w.lang].short}</span>}
                {phase === 'running' && <span className="muted small">Corriendo tu código…</span>}
              </div>
            }
          />
          {askReset && (
            <div className="ws-confirm" role="group" aria-label="Volver al código de partida">
              <p className="small">¿Vuelves al código de partida del paso? Se pierde lo que escribiste en este paso.</p>
              <div className="prg-actions">
                <button type="button" className="btn primary small-btn" onClick={resetStep}>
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
          {checked?.passed && !final && (
            <div className="ws-pass card">
              <p className="ws-pass-title">
                <Glyph name="check" size={20} /> ¡Pasa! Tu código cumple {index === total - 1 ? `el ${kindName}` : 'el paso'}.
                {gained && gained.xp + gained.questXp > 0 && <span className="xp-amount"> +{gained.xp + gained.questXp} XP</span>}
              </p>
              {index < total - 1 ? (
                <button ref={nextButton} type="button" className="btn primary" onClick={() => goTo(index + 1)}>
                  Seguir al paso {index + 2}
                </button>
              ) : (
                <a className="btn primary" href={hrefFor({ name: 'workshops' })}>
                  Volver a los talleres
                </a>
              )}
            </div>
          )}
          {checked?.passed && <StyleComments comments={workshopComments(checked.code, w.lang)} />}
          {w.lang === 'html' && <PagePreview srcDoc={htmlPreview} what="página" />}
          {w.lang === 'react' && <PagePreview srcDoc={checked?.preview ?? null} what="componente" />}
          <ConsolePane
            lines={lines}
            placeholder={
              w.lang === 'html' ? 'Lo que se lea de tu página aparece aquí al comprobar.' : w.lang === 'react' ? 'Lo que dibuje tu componente aparece aquí al comprobar.' : 'Lo que imprima tu programa aparece aquí al comprobar.'
            }
          />
        </section>
      </div>

      {final && <Finished w={w} result={final} next={nextWorkshop} />}
    </main>
  );
}

/** Los anchos de la vista previa: los mismos con que las pruebas miran la página. */
const PREVIEW_WIDTHS = [
  { px: 390, name: 'Teléfono · 390 px' },
  { px: 600, name: '600 px' },
  { px: 1024, name: 'Computador · 1024 px' },
] as const;
const PREVIEW_HEIGHT = 320;

/** La vista previa de un taller de React: lo que dibujó el componente que el paso marca, o null si no dibujó. */
function previewOf(w: WorkshopDef, renders: readonly { preview?: boolean }[] | undefined, run: StepRun): string | null | undefined {
  return w.lang === 'react' ? reactPreview(run, renders ?? []) : undefined;
}

/**
 * La página del jugador, tal como la dibuja el navegador: la que escribió en un taller de HTML, o lo que dibujó su
 * componente en uno de React. Es la única excepción a «nunca HTML crudo» (CLAUDE.md, «Seguridad»), y por eso va solo así:
 * en un `iframe` con `sandbox` vacío (sin scripts, sin formularios que se envíen y con un origen propio, sin acceso a la
 * app), con `srcdoc` y la CSP de `previewDoc`, que no deja bajar nada. Nunca se le suma un `allow-*`. Se ve con el ancho
 * que se elija, achicada si no cabe: así un `@media` se ve como lo miran las pruebas. Muestra lo último que se comprobó,
 * no cada tecla.
 */
function PagePreview({ srcDoc, what }: { srcDoc: string | null; what: 'página' | 'componente' }) {
  const titleId = useId();
  const [width, setWidth] = useState<number>(PREVIEW_WIDTHS[0].px);
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setRoom(el.clientWidth));
    observer.observe(el);
    setRoom(el.clientWidth);
    return () => observer.disconnect();
  }, []);
  const scale = room > 0 ? Math.min(1, room / width) : 1;
  return (
    <section className="card ws-preview" aria-labelledby={titleId}>
      <h3 id={titleId} className="pane-title">
        Vista previa
      </h3>
      <fieldset className="prg-langs">
        <legend>Ancho de la vista previa</legend>
        {PREVIEW_WIDTHS.map((w) => (
          <label key={w.px} className={width === w.px ? 'prg-lang is-on' : 'prg-lang'}>
            <input type="radio" name={`${titleId}-ancho`} value={w.px} checked={width === w.px} onChange={() => setWidth(w.px)} />
            {w.name}
          </label>
        ))}
      </fieldset>
      <div ref={box} className="ws-preview-box" style={{ height: PREVIEW_HEIGHT }}>
        {srcDoc === null ? (
          <p className="muted small">{what === 'página' ? 'Tu página se ve aquí al comprobar.' : 'Lo que dibuje tu componente se ve aquí al comprobar.'}</p>
        ) : (
          <iframe
            className="ws-preview-frame"
            title={what === 'página' ? 'Vista previa de tu página' : 'Vista previa de lo que dibuja tu componente'}
            sandbox=""
            srcDoc={srcDoc}
            style={{ width, height: PREVIEW_HEIGHT / scale, transform: scale < 1 ? `scale(${scale})` : undefined }}
          />
        )}
      </div>
      {scale < 1 && <p className="muted small">Se ve achicada para que quepa: mide {width} px de ancho.</p>}
    </section>
  );
}

/**
 * Al pasar un paso, uno o dos comentarios sobre el estilo del código, con las reglas de los comentarios del banco. No
 * bloquean ni quitan nada: el paso ya pasó. Sin nada que comentar no se muestra nada, para no llenar cada paso de ruido.
 */
function StyleComments({ comments }: { comments: Comment[] }) {
  const titleId = useId();
  if (comments.length === 0) return null;
  return (
    <section className="card ws-comments" aria-labelledby={titleId}>
      <h3 id={titleId} className="pane-title">
        Para escribirlo mejor
      </h3>
      <p className="muted small">El paso ya pasó: esto no lo cambia, es una idea para la próxima.</p>
      <ul>
        {comments.map((c) => (
          <li key={c.id}>
            <span className="pill">{c.kind === 'sugerencia' ? 'Sugerencia' : 'Nota'}</span> <Inline text={c.text} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** El cierre de un taller o un lab terminado por primera vez: lo ganado y qué sigue. */
function Finished({ w, result, next }: { w: WorkshopDef; result: AppliedResult; next?: WorkshopDef }) {
  const { tracks, progress } = useGame();
  const titleId = useId();
  const line = useMascotLine('celebra', `taller|${w.id}`);
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: false });
  }, []);
  const track = tracks.find((t) => t.id === w.trackId);
  const trackDone = useMemo(
    () => WORKSHOPS.filter((x) => x.trackId === w.trackId).every((x) => isWorkshopDone(progress.workshops, { id: x.id, steps: x.steps.length })),
    [progress.workshops, w.trackId],
  );
  return (
    <section className="card result-card ws-finished" aria-labelledby={titleId}>
      <MascotSays mood="celebrando" line={line} />
      <h2 id={titleId} ref={ref} tabIndex={-1}>
        {w.kind === 'lab' ? `¡Lab terminado: ${w.title}!` : `¡Taller terminado: ${w.title}!`}
      </h2>
      <XpGain result={result} />
      <DayChips result={result} />
      <NewAchievements result={result} />
      <NewMedals result={result} />
      {trackDone && track && (
        <p className="muted">
          Terminaste los proyectos de {track.name}: son parte de su <a href={hrefFor({ name: 'certification', trackId: track.id })}>certificación</a>.
        </p>
      )}
      <div className="result-actions">
        {next ? (
          <a className="btn primary big" href={hrefFor({ name: 'workshop', workshopId: next.id })}>
            Seguir: {KIND_NAMES[next.kind].toLowerCase()} {next.title}
          </a>
        ) : null}
        <a className={`btn ${next ? 'ghost' : 'primary big'}`} href={hrefFor({ name: 'workshops' })}>
          Volver a los talleres
        </a>
      </div>
    </section>
  );
}
