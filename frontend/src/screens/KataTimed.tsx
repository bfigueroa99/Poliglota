// La ronda de katas contra el reloj, en Práctica, «Código» (#316): tres katas del Banco de pruebas, las mismas para todos
// ese día, con un cronómetro que corre desde la primera y se para al pasar la tercera. Rendirse en una suma un castigo y
// pasa a la siguiente. Sin XP, racha ni ranking: se compite con la marca propia de cada lenguaje, que queda en este
// dispositivo. Las reglas, en core/kataRound.ts; cada kata, en KataTurn.tsx.

import { lazy, Suspense, useId, useLayoutEffect, useRef, useState } from 'react';
import { dayOf } from '../core/game';
import { GIVE_UP_MS, KATA_ROUND, KATA_ROUND_LANGS, kataRoundLine, kataRoundOf, recordKataRound, runTime, type KataRecords, type KataRoundLang, type KataRoundOutcome, type KataRun } from '../core/kataRound';
import { loadKataRecords, saveKataRecords } from '../core/storage';
import { isPuzzleUnlocked } from '../core/unlocks';
import { formatTime } from '../core/vimRound';
import { loading } from '../pwa/loading';
import { KATA_LIST } from '../puzzles/banco/list';
import '../puzzles/codigo/programa.css';
import type { PuzzleDef } from '../puzzles/types';
import { hrefFor, useGame } from '../state';
import { play } from '../ui/sound';
import { RoundClock } from './RoundClock';

const KataTurn = lazy(() => loading(import('./KataTurn')));

const LANG_NAMES: Record<KataRoundLang, string> = { javascript: 'JavaScript', python: 'Python' };
const GIVE_UP_COST = `suma ${GIVE_UP_MS / 60_000} min`;
const TOTAL = KATA_ROUND.length;

interface Round {
  /** Otra ronda monta las katas de nuevo aunque sean las mismas. */
  id: number;
  lang: KataRoundLang;
  katas: PuzzleDef[];
  /** Las que ya pasaron o se dejaron, en orden: la que sigue es la de ahora. */
  runs: KataRun[];
  /** Desde cuándo corre la kata en pantalla (`performance.now()`), o, detenido el reloj, cuánto lleva. */
  clock: { since: number } | { held: number };
}

const elapsed = (r: Round) => ('since' in r.clock ? performance.now() - r.clock.since : r.clock.held);

export function KataTimed({ onRunning }: { onRunning: (running: boolean) => void }) {
  const { progress, tracks } = useGame();
  const ids = useId();
  const [lang, setLang] = useState<KataRoundLang>('javascript');
  const [records, setRecords] = useState<KataRecords>(loadKataRecords);
  const [round, setRound] = useState<Round | null>(null);
  const [outcome, setOutcome] = useState<KataRoundOutcome | null>(null);
  const card = useRef<HTMLElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const resultTitle = useRef<HTMLHeadingElement>(null);
  const left = useRef(false);
  // Lo último de la ronda: la kata avisa que pasó desde una corrida que empezó antes, y entretanto pudo cambiar el reloj.
  const latest = useRef({ round, records });
  useLayoutEffect(() => {
    latest.current = { round, records };
  });

  const index = round?.runs.length ?? 0;
  const phase = !round ? 'idle' : outcome ? 'done' : 'playing';

  // El foco sigue a la ronda: cada kata lo lleva a su título (KataTurn.tsx); al final, al del resultado; al dejarla, al
  // botón de empezar. Y cada una se lee desde arriba.
  useLayoutEffect(() => {
    if (phase === 'done') resultTitle.current?.focus({ preventScroll: true });
    if (phase === 'idle' && left.current) startButton.current?.focus();
    if (phase !== 'idle') card.current?.scrollIntoView?.({ block: 'start' });
  }, [phase, index]);

  const start = () => {
    const katas = kataRoundOf(KATA_LIST, dayOf(new Date()));
    if (katas.length === 0) return;
    setOutcome(null);
    // Detenido hasta que la primera kata esté a la vista: la primera vez hay que bajarla.
    setRound((r) => ({ id: (r?.id ?? 0) + 1, lang, katas, runs: [], clock: { held: 0 } }));
    onRunning(true);
  };

  const hold = (held: boolean) => {
    setRound((r) => {
      if (!r || held === 'held' in r.clock) return r;
      return { ...r, clock: held ? { held: elapsed(r) } : { since: performance.now() - elapsed(r) } };
    });
  };

  const finishKata = (gaveUp: boolean) => {
    const { round, records } = latest.current;
    if (!round) return;
    const runs = [...round.runs, { ms: elapsed(round), gaveUp }];
    if (runs.length < TOTAL) {
      if (!gaveUp) play('good');
      setRound({ ...round, runs, clock: { held: 0 } });
      return;
    }
    // La marca se lee de lo guardado, porque otra pestaña pudo haberla movido; sin almacenamiento, la de esta sesión.
    const stored = loadKataRecords();
    const known = [stored[round.lang], records[round.lang]].filter((n) => n !== undefined);
    const result = recordKataRound(known.length > 0 ? Math.min(...known) : undefined, runs);
    const next = result.record === undefined ? { ...records, ...stored } : { ...records, ...stored, [round.lang]: result.record };
    if (next[round.lang] !== stored[round.lang]) saveKataRecords(next);
    setRecords(next);
    setOutcome(result.outcome);
    setRound({ ...round, runs, clock: { held: 0 } });
    play(result.outcome.kind === 'first' || result.outcome.kind === 'beaten' ? 'win' : 'good');
  };

  const leave = () => {
    left.current = true;
    setRound(null);
    setOutcome(null);
    onRunning(false);
  };

  const best = records[round?.lang ?? lang];
  const kata = round?.katas[index];
  const last = round?.runs[index - 1];

  return (
    <section ref={card} className="card kata-timed" aria-labelledby={`${ids}-title`}>
      <div className="pane-title">
        <h2 id={`${ids}-title`}>Ronda contra el reloj</h2>
        {phase === 'playing' && (
          <button className="link-btn" type="button" onClick={leave}>Dejar la ronda</button>
        )}
      </div>

      {!round && (
        <>
          <p>
            Tres katas del Banco de pruebas, dos fáciles y una media, con un cronómetro. Cambian cada día. No hay tope de tiempo ni
            XP: solo compites con tu propia marca.
          </p>
          <p className="muted small">
            Rendirse en una {GIVE_UP_COST} y pasa a la siguiente. Si sales de «Código» o cierras la página, la ronda se pierde.
          </p>
          <fieldset className="prg-langs">
            <legend>Lenguaje</legend>
            {KATA_ROUND_LANGS.map((l) => (
              <label key={l} className={lang === l ? 'prg-lang is-on' : 'prg-lang'}>
                <input type="radio" name={`${ids}-lang`} value={l} checked={lang === l} onChange={() => setLang(l)} />
                {LANG_NAMES[l]}
              </label>
            ))}
          </fieldset>
          <p className="muted small">
            {best ? `Tu mejor marca en ${LANG_NAMES[lang]} en este dispositivo: ${formatTime(best)}.` : `Todavía no tienes una marca en ${LANG_NAMES[lang]} en este dispositivo.`}
          </p>
          <button ref={startButton} className="btn primary" type="button" onClick={start}>Empezar la ronda</button>
        </>
      )}

      {round && phase === 'playing' && (
        <div className="timed-bar">
          <RoundClock
            spent={round.runs.reduce((s, r) => s + runTime(r), 'held' in round.clock ? round.clock.held : 0)}
            since={'since' in round.clock ? round.clock.since : null}
          />
          <span className="muted small">{best ? `Tu marca: ${formatTime(best)}` : 'Sin marca todavía'}</span>
        </div>
      )}

      {phase === 'done' && <h3 ref={resultTitle} tabIndex={-1}>Resultado</h3>}

      {/* Una sola región para toda la ronda, montada desde antes: así se anuncia lo que cambia. El tiempo solo se dice al
          final; el reloj queda fuera. */}
      <p role="status" aria-label="La ronda" className={outcome?.kind === 'beaten' || outcome?.kind === 'first' ? 'timed-status record-new' : 'timed-status'}>
        {phase === 'playing' && `${last ? (last.gaveUp ? 'Esa quedó sin resolver. ' : '¡Pasó! ') : ''}Kata ${index + 1} de ${TOTAL}`}
        {round && outcome && kataRoundLine(outcome, LANG_NAMES[round.lang])}
      </p>

      {round && kata && (
        <Suspense fallback={<p className="muted">Cargando la kata: el reloj espera…</p>}>
          <KataTurn key={`${round.id}-${index}`} kataId={kata.id} lang={round.lang} onHold={hold} onPassed={() => finishKata(false)} onGiveUp={() => finishKata(true)} giveUpCost={GIVE_UP_COST} />
        </Suspense>
      )}

      {round && phase === 'done' && (
        <>
          <ol className="timed-runs" aria-label="Las tres katas">
            {round.runs.map((r, i) => (
              <li key={round.katas[i].id}>
                {/* La ronda las trae todas; el enlace, solo a las que el camino ya abrió en el Banco. */}
                {isPuzzleUnlocked(progress, 'banco', round.katas[i].id, tracks) ? (
                  <a href={hrefFor({ name: 'puzzle', kind: 'banco', puzzleId: round.katas[i].id })}>{round.katas[i].title}</a>
                ) : (
                  <strong>{round.katas[i].title}</strong>
                )}
                <span className="muted small">
                  {formatTime(r.ms)}
                  {r.gaveUp && ` + ${GIVE_UP_MS / 60_000} min por rendirte`}
                </span>
              </li>
            ))}
          </ol>
          <p className="muted small">En el Banco de pruebas están las soluciones de cada una, y ahí sí dan XP.</p>
          <div className="timed-actions">
            <button className="btn primary" type="button" onClick={start}>Otra ronda</button>
            <button className="btn ghost" type="button" onClick={leave}>Volver a Código</button>
          </div>
        </>
      )}
    </section>
  );
}
