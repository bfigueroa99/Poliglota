// El reproductor: una sesión de ejercicios con su corrección. Sirve para un nivel (con lección, vidas y
// estrellas), para el repaso, el repaso por adelantado, la práctica libre y el reto del día (sin vidas) y para la
// prueba de saltar mundos (el jefe con dos vidas). Lo que cambia entre modos está en `PlaySpec`; las reglas, en
// src/core.

import { useCallback, useEffect, useRef, useState } from 'react';
import { dailyShareText, gradeDaily, type DailyChallenge, type DailyOutcome } from '../core/daily';
import { applyDaily, applyOutcome, applyPlacement, applySession, DAILY_XP, PLACEMENT_MAX_MISTAKES, playerLevel, type AppliedResult } from '../core/game';
import { recordKeyStats, saveDailyShare } from '../core/storage';
import type { Exercise, SyntaxId, TrackLike } from '../core/types';
import { DEFAULT_MIN_ACCURACY, typingVerdict, type KeyStats, type TypingStats } from '../core/typing';
import { TypingChallenge } from '../exercises/TypingChallenge';
import { VimChallenge, vimVerdict, type VimSolved } from '../exercises/VimChallenge';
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
import { hrefFor, useGame } from '../state';
import { CodeBlock } from '../ui/Code';
import { Bolt, Confetti, Flame, Hearts, ProgressBar, Stars, TrackBadge } from '../ui/common';
import { Inline, Markdown } from '../ui/Markdown';
import { plural } from '../ui/plural';
import { ShareBox } from '../ui/Share';
import { play } from '../ui/sound';

/** Un ejercicio de la sesión, con de dónde viene (para el repaso) y cómo resaltar su código. */
export interface SessionItem {
  exercise: Exercise;
  key: string;
  trackId: string;
  levelId: string;
  syntax: SyntaxId;
}

export interface PlaySpec {
  /** `ahead`: repasar por adelantado (se cierra como una práctica); `daily`: el reto del día. */
  mode: 'level' | 'review' | 'practice' | 'placement' | 'ahead' | 'daily';
  title: string;
  color: string;
  items: SessionItem[];
  /** Vidas; `null` = sin vidas (repaso y práctica). */
  hearts: number | null;
  backHref: string;
  backLabel: string;
  /** La lección, para los niveles: se lee antes y se puede reabrir durante la partida. */
  lesson?: { markdown: string; syntax: SyntaxId; trackName: string; glyph: string };
  level?: { trackId: string; levelId: string; boss: boolean };
  placement?: { track: TrackLike; worldIndex: number; worldTitle: string };
  nextHref?: string;
  /** Para "Otra ronda" en la práctica: arma una sesión nueva. */
  onAgain?: () => void;
  /** El reto del día que se juega: con él se califica cada parte al terminar. */
  daily?: DailyChallenge;
}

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

/** Salir a medias: el nombre del botón (y de la pregunta) y qué se pierde, según la sesión. */
const LEAVE: Record<PlaySpec['mode'], { label: string; what: string }> = {
  level: { label: 'Salir del nivel', what: 'partida' },
  review: { label: 'Salir del repaso', what: 'sesión' },
  practice: { label: 'Salir de la práctica', what: 'ronda' },
  placement: { label: 'Salir de la prueba', what: 'partida' },
  ahead: { label: 'Salir del repaso', what: 'sesión' },
  daily: { label: 'Salir del reto', what: 'partida' },
};

export function Player({ spec }: { spec: PlaySpec }) {
  const { progress, setProgress, tracks } = useGame();
  const items = spec.items;
  const maxHearts = spec.hearts ?? 0;
  const withHearts = spec.hearts !== null;
  const total = items.length;

  const [phase, setPhase] = useState<Phase>(spec.lesson ? 'lesson' : 'play');
  const [queue, setQueue] = useState<number[]>(() => items.map((_, i) => i));
  const [turn, setTurn] = useState<Turn>(() => newTurn(items, 0, 0));
  const [hearts, setHearts] = useState(maxHearts);
  const [solved, setSolved] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [overPar, setOverPar] = useState(0);
  const [underPar, setUnderPar] = useState(0);
  // De los de `overPar`, cuántos son textos de mecanografía que no llegaron a la meta: el resultado los nombra
  // aparte de los retos de Vim sobre el par.
  const [belowGoal, setBelowGoal] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [result, setResult] = useState<(AppliedResult & { passed?: boolean }) | null>(null);
  const [showLesson, setShowLesson] = useState(false);
  const attempts = useRef(0);
  // Para el repaso: qué ejercicios costaron algo, cuáles salieron bien a la primera y cuáles ya se resolvieron.
  const costly = useRef(new Set<number>());
  const firstTryOk = useRef(new Set<number>());
  const seen = useRef(new Set<number>());
  const solvedSet = useRef(new Set<number>());
  // Para el reto del día: con cuántas teclas salió cada reto de Vim (null si se vio la solución) y los números de
  // cada texto.
  const vimKeysAt = useRef(new Map<number, number | null>());
  const typingAt = useRef(new Map<number, TypingStats>());
  const [dailyOutcome, setDailyOutcome] = useState<DailyOutcome | null>(null);

  const item = items[turn.index];
  const ex = item.exercise;
  const promptRef = useRef<HTMLHeadingElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const outOfHearts = withHearts && hearts <= 0;

  // En cada ejercicio nuevo, el foco va a la consigna (así un lector de pantalla la lee). El editor Vim, la
  // mecanografía y los ejercicios de escribir se enfocan solos.
  useEffect(() => {
    if (phase === 'play' && (ex.kind === 'choice' || ex.kind === 'order' || ex.kind === 'bug')) {
      promptRef.current?.focus({ preventScroll: true });
    }
  }, [phase, turn.index, turn.attempt, ex.kind]);

  // El pie con la corrección es fijo: el ejercicio deja abajo tanto espacio como mide el pie, para que nada
  // quede tapado.
  useEffect(() => {
    const el = footerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--footer-h', `${el.offsetHeight}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, [phase]);

  /** Anota cómo le fue a un ejercicio: limpio a la primera, o con costo (va al repaso). */
  const noteResult = useCallback((index: number, clean: boolean, ok: boolean) => {
    if (!clean) costly.current.add(index);
    else if (!seen.current.has(index) && !costly.current.has(index)) firstTryOk.current.add(index);
    seen.current.add(index);
    if (ok) solvedSet.current.add(index);
  }, []);

  const loseHeart = useCallback(() => {
    if (withHearts) setHearts((h) => h - 1);
    setMistakes((m) => m + 1);
    setCombo(0);
  }, [withHearts]);

  const gainCombo = useCallback(() => {
    setCombo((c) => {
      setMaxCombo((m) => Math.max(m, c + 1));
      return c + 1;
    });
  }, []);

  const check = useCallback(() => {
    if (turn.revealed || ex.kind === 'vim' || ex.kind === 'typing' || !isAnswered(ex, turn.value)) return;
    const ok = grade(ex, turn.value);
    noteResult(turn.index, ok && !turn.hint, ok);
    setTurn((t) => ({ ...t, revealed: true, correct: ok }));
    if (ok) {
      play('good');
      setSolved((s) => s + 1);
      gainCombo();
    } else {
      play('bad');
      loseHeart();
    }
  }, [turn, ex, loseHeart, gainCombo, noteResult]);

  const onVimSolved = useCallback(
    ({ keys }: VimSolved) => {
      if (ex.kind !== 'vim') return;
      play('good');
      noteResult(turn.index, !turn.gaveUp && !turn.hint && keys <= ex.par, true);
      if (!vimKeysAt.current.has(turn.index)) vimKeysAt.current.set(turn.index, turn.gaveUp ? null : keys);
      setTurn((t) => ({ ...t, revealed: true, correct: true, vimKeys: keys }));
      setSolved((s) => s + 1);
      if (!turn.gaveUp) {
        if (keys > ex.par) setOverPar((n) => n + 1);
        if (keys < ex.par) setUnderPar((n) => n + 1);
        gainCombo();
      }
    },
    [ex, turn.gaveUp, turn.hint, turn.index, noteResult, gainCombo],
  );

  const onTypingSolved = useCallback(
    (stats: TypingStats, keys: KeyStats) => {
      if (ex.kind !== 'typing') return;
      const verdict = typingVerdict(stats, ex);
      play('good');
      // Cada texto terminado suma a las teclas débiles de este dispositivo (core/typing.ts, addKeyStats).
      recordKeyStats(keys);
      if (!typingAt.current.has(turn.index)) typingAt.current.set(turn.index, stats);
      noteResult(turn.index, verdict !== 'over' && !turn.hint, true);
      setTurn((t) => ({ ...t, revealed: true, correct: true, typing: stats }));
      setSolved((s) => s + 1);
      if (verdict === 'over') {
        setOverPar((n) => n + 1);
        setBelowGoal((n) => n + 1);
      }
      if (verdict === 'under') setUnderPar((n) => n + 1);
      gainCombo();
    },
    [ex, turn.index, turn.hint, noteResult, gainCombo],
  );

  // Ver la solución cuesta una vida (si hay vidas). Si era la última, el ejercicio se da por perdido, pero la
  // solución se muestra igual en el pie antes de pasar al resultado.
  const onGiveUp = useCallback(() => {
    play('bad');
    const last = withHearts && hearts <= 1;
    costly.current.add(turn.index);
    loseHeart();
    setTurn((t) => ({ ...t, gaveUp: true, ...(last ? { revealed: true, correct: false } : {}) }));
  }, [loseHeart, hearts, turn.index, withHearts]);

  const finish = useCallback(() => {
    const now = new Date();
    const firstTry = [...firstTryOk.current].filter((i) => !costly.current.has(i));
    const keyOf = (i: number) => items[i].key;
    let r: AppliedResult & { passed?: boolean };
    if (spec.mode === 'level' && spec.level) {
      r = applyOutcome(
        progress,
        {
          trackId: spec.level.trackId,
          levelId: spec.level.levelId,
          boss: spec.level.boss,
          exercises: total,
          mistakes,
          overPar,
          underPar,
          maxCombo,
          missed: [...costly.current].map(keyOf),
          // Dos ejercicios bien resueltos vuelven más adelante, para que el repaso no sea solo de errores.
          learned: [...firstTry].sort(() => Math.random() - 0.5).slice(0, 2).map(keyOf),
          firstTry: firstTry.length,
        },
        tracks,
        now,
      );
    } else if (spec.mode === 'daily' && spec.daily) {
      // Cada parte, por su clave: Vim con sus teclas, el texto con sus números y la pista si salió a la primera.
      const c = spec.daily;
      const at = (key: string | undefined) => items.findIndex((it) => it.key === key);
      const outcome: DailyOutcome = {};
      const vimAt = at(c.vim?.key);
      if (vimKeysAt.current.has(vimAt)) outcome.vimKeys = vimKeysAt.current.get(vimAt) ?? null;
      const typing = typingAt.current.get(at(c.typing?.key));
      if (typing) outcome.typing = typing;
      const trackAt = at(c.track?.key);
      if (trackAt >= 0) outcome.trackCorrect = firstTry.includes(trackAt);
      const first = progress.challengeDay !== c.day;
      r = applyDaily(progress, gradeDaily(c, outcome), tracks, now);
      // El detalle no va al progreso: queda en este dispositivo para volver a copiarlo hoy.
      if (first) saveDailyShare(c.day, dailyShareText(c, outcome));
      setDailyOutcome(outcome);
    } else if (spec.mode === 'placement' && spec.placement) {
      // Los que costaron (un error, pedir ayuda, ver la solución) van al repaso para mañana, como en un nivel.
      r = applyPlacement(progress, spec.placement.track, spec.placement.worldIndex, mistakes, items.map((it) => it.key), tracks, now, [...costly.current].map(keyOf));
    } else {
      const results = items.map((it, i) => ({ key: it.key, correct: firstTry.includes(i), trackId: it.trackId }));
      // Repasar por adelantado se cierra como una práctica: acertar no adelanta la caja; fallar la devuelve a la 1.
      const due = spec.mode === 'review';
      r = applySession(progress, results, due ? 'review' : 'practice', tracks, now, due);
    }
    setProgress(r.progress);
    setResult(r);
    setPhase('done');
    play('win');
  }, [progress, spec, items, total, mistakes, overPar, underPar, maxCombo, tracks, setProgress]);

  const next = useCallback(() => {
    if (!turn.revealed) return;
    if (outOfHearts) {
      // En la prueba de saltar mundos, quedarse sin vidas es no pasarla: se muestra el resultado igual.
      if (spec.mode === 'placement') finish();
      else setPhase('failed');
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
    setTurn(newTurn(items, rest[0], attempts.current));
  }, [turn, outOfHearts, queue, items, finish, spec.mode]);

  // Cada fase empieza arriba: si no, una lección larga abre con el título fuera de la pantalla.
  const startButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    if (phase === 'lesson') startButton.current?.focus({ preventScroll: true });
  }, [phase]);

  // La confirmación va en la página: en algunos visores `window.confirm` no se muestra y devuelve false.
  const [askLeave, setAskLeave] = useState(false);
  const leaveButton = useRef<HTMLButtonElement>(null);
  const closeAskLeave = useCallback(() => {
    setAskLeave(false);
    leaveButton.current?.focus();
  }, []);
  const closeLesson = useCallback(() => setShowLesson(false), []);

  // Atajos: Enter comprueba o sigue cuando el foco no está en un control (los botones hacen lo suyo con Enter);
  // Esc cierra la pregunta de salir o la lección; 1-9 eligen opción mientras el foco está en el ejercicio. En el
  // editor Vim y en la mecanografía, todas las teclas son del ejercicio hasta resolverlo.
  const live = useRef({ check, next, turn, ex, phase, askLeave, closeAskLeave, showLesson, closeLesson });
  live.current = { check, next, turn, ex, phase, askLeave, closeAskLeave, showLesson, closeLesson };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { check, next, turn, ex, phase, askLeave, closeAskLeave, showLesson, closeLesson } = live.current;
      if (phase !== 'play') return;
      if (e.key === 'Escape' && (askLeave || showLesson)) {
        if (showLesson) closeLesson();
        else closeAskLeave();
        return;
      }
      if (showLesson) return;
      const target = e.target instanceof Element ? e.target : null;
      const inEditor = target?.closest('.vim, .typing');
      if (inEditor && !turn.revealed) return;
      const onControl = !inEditor && target?.closest('button, a, input, select, textarea');
      if (e.key === 'Enter') {
        if (onControl) return;
        e.preventDefault();
        if (turn.revealed) next();
        else check();
        return;
      }
      const inExercise = !target || target === document.body || target.closest('.exercise');
      if (ex.kind === 'choice' && !turn.revealed && /^[1-9]$/.test(e.key) && inExercise && !target?.closest('input, textarea')) {
        const pos = Number(e.key) - 1;
        const btn = document.querySelectorAll<HTMLButtonElement>('.options .option')[pos];
        btn?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /**
   * Reintentar: `onlyPending` sigue con lo que faltaba (lo ya resuelto queda); si no, todo desde cero. `then` es
   * la fase con que se vuelve: la partida, o la lección para releerla antes (su «Empezar» sigue desde ahí).
   */
  const restart = (onlyPending = false, then: Phase = 'play') => {
    attempts.current += 1;
    const pending = items.map((_, i) => i).filter((i) => !solvedSet.current.has(i));
    const order = onlyPending && pending.length > 0 ? pending : items.map((_, i) => i);
    if (!onlyPending) {
      costly.current = new Set();
      firstTryOk.current = new Set();
      seen.current = new Set();
      solvedSet.current = new Set();
      vimKeysAt.current = new Map();
      typingAt.current = new Map();
      setSolved(0);
      setMistakes(0);
      setOverPar(0);
      setUnderPar(0);
      setBelowGoal(0);
      setMaxCombo(0);
    }
    setQueue(order);
    setTurn(newTurn(items, order[0], attempts.current));
    setHearts(maxHearts);
    setCombo(0);
    setResult(null);
    // Lo que quedó abierto en la partida anterior (la pregunta de salir, la lección) no pasa a la nueva.
    setAskLeave(false);
    setShowLesson(false);
    setPhase(then);
  };

  const leave = () => {
    if (phase === 'play' && solved > 0) setAskLeave(true);
    else window.location.hash = spec.backHref;
  };

  if (phase === 'lesson' && spec.lesson) {
    return (
      <main className="page narrow lesson-page">
        <div className="crumbs">
          <a href={spec.backHref}>
            <TrackBadge track={{ glyph: spec.lesson.glyph, color: spec.color }} size={28} /> {spec.lesson.trackName}
          </a>
        </div>
        <p className="eyebrow">{spec.level?.boss ? 'Jefe del mundo' : 'Lección'}</p>
        <h1>{spec.title}</h1>
        <article className="card lesson">
          <Markdown source={spec.lesson.markdown} syntax={spec.lesson.syntax} />
        </article>
        <div className="lesson-actions">
          <span className="muted">{plural(total, 'ejercicio')}{withHearts ? ` · ${plural(maxHearts, 'vida')}` : ''}</span>
          <button ref={startButton} className="btn primary big" type="button" onClick={() => setPhase('play')}>
            {spec.level?.boss ? 'Enfrentar al jefe' : 'Empezar'}
          </button>
        </div>
      </main>
    );
  }

  if (phase === 'failed') {
    const pending = total - solvedSet.current.size;
    return (
      <main className="page narrow center-page">
        <div className="card result-card">
          <Hearts left={0} max={maxHearts} />
          <h1>Te quedaste sin vidas</h1>
          <p className="muted">
            Resolviste {solved} de {total}. Sigue con {pending === 1 ? 'el que falta' : `los ${pending} que faltan`}, con todas tus vidas.
          </p>
          <div className="result-actions">
            <button className="btn primary big" type="button" autoFocus onClick={() => restart(true)}>
              Seguir con lo que falta
            </button>
            <button className="btn ghost" type="button" onClick={() => restart(false)}>Empezar de nuevo</button>
            {/* Sin vidas, volver a la lección a secas dejaba la partida muerta: su «Empezar» sigue con lo que falta. */}
            {spec.lesson && <button className="btn ghost" type="button" onClick={() => restart(true, 'lesson')}>Releer la lección</button>}
            <a className="btn ghost" href={spec.backHref}>{spec.backLabel}</a>
          </div>
        </div>
      </main>
    );
  }

  if (phase === 'done' && result) {
    if (spec.mode === 'level') {
      return <Results spec={spec} result={result} stats={{ solved, mistakes, maxCombo, underPar, overPar, belowGoal }} onRetry={() => restart(false)} />;
    }
    if (spec.mode === 'daily' && spec.daily && dailyOutcome) {
      return <DailyResults spec={spec} daily={spec.daily} result={result} outcome={dailyOutcome} />;
    }
    const firstTryRight = [...firstTryOk.current].filter((i) => !costly.current.has(i)).length;
    return <SessionResults spec={spec} result={result} firstTryRight={firstTryRight} total={total} passed={result.passed} onAgain={spec.onAgain} />;
  }

  const answered = isAnswered(ex, turn.value);
  const leaveLabel = LEAVE[spec.mode].label;
  return (
    <main className="page narrow play-page">
      <h1 className="sr-only">{spec.title}</h1>
      <header className="play-bar">
        <button ref={leaveButton} className="icon-btn" type="button" onClick={leave} aria-label={leaveLabel}>✕</button>
        <ProgressBar value={solved} max={total} color={spec.color} label="Avance" valueText={`${solved} de ${total} ejercicios`} />
        {combo >= 2 && <span className="combo" key={combo}>×{combo}</span>}
        {spec.lesson && (
          <button className="btn ghost small-btn" type="button" onClick={() => setShowLesson(true)}>
            Lección
          </button>
        )}
        {withHearts && <Hearts left={hearts} max={maxHearts} />}
      </header>
      {spec.mode !== 'level' && (
        <p className="session-tag">
          {spec.title}
          {item.trackId && <span className="muted"> · {tracks.find((t) => t.id === item.trackId)?.name}</span>}
          {/* La prueba no tiene lección: la regla para pasarla se dice antes de empezar, no al final. */}
          {spec.mode === 'placement' && <span className="muted"> · {plural(PLACEMENT_MAX_MISTAKES, 'error', 'errores')} como máximo</span>}
        </p>
      )}
      {askLeave && (
        <div className="confirm-bar" role="alertdialog" aria-label={leaveLabel} aria-describedby="confirmar-salida">
          <span id="confirmar-salida">¿{leaveLabel}? Perderás lo que llevas de esta {LEAVE[spec.mode].what}.</span>
          <span className="confirm-actions">
            <button className="btn ghost" type="button" autoFocus onClick={closeAskLeave}>Seguir jugando</button>
            <button className="btn danger" type="button" onClick={() => (window.location.hash = spec.backHref)}>Salir</button>
          </span>
        </div>
      )}
      {showLesson && spec.lesson && (
        <div className="lesson-drawer" role="dialog" aria-modal="true" aria-label="Lección">
          <div className="lesson-drawer-inner card">
            <div className="pane-title">
              Lección
              <button className="btn ghost" type="button" autoFocus onClick={closeLesson}>Volver al ejercicio</button>
            </div>
            <Markdown source={spec.lesson.markdown} syntax={spec.lesson.syntax} />
          </div>
        </div>
      )}

      <section className={`exercise kind-${ex.kind}`} key={`${turn.index}-${turn.attempt}`}>
        <p className="eyebrow">{KIND_LABEL[ex.kind]}</p>
        <h2 className="prompt" id="consigna" tabIndex={-1} ref={promptRef}><Inline text={ex.prompt} /></h2>
        <ExerciseBody
          ex={ex}
          turn={turn}
          syntax={item.syntax}
          setValue={(v) => setTurn((t) => ({ ...t, value: v }))}
          onSubmit={check}
          onVimSolved={onVimSolved}
          onTypingSolved={onTypingSolved}
          onGiveUp={onGiveUp}
          giveUpCost={withHearts ? '−1 vida' : undefined}
        />
        {ex.hint && !turn.revealed && (
          turn.hint ? (
            <p className="hint"><strong>Ayuda:</strong> <Inline text={ex.hint} /></p>
          ) : (
            <button
              className="link-btn"
              type="button"
              onClick={() => {
                costly.current.add(turn.index);
                setTurn((t) => ({ ...t, hint: true }));
              }}
            >
              ¿Necesitas ayuda? <span className="muted small">(este ejercicio volverá en el repaso)</span>
            </button>
          )
        )}
      </section>

      <footer ref={footerRef} className={`feedback ${turn.revealed ? (turn.correct ? 'is-right' : 'is-wrong') : ''}`}>
        {turn.revealed ? (
          <div className="feedback-inner">
            <div className="feedback-text" id="resultado">
              <strong className="feedback-title">
                {turn.correct
                  ? turn.vimKeys !== null
                    ? ex.kind === 'vim' ? vimVerdict(turn.vimKeys, ex, turn.gaveUp) : '¡Bien!'
                    : turn.typing !== null
                      ? typingText(turn.typing, ex)
                      : pick(RIGHT, turn.attempt)
                  : turn.gaveUp
                    ? 'Viste la solución'
                    : pick(WRONG, turn.attempt)}
              </strong>
              {/* En Vim, la solución ya está arriba, dibujada en teclas: la notación cruda (`iw<Esc>`) sobraría. Al
                  elegir una opción o una línea, la correcta ya queda marcada en su lugar con ✓: aquí se repetiría, así
                  que solo la oye el lector de pantalla (este pie es la descripción del botón para seguir). */}
              {!turn.correct && ex.kind !== 'vim' && (
                <div className={ex.kind === 'choice' || ex.kind === 'bug' ? 'correct-answer sr-only' : 'correct-answer'}>
                  <span>Respuesta correcta:</span>
                  {ex.kind === 'order' || ex.kind === 'input' ? (
                    <CodeBlock code={correctAnswerText(ex)} syntax={ex.kind === 'input' && !ex.code ? 'plain' : item.syntax} />
                  ) : (
                    <>
                      {' '}
                      <span className="answer-text">{ex.kind === 'choice' ? <Inline text={correctAnswerText(ex)} /> : correctAnswerText(ex)}</span>
                    </>
                  )}
                </div>
              )}
              {!turn.correct && chosenFeedback(ex, turn.value) && (
                <p className="explain chosen"><Inline text={chosenFeedback(ex, turn.value)!} /></p>
              )}
              <p className="explain"><Inline text={ex.explain} /></p>
            </div>
            <button className={`btn big ${turn.correct ? 'success' : 'danger'}`} type="button" autoFocus aria-describedby="resultado" onClick={next}>
              {outOfHearts ? 'Ver resultado' : 'Continuar'}
            </button>
          </div>
        ) : ex.kind === 'typing' ? (
          <div className="feedback-inner">
            <span className="muted small">
              Se corrige solo al escribir el último carácter. Meta: {ex.targetWpm} <abbr title="palabras por minuto">PPM</abbr> con {Math.round((ex.minAccuracy ?? DEFAULT_MIN_ACCURACY) * 100)} % de precisión.
            </span>
          </div>
        ) : ex.kind !== 'vim' ? (
          <div className="feedback-inner">
            <span className="muted small kbd-hint-only">{answered ? 'Enter para comprobar' : ''}</span>
            <button className="btn primary big" type="button" disabled={!answered} onClick={check}>
              Comprobar
            </button>
          </div>
        ) : (
          <div className="feedback-inner">
            <span className="muted small">
              Se corrige solo al llegar a la meta. Par: {plural(ex.par, 'tecla')} (lo que usaría alguien con práctica).
            </span>
          </div>
        )}
      </footer>
    </main>
  );
}

function ExerciseBody({ ex, turn, syntax, setValue, onSubmit, onVimSolved, onTypingSolved, onGiveUp, giveUpCost }: {
  ex: Exercise;
  turn: Turn;
  syntax: SyntaxId;
  setValue: (v: AnswerValue) => void;
  onSubmit: () => void;
  onVimSolved: (r: VimSolved) => void;
  onTypingSolved: (s: TypingStats, keys: KeyStats) => void;
  onGiveUp: () => void;
  giveUpCost?: string;
}) {
  const seed = turn.index * 7919 + turn.attempt * 104729 + 1;
  const common = { revealed: turn.revealed, correct: turn.correct, syntax, seed, onSubmit };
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
      return <VimChallenge ex={ex} locked={turn.revealed} onSolved={onVimSolved} onGiveUp={onGiveUp} giveUpCost={giveUpCost} showSolution={turn.gaveUp || turn.revealed} />;
  }
}

function newTurn(items: SessionItem[], index: number, attempt: number): Turn {
  return {
    index,
    attempt,
    value: emptyAnswer(items[index].exercise),
    revealed: false,
    correct: null,
    hint: false,
    gaveUp: false,
    vimKeys: null,
    typing: null,
  };
}

/** La explicación propia de la opción (o línea) equivocada que se eligió, si el ejercicio la trae. */
function chosenFeedback(ex: Exercise, v: AnswerValue | null): string | undefined {
  if (ex.kind === 'choice' && v?.kind === 'choice' && v.index !== null) return ex.feedback?.[String(v.index)];
  if (ex.kind === 'bug' && v?.kind === 'bug' && v.line !== null) return ex.lineFeedback?.[String(v.line)];
  return undefined;
}

const RIGHT = ['¡Bien!', '¡Exacto!', '¡Eso es!', '¡Perfecto!', '¡Muy bien!'];
const WRONG = ['Esa no', 'No es esa', 'Uy, no', 'Todavía no'];
const pick = (list: string[], n: number) => list[n % list.length];

function typingText(st: TypingStats, ex: Exercise): string {
  if (ex.kind !== 'typing') return '¡Bien!';
  const head = `${Math.round(st.wpm)} PPM con ${Math.round(st.accuracy * 100)} % de precisión`;
  const verdict = typingVerdict(st, ex);
  if (verdict === 'under') return `¡Superaste la meta! ${head}`;
  if (verdict === 'par') return `¡Meta cumplida! ${head}`;
  return `${head}: te faltó ${st.wpm < ex.targetWpm ? 'velocidad' : 'precisión'} para la meta`;
}

/** «a», «a y b», «a, b y c». */
const listOf = (parts: string[]) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`);

function Results({ spec, result, stats, onRetry }: {
  spec: PlaySpec;
  result: AppliedResult;
  stats: { solved: number; mistakes: number; maxCombo: number; underPar: number; overPar: number; belowGoal: number };
  onRetry: () => void;
}) {
  // Por qué esas estrellas: 3 menos un error, un reto de Vim sobre el par o un texto bajo la meta cada uno.
  const overVim = stats.overPar - stats.belowGoal;
  const lost = listOf([
    stats.mistakes > 0 ? plural(stats.mistakes, 'error', 'errores') : '',
    overVim > 0 ? plural(overVim, 'reto sobre el par', 'retos sobre el par') : '',
    stats.belowGoal > 0 ? plural(stats.belowGoal, 'texto bajo la meta', 'textos bajo la meta') : '',
  ].filter(Boolean));
  // Las tres estrellas nombran solo lo que el nivel tenía: en uno sin Vim no hay par que cumplir.
  const kinds = new Set(spec.items.map((it) => it.exercise.kind));
  const clean = listOf([
    'sin errores',
    kinds.has('vim') ? 'sin retos sobre el par' : '',
    kinds.has('typing') ? 'sin textos bajo la meta' : '',
  ].filter(Boolean));
  const why = result.stars === 3 ? `Tres estrellas: ${clean}.` : `Perdiste ${plural(3 - result.stars, 'estrella')} por ${lost}.`;
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return (
    <main className="page narrow center-page">
      {!reduced && <Confetti />}
      <div className="card result-card">
        <p className="eyebrow">{spec.level?.boss ? '¡Jefe vencido!' : 'Nivel terminado'}</p>
        <h1>{spec.title}</h1>
        <Stars count={result.stars} size="lg" />
        <p className="stars-why">{why}</p>
        <p className="xp-gain"><Bolt /> +{result.xp} XP</p>
        {/* Repetir un nivel el mismo día no da XP (core/game.ts, xpFor): un cero sin explicación parece un error. */}
        {result.xp === 0 && <p className="muted small xp-note">Hoy ya lo jugaste: mejora tus estrellas para volver a ganar XP.</p>}
        <div className="result-stats">
          <span><strong>{stats.solved}</strong> {stats.solved === 1 ? 'resuelto' : 'resueltos'}</span>
          <span><strong>{stats.mistakes}</strong> {stats.mistakes === 1 ? 'error' : 'errores'}</span>
          <span><strong>×{stats.maxCombo}</strong> mejor combo</span>
          {stats.underPar > 0 && <span><strong>{stats.underPar}</strong> bajo el par</span>}
        </div>
        <DayChips result={result} />
        <NewAchievements result={result} />
        <div className="result-actions">
          {spec.nextHref ? (
            <a className="btn primary big" href={spec.nextHref}>Siguiente nivel</a>
          ) : (
            <a className="btn primary big" href={hrefFor({ name: 'home' })}>¡Pista terminada! Elegir otra</a>
          )}
          {/* Las dos salidas secundarias en una fila: el botón principal sube y no quedan tres barras iguales. */}
          <div className="result-secondary">
            <button className="btn ghost" type="button" onClick={onRetry}>Repetir</button>
            <a className="btn ghost" href={spec.backHref}>{spec.backLabel}</a>
          </div>
        </div>
      </div>
    </main>
  );
}

function DayChips({ result }: { result: AppliedResult }) {
  if (!result.leveledUp && !result.streakExtended && !result.dailyGoalReached && !result.earnedFreeze && !result.usedFreezes) return null;
  // El título cambia cada dos rangos (core/game.ts, playerLevel): solo se celebra cuando de verdad hay uno nuevo.
  const rank = playerLevel(result.progress.xp);
  const newTitle = rank.title !== playerLevel(result.progress.xp - result.xp).title;
  return (
    <div className="result-chips">
      {result.leveledUp && <p className="banner level-up">Subiste a rango {rank.level}{newTitle ? `: ${rank.title}` : ''}</p>}
      {result.streakExtended && (
        <p className="banner streak"><Flame lit /> {result.streak === 1 ? '¡Empezaste una racha!' : `Racha de ${plural(result.streak, 'día')}`}</p>
      )}
      {result.usedFreezes > 0 && <p className="banner streak">Un protector cubrió {plural(result.usedFreezes, 'día')} sin jugar</p>}
      {result.earnedFreeze && <p className="banner goal">Ganaste un protector de racha</p>}
      {result.dailyGoalReached && <p className="banner goal">Meta de hoy cumplida</p>}
    </div>
  );
}

function NewAchievements({ result }: { result: AppliedResult }) {
  if (result.newAchievements.length === 0) return null;
  return (
    <div className="new-achievements">
      <p className="eyebrow">Logros nuevos</p>
      {result.newAchievements.map((a) => (
        <div key={a.id} className="achievement unlocked pop">
          <span className="ach-icon" aria-hidden="true">{a.icon}</span>
          <span><strong>{a.title}</strong><br /><span className="muted small">{a.description}</span></span>
        </div>
      ))}
    </div>
  );
}

/** El cierre de un repaso, una práctica o la prueba para saltar mundos. */
function SessionResults({ spec, result, firstTryRight, total, passed, onAgain }: {
  spec: PlaySpec;
  result: AppliedResult;
  firstTryRight: number;
  total: number;
  passed?: boolean;
  onAgain?: () => void;
}) {
  const wrong = total - firstTryRight;
  const world = spec.placement ? `«${spec.placement.worldTitle}»` : '';
  // Aprobar la prueba da por sabido ese mundo y los anteriores (core/game.ts, applyPlacement): decirlo así, no
  // «hasta ese mundo», que se lee como llegar a él.
  const skipped = spec.placement && spec.placement.worldIndex > 0 ? `${world} y los mundos anteriores quedan como sabidos` : `${world} queda como sabido`;
  const head =
    spec.mode === 'placement'
      ? passed
        ? '¡Prueba superada!'
        : `Todavía no: juega los niveles de ${world}`
      : spec.mode === 'review'
        ? 'Repaso terminado'
        : spec.mode === 'ahead'
          ? 'Repaso por adelantado terminado'
          : 'Práctica terminada';
  const sub =
    spec.mode === 'placement'
      ? passed
        ? `${skipped}, con 1 estrella en cada nivel. Juégalos cuando quieras para ganar las otras dos (y los logros de terminar un mundo o una pista, que piden jugarlos).`
        : `Tuviste más de ${plural(PLACEMENT_MAX_MISTAKES, 'error', 'errores')}, así que no se saltó nada: tu progreso no cambió.`
      : wrong === 0
        ? spec.mode === 'ahead'
          ? 'Todo bien a la primera: cada uno vuelve en su fecha de siempre.'
          : 'Todo bien a la primera.'
        : `${plural(wrong, 'ejercicio')} ${wrong === 1 ? 'vuelve' : 'vuelven'} mañana al repaso.`;
  return (
    <main className="page narrow center-page">
      <div className="card result-card">
        <p className="eyebrow">{spec.title}</p>
        <h1>{head}</h1>
        <p className="muted">{sub}</p>
        {spec.mode !== 'placement' && (
          <div className="result-stats">
            <span><strong>{firstTryRight}</strong> de {total} a la primera</span>
          </div>
        )}
        {result.xp > 0 && <p className="xp-gain"><Bolt /> +{result.xp} XP</p>}
        <DayChips result={result} />
        <NewAchievements result={result} />
        <div className="result-actions">
          {onAgain && <button className="btn primary big" type="button" onClick={onAgain}>Otra ronda</button>}
          <a className={`btn ${onAgain ? 'ghost' : 'primary big'}`} href={spec.backHref}>{spec.backLabel}</a>
        </div>
      </div>
    </main>
  );
}

/** El cierre del reto del día: cómo salió cada parte, la XP, la racha y el texto para compartir. */
function DailyResults({ spec, daily, result, outcome }: { spec: PlaySpec; daily: DailyChallenge; result: AppliedResult; outcome: DailyOutcome }) {
  const graded = gradeDaily(daily, outcome);
  const ok = (key: string) => graded.some((g) => g.key === key && g.ok);
  const rows: { key: string; name: string; detail: string; ok: boolean }[] = [];
  if (daily.vim && outcome.vimKeys !== undefined) {
    const par = daily.vim.exercise.par;
    const keys = outcome.vimKeys;
    const detail =
      keys === null
        ? `viste la solución, par ${par}`
        : `${plural(keys, 'tecla')}, par ${par} · ${keys < par ? 'bajo el par' : keys === par ? 'en el par' : 'sobre el par'}`;
    rows.push({ key: daily.vim.key, name: daily.vim.trackName, detail, ok: ok(daily.vim.key) });
  }
  if (daily.typing && outcome.typing) {
    const verdict = typingVerdict(outcome.typing, daily.typing.exercise);
    const goal = verdict === 'over' ? 'bajo la meta' : verdict === 'par' ? 'meta cumplida' : 'superaste la meta';
    const detail = `${Math.round(outcome.typing.wpm)} PPM, ${Math.round(outcome.typing.accuracy * 100)} % · ${goal}`;
    rows.push({ key: daily.typing.key, name: daily.typing.trackName, detail, ok: ok(daily.typing.key) });
  }
  if (daily.track && outcome.trackCorrect !== undefined) {
    rows.push({ key: daily.track.key, name: daily.track.trackName, detail: outcome.trackCorrect ? 'a la primera' : 'no salió a la primera', ok: ok(daily.track.key) });
  }
  return (
    <main className="page narrow center-page">
      <div className="card result-card">
        <p className="eyebrow">{spec.title}</p>
        <h1>Reto del día terminado</h1>
        {/* Cada parte dice con palabras cómo salió y cuánta XP dio: el ✓ y el ✗ acompañan, no reemplazan. */}
        <ul className="daily-parts" aria-label="Cómo te fue">
          {rows.map((r) => (
            <li key={r.key} className={r.ok ? 'is-ok' : 'is-miss'}>
              <span><strong>{r.name}</strong>: {r.detail}</span>{' '}
              <span className="daily-mark">{r.ok ? `✓ +${DAILY_XP} XP` : '✗ sin XP'}</span>
            </li>
          ))}
        </ul>
        {rows.some((r) => !r.ok) && <p className="muted small">Lo que no salió vuelve mañana al repaso.</p>}
        {result.xp > 0 && <p className="xp-gain"><Bolt /> +{result.xp} XP</p>}
        <DayChips result={result} />
        <NewAchievements result={result} />
        <ShareBox text={dailyShareText(daily, outcome)} />
        <div className="result-actions">
          <a className="btn primary big" href={spec.backHref}>{spec.backLabel}</a>
          <a className="btn ghost" href={hrefFor({ name: 'dojo' })}>Ir a Práctica</a>
        </div>
      </div>
    </main>
  );
}
