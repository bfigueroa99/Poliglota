// La pantalla de un puzzle (`#puzzle-tipo--id`): el tipo en el h1, el título en un h2, el «Cómo se juega» (abierto
// la primera vez que se juega ese tipo), el componente del tipo y, al resolverlo, un aviso con las estrellas, la XP y
// los botones para seguir. El componente queda montado debajo del aviso: cada tipo muestra ahí lo suyo (las pistas
// explicadas, la revancha, el reinicio, la línea para copiar). «Salir» está siempre arriba.

import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import { applyPuzzle, dayOf, puzzleSeconds, type AppliedResult } from '../core/game';
import { boostsLeft } from '../core/quests';
import { isPuzzleUnlocked, puzzleOpensWith } from '../core/unlocks';
import { findPuzzle, puzzleAfter } from '../puzzles';
import { isPuzzleOpen } from '../puzzles/catalog';
import { openingText } from '../puzzles/transmisiones/rules';
import type { PuzzleDef, PuzzleKind, PuzzleResult } from '../puzzles/types';
import { hrefFor, useGame } from '../state';
import { Stars } from '../ui/common';
import { useFocusTitleOnMount } from '../ui/focus';
import { Medal } from '../ui/Icons';
import { MascotSays, useMascotLine } from '../ui/Mascot';
import { plural } from '../ui/plural';
import { play } from '../ui/sound';
import { opensWithText } from '../ui/Unlocks';
import { DayChips, NewAchievements, NewMedals, wonMedal, XpGain } from './Player';
import { DifficultyTag, HowTo, KIND_LOOK } from './Puzzles';

export function PuzzlePlay({ kind, puzzleId }: { kind: string; puzzleId: string }) {
  useFocusTitleOnMount();
  const { progress, tracks } = useGame();
  const found = findPuzzle(kind, puzzleId);
  if (!found) {
    return (
      <main className="page narrow">
        <h1>Ese puzzle no existe</h1>
        <p className="muted">Puede que el enlace esté mal escrito. Todos los puzzles están en la sección.</p>
        <a className="btn primary" href={hrefFor({ name: 'puzzles' })}>
          Volver a Puzzles
        </a>
      </main>
    );
  }
  if (!isPuzzleOpen(found.puzzle, dayOf(new Date()))) {
    // Una Transmisión de otro día: el enlace existe, pero todavía no se juega.
    return (
      <main className="page narrow">
        <h1>{found.kind.name}</h1>
        <h2>{found.puzzle.title}</h2>
        <p className="muted">Esta transmisión llega el {openingText(found.puzzle.opensOn!)}. Llega una por día: vuelve ese día y estará aquí.</p>
        <a className="btn primary" href={hrefFor({ name: 'puzzles' })}>
          Volver a Puzzles
        </a>
      </main>
    );
  }
  if (!isPuzzleUnlocked(progress, found.kind.id, found.puzzle.id, tracks)) {
    // Un enlace directo a uno que el camino todavía no abre: dice qué nivel falta y lleva a su pista.
    const opens = puzzleOpensWith(progress, found.kind.id, found.puzzle.id, tracks);
    return (
      <main className="page narrow">
        <h1>{found.kind.name}</h1>
        <h2>{found.puzzle.title}</h2>
        <p className="muted">Este puzzle todavía está cerrado. {opensWithText(opens)}.</p>
        <div className="hero-actions">
          {opens && (
            <a className="btn primary" href={hrefFor({ name: 'track', trackId: opens.trackId })}>
              Ir a {opens.trackName}
            </a>
          )}
          <a className={opens ? 'btn ghost' : 'btn primary'} href={hrefFor({ name: 'puzzles' })}>
            Volver a Puzzles
          </a>
        </div>
      </main>
    );
  }
  // Otro puzzle es otra pantalla: el aviso y el intento empiezan de cero.
  return <PuzzleScreen key={`${found.kind.id}/${found.puzzle.id}`} kind={found.kind} puzzle={found.puzzle} />;
}

/** Cómo salió la última vez que se resolvió en esta pantalla. */
interface Solved {
  result: PuzzleResult;
  applied: AppliedResult;
  /** Las mejores estrellas de antes de esta vuelta (undefined: era la primera vez). */
  before: 1 | 2 | 3 | undefined;
}

function PuzzleScreen({ kind, puzzle }: { kind: PuzzleKind; puzzle: PuzzleDef }) {
  const { progress, setProgress, tracks } = useGame();
  const key = `${kind.id}/${puzzle.id}`;
  // «Jugar de nuevo» remonta el componente con otra `key`: así cada tipo vuelve a empezar como la primera vez.
  const [attempt, setAttempt] = useState(0);
  const [solved, setSolved] = useState<Solved | null>(null);
  const [say, setSay] = useState('');
  // El «Cómo se juega» se abre solo si todavía no se resolvió ningún puzzle de este tipo; después queda como se deje.
  const [firstOfKind] = useState(() => !Object.keys(progress.puzzles ?? {}).some((k) => k.startsWith(`${kind.id}/`)));
  // Lo último del progreso y de las pistas, para `onSolved`: un tipo puede guardar la función que recibió (y llamarla
  // en una revancha) aunque el progreso haya cambiado desde entonces. Así cada vuelta parte de lo último guardado.
  const latest = useRef({ progress, tracks });
  useLayoutEffect(() => {
    latest.current = { progress, tracks };
  }, [progress, tracks]);
  // Desde cuándo se juega esta vuelta, para la misión de tiempo.
  const startedAt = useRef(Date.now());

  const onSolved = useCallback(
    (result: PuzzleResult) => {
      const now = new Date();
      const prev = latest.current.progress;
      const before = prev.puzzles?.[key]?.stars;
      const seconds = puzzleSeconds(startedAt.current, now.getTime(), puzzle.difficulty);
      startedAt.current = now.getTime();
      const applied = applyPuzzle(prev, { kind: kind.id, puzzleId: puzzle.id, difficulty: puzzle.difficulty, stars: result.stars, seconds }, latest.current.tracks, now);
      latest.current = { ...latest.current, progress: applied.progress };
      setProgress(applied.progress);
      setSolved({ result, applied, before });
      setSay(xpSentence(applied, result, before));
      play('win');
    },
    [key, kind.id, puzzle.id, puzzle.difficulty, setProgress],
  );

  // Al remontar, el laberinto y el fantasma toman el foco solos; si no (el aviso con su botón desaparece), va al
  // título del puzzle, para no dejarlo perdido en el <body>.
  const titleRef = useRef<HTMLHeadingElement>(null);
  const again = () => {
    setAttempt((n) => n + 1);
    setSolved(null);
    setSay('');
    startedAt.current = Date.now();
    window.requestAnimationFrame(() => {
      if (!document.activeElement || document.activeElement === document.body) titleRef.current?.focus();
    });
  };

  const look = KIND_LOOK[kind.id];
  const best = progress.puzzles?.[key]?.stars;
  const index = kind.puzzles.findIndex((p) => p.id === puzzle.id);
  const Component = kind.Component;
  return (
    <main className={`page narrow puzzle-page${kind.id === 'banco' ? ' puzzle-wide' : ''}`}>
      <header className="puzzle-bar">
        <a className="btn ghost small-btn puzzle-exit" href={hrefFor({ name: 'puzzles' })}>
          <span aria-hidden="true">✕</span> Salir
        </a>
        <span className="puzzle-bar-pos muted small">
          {index + 1} de {kind.puzzles.length}
        </span>
        {boostsLeft(progress) > 0 && (
          <span className="pill boost" title="Por cumplir las tres misiones de un día">
            XP doble
          </span>
        )}
        {best && (
          <span className="puzzle-bar-best small">
            Tu mejor: <Stars count={best} size="sm" />
          </span>
        )}
      </header>
      <div className="puzzle-head">
        <h1 className="puzzle-kind-title">
          <Medal glyph={look.glyph} kind={look.tone} size={36} />
          {kind.name}
        </h1>
        <h2 className="puzzle-title" tabIndex={-1} ref={titleRef}>
          {puzzle.title}
        </h2>
        <DifficultyTag level={puzzle.difficulty} />
      </div>
      <HowTo kind={kind} open={firstOfKind} />
      <Component key={attempt} puzzle={puzzle} onSolved={onSolved} />
      {solved && <SolvedNote solved={solved} puzzleKey={key} next={puzzleAfter(kind.id, puzzle.id, dayOf(new Date()), (r) => isPuzzleUnlocked(progress, r.kind.id, r.puzzle.id, tracks))} onAgain={again} />}
      <p className="sr-only" role="status">
        {say}
      </p>
    </main>
  );
}

/** Por qué una vuelta no dio XP: repetir sin mejorar no da (core/game.ts, puzzleXp). */
function noXpReason(result: PuzzleResult, before: Solved['before']): string {
  return before !== undefined && result.stars < before
    ? `Sin XP esta vez: tu mejor marca sigue en ${plural(before, 'estrella')}.`
    : 'Sin XP esta vez: ya lo habías resuelto así. Mejora tus estrellas para ganar más.';
}

/** Lo que oye un lector de pantalla al resolverlo: el componente ya anunció las estrellas; aquí, la XP y las monedas. */
function xpSentence(applied: AppliedResult, result: PuzzleResult, before: Solved['before']): string {
  const gained = applied.xp + applied.questXp;
  const coins = applied.coins > 0 ? ` y ${plural(applied.coins, 'moneda')}` : '';
  return gained > 0 ? `Ganaste ${gained} XP${coins}.` : noXpReason(result, before);
}

function SolvedNote({ solved, puzzleKey, next, onAgain }: { solved: Solved; puzzleKey: string; next: ReturnType<typeof puzzleAfter>; onAgain: () => void }) {
  const { result, applied, before } = solved;
  const first = before === undefined;
  const improved = !first && result.stars > before;
  const title = first ? '¡Puzzle resuelto!' : improved ? '¡Mejoraste tus estrellas!' : 'Resuelto otra vez';
  const line = useMascotLine(result.stars === 3 ? 'celebra' : 'anima', `${puzzleKey}|${applied.progress.xp}`);
  const titleId = useId();
  return (
    <section className="card puzzle-solved" aria-labelledby={titleId}>
      {!wonMedal(applied) && <MascotSays mood={result.stars === 3 ? 'celebrando' : 'contento'} size={64} line={line} />}
      <h2 id={titleId}>{title}</h2>
      <div className="puzzle-solved-score">
        <Stars count={result.stars} size="lg" />
        {/* Algunos tipos escriben el detalle en minúscula («sin revelar casillas»): aquí va como oración. */}
        <p>{result.detail.charAt(0).toUpperCase() + result.detail.slice(1)}</p>
      </div>
      <XpGain result={applied} />
      {/* Un cero sin explicación parece un error. */}
      {applied.xp === 0 && <p className="muted small xp-note">{noXpReason(result, before)}</p>}
      <DayChips result={applied} />
      <NewMedals result={applied} />
      <NewAchievements result={applied} />
      <div className="result-actions">
        {next && (
          <a className="btn primary big" href={hrefFor({ name: 'puzzle', kind: next.kind.id, puzzleId: next.puzzle.id })}>
            Siguiente puzzle
          </a>
        )}
        <div className="result-secondary">
          <button className="btn ghost" type="button" onClick={onAgain}>
            Jugar de nuevo
          </button>
          <a className={next ? 'btn ghost' : 'btn primary'} href={hrefFor({ name: 'puzzles' })}>
            Volver a Puzzles
          </a>
        </div>
      </div>
    </section>
  );
}
