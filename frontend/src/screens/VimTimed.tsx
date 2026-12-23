// La ronda contra el reloj de Vim, en Práctica: cinco retos de los niveles ya jugados con un cronómetro que solo corre
// mientras se resuelven. Sin vidas, sin tope de tiempo, sin XP ni racha: se compite con la marca propia, que queda en
// este dispositivo. Las reglas (qué retos salen y cuándo hay marca), en core/vimRound.ts.

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { loadVimRecord, saveVimRecord } from '../core/storage';
import type { VimExercise } from '../core/types';
import { bestRecord, formatTime, pickRound, playedVimExercises, recordRound, ROUND_SIZE, type ChallengeRun, type RoundOutcome, type VimRecord } from '../core/vimRound';
import { VimChallenge, vimVerdict } from '../exercises/VimChallenge';
import { hrefFor, useFullTrack, useGame } from '../state';
import { Inline } from '../ui/Markdown';
import { plural } from '../ui/plural';
import { play } from '../ui/sound';

/** Cada cuánto se mira el reloj mientras corre: muestra segundos enteros, así que basta para que no se salte ninguno. */
const TICK_MS = 250;

interface Round {
  /** Otra ronda monta los retos de nuevo aunque se repitan. */
  id: number;
  challenges: VimExercise[];
  /** Los retos ya resueltos, en orden. */
  runs: ChallengeRun[];
  /** `playing`, resolviendo; `solved`, leyendo la corrección con el reloj detenido; `done`, el resultado. */
  phase: 'playing' | 'solved' | 'done';
  /** El reto en pantalla. */
  index: number;
  /** Se pidió ver la solución del reto en pantalla. */
  sawSolution: boolean;
  /** Cuándo empezó el reto en pantalla (`performance.now()`). */
  startedAt: number;
}

const withKeys = (r: VimRecord) => `${formatTime(r.ms)} con ${plural(r.keys, 'tecla')}`;

/** Qué pasó con la marca, en una frase. */
function outcomeLine(o: RoundOutcome): string {
  switch (o.kind) {
    case 'first':
      return `Primera marca: ${withKeys(o.run)}.`;
    case 'beaten':
      return `¡Nueva marca! ${withKeys(o.run)} (antes, ${formatTime(o.previous.ms)}).`;
    case 'kept':
      return `Esta vez, ${withKeys(o.run)}. Tu marca sigue en ${formatTime(o.record.ms)}.`;
    case 'assisted':
      return `Esta vez, ${withKeys(o.run)}. No cuenta para la marca porque viste una solución.`;
  }
}

export function VimTimed({ onRunning }: { onRunning: (running: boolean) => void }) {
  const { progress } = useGame();
  const vim = useFullTrack('vim');
  const pool = useMemo(() => (vim ? playedVimExercises(vim, progress.levels) : []), [vim, progress.levels]);
  const [record, setRecord] = useState<VimRecord | null>(loadVimRecord);
  const [round, setRound] = useState<Round | null>(null);
  const [outcome, setOutcome] = useState<RoundOutcome | null>(null);
  const titleId = useId();
  const card = useRef<HTMLElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const resultTitle = useRef<HTMLHeadingElement>(null);
  const left = useRef(false);

  const phase = round?.phase ?? 'idle';
  const index = round?.index ?? 0;

  // El foco sigue a la ronda, así se juega entera con el teclado: el editor se enfoca solo en cada reto; resuelto, el
  // botón que sigue; al final, el título del resultado; al dejarla, el botón de empezar.
  useLayoutEffect(() => {
    if (phase === 'solved') nextButton.current?.focus({ preventScroll: true });
    if (phase === 'done') resultTitle.current?.focus({ preventScroll: true });
    if (phase === 'idle' && left.current) startButton.current?.focus();
    // Cada reto y el resultado se leen desde arriba: lo que estaba antes del reto pudo ser más alto.
    if (phase === 'playing' || phase === 'done') card.current?.scrollIntoView?.({ block: 'start' });
    // La corrección empuja el botón hacia abajo: queda a la vista sin mover lo que ya se ve.
    if (phase === 'solved') nextButton.current?.scrollIntoView?.({ block: 'nearest' });
  }, [phase, index]);

  // Al pedir la solución, su botón desaparece: el foco vuelve al editor, donde se escribe.
  const sawSolution = round?.sawSolution ?? false;
  useLayoutEffect(() => {
    if (phase === 'playing' && sawSolution) card.current?.querySelector('textarea')?.focus({ preventScroll: true });
  }, [phase, sawSolution]);

  const start = () => {
    const challenges = pickRound(pool, Math.random);
    if (challenges.length === 0) return;
    setOutcome(null);
    setRound((r) => ({ id: (r?.id ?? 0) + 1, challenges, runs: [], phase: 'playing', index: 0, sawSolution: false, startedAt: performance.now() }));
    onRunning(true);
  };

  const solved = (keys: number) => {
    if (!round) return;
    const run: ChallengeRun = { ms: performance.now() - round.startedAt, keys, par: round.challenges[round.index].par, sawSolution: round.sawSolution };
    play('good');
    setRound({ ...round, phase: 'solved', runs: [...round.runs, run] });
  };

  const next = () => {
    if (!round) return;
    if (round.index + 1 < ROUND_SIZE) {
      setRound({ ...round, phase: 'playing', index: round.index + 1, sawSolution: false, startedAt: performance.now() });
      return;
    }
    // La marca se lee de lo guardado, porque otra pestaña pudo haberla movido, junto con la de esta sesión: con el
    // almacenamiento lleno lo guardado no avanza, y una ronda más lenta pasaría por la primera marca.
    const stored = loadVimRecord();
    const result = recordRound(bestRecord(stored, record), round.runs);
    if (result.record && result.record !== stored) saveVimRecord(result.record);
    setRecord(result.record);
    setOutcome(result.outcome);
    setRound({ ...round, phase: 'done' });
    if (result.outcome.kind === 'first' || result.outcome.kind === 'beaten') play('win');
  };

  const leave = () => {
    left.current = true;
    setRound(null);
    setOutcome(null);
    onRunning(false);
  };

  const ex = round?.challenges[index];
  const last = round?.runs[round.runs.length - 1];
  const spent = round?.runs.reduce((s, r) => s + r.ms, 0) ?? 0;

  return (
    <section ref={card} className="card vim-timed" aria-labelledby={titleId}>
      <div className="pane-title">
        <h2 id={titleId}>Contra el reloj</h2>
        {round && phase !== 'done' && (
          <button className="link-btn" type="button" onClick={leave}>Dejar la ronda</button>
        )}
      </div>

      {!round && (
        <>
          <p>
            Cinco retos de los niveles que ya jugaste, de corto a largo, con un cronómetro. No hay vidas ni tope de tiempo: solo
            compites con tu propia marca.
          </p>
          {vim && pool.length < ROUND_SIZE ? (
            <>
              <p className="muted">Termina el primer nivel de Vim para tener retos aquí.</p>
              <a className="btn ghost" href={hrefFor({ name: 'track', trackId: 'vim' })}>Ir a la pista de Vim</a>
            </>
          ) : (
            <>
              <p className="muted small">
                {record ? `Tu mejor marca en este dispositivo: ${withKeys(record)}.` : 'Todavía no tienes una marca en este dispositivo.'}
              </p>
              <button ref={startButton} className="btn primary" type="button" onClick={start} disabled={!vim}>Empezar la ronda</button>
            </>
          )}
        </>
      )}

      {round && phase !== 'done' && (
        <div className="vim-timed-bar">
          <Clock spent={spent} since={phase === 'playing' ? round.startedAt : null} />
          <span className="muted small">{record ? `Tu marca: ${formatTime(record.ms)}` : 'Sin marca todavía'}</span>
        </div>
      )}

      {round && phase === 'done' && <h3 ref={resultTitle} tabIndex={-1}>Resultado</h3>}

      {/* Una sola región para toda la ronda: un lector de pantalla anuncia lo que cambia en una que ya estaba. El reloj
          queda fuera: leería cada segundo. */}
      <p role="status" aria-label="La ronda" className={outcome?.kind === 'beaten' || outcome?.kind === 'first' ? 'vim-timed-status record-new' : 'vim-timed-status'}>
        {phase === 'playing' && `Reto ${index + 1} de ${ROUND_SIZE}`}
        {phase === 'solved' && last && `Reto ${index + 1} de ${ROUND_SIZE}, resuelto en ${formatTime(last.ms)}`}
        {outcome && outcomeLine(outcome)}
      </p>

      {round && ex && phase !== 'done' && (
        <div key={`${round.id}-${index}`}>
          <h3 className="prompt"><Inline text={ex.prompt} /></h3>
          <VimChallenge
            ex={ex}
            locked={phase === 'solved'}
            showSolution={phase === 'solved' || sawSolution}
            onSolved={({ keys }) => solved(keys)}
            onGiveUp={() => setRound({ ...round, sawSolution: true })}
            giveUpCost="la ronda no deja marca"
            steadyHint
          />
          {phase === 'solved' && last && (
            <>
              <p className="banner goal">{vimVerdict(last.keys, ex, last.sawSolution)}</p>
              {/* El Enter que resuelve un reto (los de `:` terminan en Enter) sigue apretado cuando el foco llega aquí:
                  sus repeticiones no pasan al siguiente sin haber leído la corrección. */}
              <button ref={nextButton} className="btn primary" type="button" onClick={next} onKeyDown={(e) => e.repeat && e.preventDefault()}>
                {index + 1 < ROUND_SIZE ? 'Siguiente reto' : 'Ver el resultado'}
              </button>
            </>
          )}
        </div>
      )}

      {round && phase === 'done' && (
        <>
          <ol className="vim-timed-runs" aria-label="Los cinco retos">
            {round.runs.map((r, i) => (
              <li key={i}>
                <span className="vim-timed-prompt"><Inline text={round.challenges[i].prompt} /></span>
                <span className="muted small">
                  {formatTime(r.ms)} · {plural(r.keys, 'tecla')} (par {r.par}){r.sawSolution && ' · con la solución a la vista'}
                </span>
              </li>
            ))}
          </ol>
          <div className="vim-timed-actions">
            <button className="btn primary" type="button" onClick={start}>Otra ronda</button>
            <button className="btn ghost" type="button" onClick={leave}>Volver a Vim libre</button>
          </div>
        </>
      )}
    </section>
  );
}

/** El cronómetro: lo de los retos resueltos más, si uno está en curso, lo que lleva. En segundos enteros. */
function Clock({ spent, since }: { spent: number; since: number | null }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (since === null) return;
    const id = window.setInterval(() => tick((n) => n + 1), TICK_MS);
    return () => window.clearInterval(id);
  }, [since]);
  const seconds = Math.floor((spent + (since === null ? 0 : Math.max(0, performance.now() - since))) / 1000);
  return (
    <span className="vim-timed-clock" role="timer" aria-label="Tiempo de la ronda">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </span>
  );
}
