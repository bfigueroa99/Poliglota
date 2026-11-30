// Una partida: la lección, los ejercicios (con vidas, combo y reintentos al final de la cola) y el resultado.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { allLevels, applyOutcome, isUnlocked, type AppliedResult } from '../core/game';
import type { Exercise, Level, Track } from '../core/types';
import { TypingChallenge } from '../exercises/TypingChallenge';
import { VimChallenge, type VimSolved } from '../exercises/VimChallenge';
import { DEFAULT_MIN_ACCURACY, typingVerdict, type TypingStats } from '../core/typing';
import {
  BugView,
  ChoiceView,
  InputView,
  OrderView,
  correctAnswerText,
  emptyAnswer,
  grade,
  isAnswered,
  type AnswerValue,
} from '../exercises/views';
import { hrefFor, navigate, useGame, useTrack } from '../state';
import { CodeBlock } from '../ui/Code';
import { Bolt, Confetti, Flame, Hearts, ProgressBar, Stars, TrackBadge } from '../ui/common';
import { Inline, Markdown } from '../ui/Markdown';
import { play } from '../ui/sound';

type Phase = 'lesson' | 'play' | 'done' | 'failed';

interface Turn {
  index: number;
  attempt: number;
  value: AnswerValue | null;
  revealed: boolean;
  correct: boolean | null;
  hint: boolean;
  /** Reto de Vim: se vio la solución (ya costó una vida). */
  gaveUp: boolean;
  vimKeys: number | null;
  /** Mecanografía: los números con que se terminó. */
  typing: TypingStats | null;
}

const KIND_LABEL: Record<Exercise['kind'], string> = {
  choice: 'Elige la respuesta',
  input: 'Escribe la respuesta',
  order: 'Ordena las líneas',
  bug: 'Encuentra el error',
  vim: 'Reto de Vim',
  typing: 'Mecanografía',
};

export function LevelPlayer({ trackId, levelId }: { trackId: string; levelId: string }) {
  const { progress } = useGame();
  const track = useTrack(trackId);
  const level = track ? allLevels(track).find((l) => l.id === levelId) : undefined;
  if (!track || !level) {
    return (
      <main className="page narrow">
        <p>No encontré ese nivel.</p>
        <a className="btn" href={hrefFor({ name: 'home' })}>Volver al inicio</a>
      </main>
    );
  }
  if (!isUnlocked(progress, track, level.id)) {
    return (
      <main className="page narrow">
        <p>Este nivel todavía está bloqueado: termina el anterior para abrirlo.</p>
        <a className="btn" href={hrefFor({ name: 'track', trackId })}>Volver al mapa</a>
      </main>
    );
  }
  // La clave reinicia la partida al cambiar de nivel.
  return <Game key={`${trackId}/${levelId}`} track={track} level={level} />;
}

function Game({ track, level }: { track: Track; level: Level }) {
  const { progress, setProgress, tracks } = useGame();
  const maxHearts = level.boss ? 4 : 3;
  const total = level.exercises.length;

  const [phase, setPhase] = useState<Phase>('lesson');
  const [queue, setQueue] = useState<number[]>(() => level.exercises.map((_, i) => i));
  const [turn, setTurn] = useState<Turn>(() => newTurn(level, 0, 0));
  const [hearts, setHearts] = useState(maxHearts);
  const [solved, setSolved] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [overPar, setOverPar] = useState(0);
  const [underPar, setUnderPar] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [result, setResult] = useState<AppliedResult | null>(null);
  const attempts = useRef(0);

  const ex = level.exercises[turn.index];

  const loseHeart = useCallback(() => {
    setHearts((h) => h - 1);
    setMistakes((m) => m + 1);
    setCombo(0);
  }, []);

  const check = useCallback(() => {
    if (turn.revealed || ex.kind === 'vim' || !isAnswered(ex, turn.value)) return;
    const ok = grade(ex, turn.value);
    setTurn((t) => ({ ...t, revealed: true, correct: ok }));
    if (ok) {
      play('good');
      setSolved((s) => s + 1);
      setCombo((c) => {
        setMaxCombo((m) => Math.max(m, c + 1));
        return c + 1;
      });
    } else {
      play('bad');
      loseHeart();
    }
  }, [turn, ex, loseHeart]);

  const onVimSolved = useCallback(
    ({ keys }: VimSolved) => {
      if (ex.kind !== 'vim') return;
      play('good');
      setTurn((t) => ({ ...t, revealed: true, correct: true, vimKeys: keys }));
      setSolved((s) => s + 1);
      if (!turn.gaveUp) {
        if (keys > ex.par) setOverPar((n) => n + 1);
        if (keys < ex.par) setUnderPar((n) => n + 1);
        setCombo((c) => {
          setMaxCombo((m) => Math.max(m, c + 1));
          return c + 1;
        });
      }
    },
    [ex, turn.gaveUp],
  );

  const onTypingSolved = useCallback(
    (stats: TypingStats) => {
      if (ex.kind !== 'typing') return;
      const verdict = typingVerdict(stats, ex);
      play('good');
      setTurn((t) => ({ ...t, revealed: true, correct: true, typing: stats }));
      setSolved((s) => s + 1);
      if (verdict === 'over') setOverPar((n) => n + 1);
      if (verdict === 'under') setUnderPar((n) => n + 1);
      setCombo((c) => {
        setMaxCombo((m) => Math.max(m, c + 1));
        return c + 1;
      });
    },
    [ex],
  );

  const onGiveUp = useCallback(() => {
    play('bad');
    loseHeart();
    setTurn((t) => ({ ...t, gaveUp: true }));
  }, [loseHeart]);

  const finish = useCallback(() => {
    const r = applyOutcome(
      progress,
      {
        trackId: track.id,
        levelId: level.id,
        boss: !!level.boss,
        exercises: total,
        mistakes,
        overPar,
        underPar,
        maxCombo,
      },
      tracks,
      new Date(),
    );
    setProgress(r.progress);
    setResult(r);
    setPhase('done');
    play('win');
  }, [progress, track.id, level, total, mistakes, overPar, underPar, maxCombo, tracks, setProgress]);

  const next = useCallback(() => {
    if (!turn.revealed && !(ex.kind === 'vim' && turn.gaveUp && hearts <= 0)) return;
    if (hearts <= 0) {
      setPhase('failed');
      return;
    }
    const rest = queue.slice(1);
    if (!turn.correct) rest.push(turn.index);
    if (rest.length === 0) {
      finish();
      return;
    }
    attempts.current += 1;
    setQueue(rest);
    setTurn(newTurn(level, rest[0], attempts.current));
  }, [turn, ex.kind, hearts, queue, level, finish]);

  // Sin vidas tras rendirse en un reto de Vim: termina ahí.
  useEffect(() => {
    if (phase === 'play' && hearts <= 0 && turn.gaveUp) setPhase('failed');
  }, [phase, hearts, turn.gaveUp]);

  // Enter comprueba o sigue; 1-9 eligen opción. Las teclas que van al editor Vim no se tocan mientras el reto
  // no esté resuelto (Enter es parte de Vim).
  const live = useRef({ check, next, turn, ex, phase });
  live.current = { check, next, turn, ex, phase };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { check, next, turn, ex, phase } = live.current;
      if (phase !== 'play') return;
      // En el editor Vim y en la mecanografía, Enter es parte del ejercicio.
      const inVim = e.target instanceof Element && e.target.closest('.vim, .typing');
      if (inVim && !turn.revealed) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (turn.revealed) next();
        else check();
        return;
      }
      if (ex.kind === 'choice' && !turn.revealed && /^[1-9]$/.test(e.key) && !(e.target instanceof HTMLInputElement)) {
        const pos = Number(e.key) - 1;
        const btn = document.querySelectorAll<HTMLButtonElement>('.options .option')[pos];
        btn?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const restart = () => {
    attempts.current += 1;
    setQueue(level.exercises.map((_, i) => i));
    setTurn(newTurn(level, 0, attempts.current));
    setHearts(maxHearts);
    setSolved(0);
    setMistakes(0);
    setOverPar(0);
    setUnderPar(0);
    setCombo(0);
    setMaxCombo(0);
    setResult(null);
    setPhase('play');
  };

  // La confirmación va en la página: en algunos visores `window.confirm` no se muestra y devuelve false.
  const [askLeave, setAskLeave] = useState(false);
  const leave = () => {
    if (phase === 'play' && solved > 0) setAskLeave(true);
    else navigate({ name: 'track', trackId: track.id });
  };

  if (phase === 'lesson') {
    return (
      <main className="page narrow lesson-page">
        <div className="crumbs">
          <a href={hrefFor({ name: 'track', trackId: track.id })}>
            <TrackBadge track={track} size={28} /> {track.name}
          </a>
        </div>
        <p className="eyebrow">{level.boss ? 'Nivel jefe · repaso' : 'Lección'}</p>
        <h1>{level.title}</h1>
        <article className="card lesson">
          <Markdown source={level.lesson} syntax={track.syntax} />
        </article>
        <div className="lesson-actions">
          <span className="muted">{total} ejercicios · {maxHearts} vidas</span>
          <button className="btn primary big" type="button" autoFocus onClick={() => setPhase('play')}>
            {level.boss ? 'Enfrentar al jefe' : 'Empezar'}
          </button>
        </div>
      </main>
    );
  }

  if (phase === 'failed') {
    return (
      <main className="page narrow center-page">
        <div className="card result-card">
          <Hearts left={0} max={maxHearts} />
          <h1>Te quedaste sin vidas</h1>
          <p className="muted">Llegaste a {solved} de {total}. Cada error enseña algo: repasa las explicaciones y vuelve a intentarlo.</p>
          <div className="result-actions">
            <button className="btn primary big" type="button" autoFocus onClick={restart}>Reintentar</button>
            <button className="btn ghost" type="button" onClick={() => setPhase('lesson')}>Releer la lección</button>
            <a className="btn ghost" href={hrefFor({ name: 'track', trackId: track.id })}>Volver al mapa</a>
          </div>
        </div>
      </main>
    );
  }

  if (phase === 'done' && result) {
    return <Results track={track} level={level} result={result} stats={{ solved, mistakes, maxCombo, underPar }} onRetry={restart} />;
  }

  const answered = isAnswered(ex, turn.value);
  return (
    <main className="page narrow play-page">
      <header className="play-bar">
        <button className="icon-btn" type="button" onClick={leave} aria-label="Salir del nivel">✕</button>
        <ProgressBar value={solved} max={total} color={track.color} label="Avance del nivel" />
        {combo >= 2 && <span className="combo" key={combo}>×{combo}</span>}
        <Hearts left={hearts} max={maxHearts} />
      </header>
      {askLeave && (
        <div className="confirm-bar" role="alertdialog" aria-label="Salir del nivel">
          <span>¿Salir del nivel? Se pierde el avance de esta partida.</span>
          <span className="confirm-actions">
            <button className="btn ghost" type="button" autoFocus onClick={() => setAskLeave(false)}>Seguir jugando</button>
            <button className="btn danger" type="button" onClick={() => navigate({ name: 'track', trackId: track.id })}>Salir</button>
          </span>
        </div>
      )}

      <section className={`exercise kind-${ex.kind}`} key={`${turn.index}-${turn.attempt}`}>
        <p className="eyebrow">{KIND_LABEL[ex.kind]}</p>
        <h2 className="prompt"><Inline text={ex.prompt} /></h2>
        <ExerciseBody
          ex={ex}
          turn={turn}
          track={track}
          setValue={(v) => setTurn((t) => ({ ...t, value: v }))}
          onSubmit={check}
          onVimSolved={onVimSolved}
          onTypingSolved={onTypingSolved}
          onGiveUp={onGiveUp}
        />
        {ex.hint && !turn.revealed && (
          turn.hint ? (
            <p className="hint"><strong>Pista:</strong> <Inline text={ex.hint} /></p>
          ) : (
            <button className="link-btn" type="button" onClick={() => setTurn((t) => ({ ...t, hint: true }))}>
              ¿Una pista?
            </button>
          )
        )}
      </section>

      <footer className={`feedback ${turn.revealed ? (turn.correct ? 'is-right' : 'is-wrong') : ''}`}>
        {turn.revealed ? (
          <div className="feedback-inner">
            <div className="feedback-text">
              <strong className="feedback-title">
                {turn.correct
                  ? turn.vimKeys !== null
                    ? vimVerdict(turn.vimKeys, ex, turn.gaveUp)
                    : turn.typing !== null
                      ? typingText(turn.typing, ex)
                      : pick(RIGHT, turn.attempt)
                  : pick(WRONG, turn.attempt)}
              </strong>
              {!turn.correct && (
                <div className="correct-answer">
                  <span>Respuesta correcta:</span>
                  {ex.kind === 'order' || ex.kind === 'input' ? (
                    <CodeBlock code={correctAnswerText(ex)} syntax={ex.kind === 'input' && !ex.code ? 'plain' : track.syntax} />
                  ) : (
                    <span className="answer-text"> {correctAnswerText(ex)}</span>
                  )}
                </div>
              )}
              <p className="explain"><Inline text={ex.explain} /></p>
            </div>
            <button className={`btn big ${turn.correct ? 'success' : 'danger'}`} type="button" autoFocus onClick={next}>
              {hearts <= 0 ? 'Ver resultado' : 'Continuar'}
            </button>
          </div>
        ) : ex.kind === 'typing' ? (
          <div className="feedback-inner">
            <span className="muted small">Termina solo al tipear el último carácter. Meta: {ex.targetWpm} PPM con {Math.round((ex.minAccuracy ?? DEFAULT_MIN_ACCURACY) * 100)} % de precisión.</span>
          </div>
        ) : ex.kind !== 'vim' ? (
          <div className="feedback-inner">
            <span className="muted small">{answered ? 'Enter para comprobar' : ''}</span>
            <button className="btn primary big" type="button" disabled={!answered} onClick={check}>
              Comprobar
            </button>
          </div>
        ) : (
          <div className="feedback-inner">
            <span className="muted small">Se comprueba solo cuando llegas a la meta. Par: {ex.par} teclas.</span>
          </div>
        )}
      </footer>
    </main>
  );
}

function ExerciseBody({ ex, turn, track, setValue, onSubmit, onVimSolved, onTypingSolved, onGiveUp }: {
  ex: Exercise;
  turn: Turn;
  track: Track;
  setValue: (v: AnswerValue) => void;
  onSubmit: () => void;
  onVimSolved: (r: VimSolved) => void;
  onTypingSolved: (s: TypingStats) => void;
  onGiveUp: () => void;
}) {
  const seed = turn.index * 7919 + turn.attempt * 104729 + 1;
  const common = { revealed: turn.revealed, syntax: track.syntax, seed, onSubmit };
  const v = turn.value;
  switch (ex.kind) {
    case 'choice':
      return v?.kind === 'choice' ? <ChoiceView ex={ex} value={v} onChange={setValue} {...common} /> : null;
    case 'input':
      return v?.kind === 'input' ? <InputView ex={ex} value={v} onChange={setValue} {...common} /> : null;
    case 'order':
      return v?.kind === 'order' ? <OrderView ex={ex} value={v} onChange={setValue} {...common} /> : null;
    case 'bug':
      return v?.kind === 'bug' ? <BugView ex={ex} value={v} onChange={setValue} {...common} /> : null;
    case 'typing':
      return <TypingChallenge ex={ex} locked={turn.revealed} onSolved={onTypingSolved} />;
    case 'vim':
      return <VimChallenge ex={ex} locked={turn.revealed} onSolved={onVimSolved} onGiveUp={onGiveUp} showSolution={turn.gaveUp || turn.revealed} />;
  }
}

function newTurn(level: Level, index: number, attempt: number): Turn {
  return {
    index,
    attempt,
    value: emptyAnswer(level.exercises[index]),
    revealed: false,
    correct: null,
    hint: false,
    gaveUp: false,
    vimKeys: null,
    typing: null,
  };
}

const RIGHT = ['¡Bien!', '¡Exacto!', '¡Eso es!', '¡Perfecto!', '¡Muy bien!'];
const WRONG = ['Casi…', 'No era esa', 'Uy, no', 'Todavía no'];
const pick = (list: string[], n: number) => list[n % list.length];

function typingText(st: TypingStats, ex: Exercise): string {
  if (ex.kind !== 'typing') return '¡Bien!';
  const head = `${Math.round(st.wpm)} PPM con ${Math.round(st.accuracy * 100)} % de precisión`;
  const verdict = typingVerdict(st, ex);
  if (verdict === 'under') return `¡Bajo par! ${head} ⛳`;
  if (verdict === 'par') return `¡Meta cumplida! ${head}`;
  return `${head}: a la meta le faltó ${st.wpm < ex.targetWpm ? 'velocidad' : 'precisión'}`;
}

function vimVerdict(keys: number, ex: Exercise, gaveUp: boolean): string {
  if (ex.kind !== 'vim') return '¡Bien!';
  if (gaveUp) return `Resuelto con ayuda, en ${keys} teclas`;
  if (keys < ex.par) return `¡Bajo par! ${keys} teclas (par ${ex.par}) ⛳`;
  if (keys === ex.par) return `¡En el par! ${keys} teclas`;
  return `Resuelto en ${keys} teclas (par ${ex.par})`;
}

function Results({ track, level, result, stats, onRetry }: {
  track: Track;
  level: Level;
  result: AppliedResult;
  stats: { solved: number; mistakes: number; maxCombo: number; underPar: number };
  onRetry: () => void;
}) {
  const levels = useMemo(() => allLevels(track), [track]);
  const idx = levels.findIndex((l) => l.id === level.id);
  const nextLevel = levels[idx + 1];
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return (
    <main className="page narrow center-page">
      {!reduced && <Confetti />}
      <div className="card result-card">
        <p className="eyebrow">{level.boss ? 'Jefe derrotado' : 'Nivel completado'}</p>
        <h1>{level.title}</h1>
        <Stars count={result.stars} size="lg" />
        <p className="xp-gain"><Bolt /> +{result.xp} XP</p>
        <div className="result-stats">
          <span><strong>{stats.solved}</strong> {stats.solved === 1 ? 'acierto' : 'aciertos'}</span>
          <span><strong>{stats.mistakes}</strong> {stats.mistakes === 1 ? 'error' : 'errores'}</span>
          <span><strong>×{stats.maxCombo}</strong> mejor combo</span>
          {stats.underPar > 0 && <span><strong>{stats.underPar}</strong> bajo par</span>}
        </div>
        {result.leveledUp && <p className="banner level-up">¡Subiste de nivel!</p>}
        {result.streakExtended && (
          <p className="banner streak"><Flame lit /> Racha de {result.streak} {result.streak === 1 ? 'día' : 'días'}</p>
        )}
        {result.dailyGoalReached && <p className="banner goal">Cumpliste la meta del día</p>}
        {result.newAchievements.length > 0 && (
          <div className="new-achievements">
            <p className="eyebrow">Logros nuevos</p>
            {result.newAchievements.map((a) => (
              <div key={a.id} className="achievement unlocked pop">
                <span className="ach-icon">{a.icon}</span>
                <span><strong>{a.title}</strong><br /><span className="muted small">{a.description}</span></span>
              </div>
            ))}
          </div>
        )}
        <div className="result-actions">
          {nextLevel ? (
            <a className="btn primary big" href={hrefFor({ name: 'level', trackId: track.id, levelId: nextLevel.id })} autoFocus>
              Siguiente nivel
            </a>
          ) : (
            <a className="btn primary big" href={hrefFor({ name: 'track', trackId: track.id })}>¡Pista completa! Ver el mapa</a>
          )}
          <button className="btn ghost" type="button" onClick={onRetry}>Repetir</button>
          <a className="btn ghost" href={hrefFor({ name: 'track', trackId: track.id })}>Volver al mapa</a>
        </div>
      </div>
    </main>
  );
}
