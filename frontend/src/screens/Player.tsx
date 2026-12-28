// El reproductor: una sesión de ejercicios con su corrección. Sirve para un nivel (con lección, vidas y
// estrellas), para el modo legendario de un nivel (sin lección ni ayudas y sin errores), para el repaso, el repaso
// por adelantado, la práctica libre y el reto del día (sin vidas) y para la prueba de saltar mundos (el jefe con dos
// vidas) y para el examen de una certificación (sin ayudas ni segundas vueltas: cada pregunta se responde una vez).
// Lo que cambia entre modos está en `PlaySpec`; las reglas, en src/core.

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { turnSeed } from '../core/answers';
import { examByWorld, type ExamWorld, type ExamWorldScore } from '../core/certification';
import { dailyShareText, gradeDaily, isDailyCodeDone, type DailyChallenge, type DailyOutcome } from '../core/daily';
import { MASCOTS } from '../core/cosmetics';
import {
  applyDaily,
  applyExam,
  applyLegendary,
  applyOutcome,
  applyPlacement,
  applySession,
  DAILY_XP,
  dayOf,
  fileMissed,
  isCleanRound,
  isCompleted,
  levelKey,
  MASTERY_MAX,
  MASTERY_TO_UNLOCK,
  masteryOf,
  mergeProgress,
  PLACEMENT_MAX_MISTAKES,
  playerLevel,
  type AppliedResult,
  type Progress,
} from '../core/game';
import { pickRecallCards } from '../core/recall';
import { CHALLENGE_SIZE, ROUND_NAMES } from '../core/rounds';
import type { MedalGrade } from '../core/medals';
import { BOOST_SESSIONS, boostsLeft, monthName, questText, sessionSeconds } from '../core/quests';
import { clearSavedPlay, closePlay, kindOf, loadSavedPlay, newPlayId, saveSavedPlay, type SavedKind, type SavedPlay } from '../core/resume';
import { recordKeyStats, saveDailyShare } from '../core/storage';
import type { Demo, Exercise, SyntaxId, TrackLike } from '../core/types';
import { afterPause, canReachAccuracy, DEFAULT_MIN_ACCURACY, draftStats, textId, typingVerdict, type KeyStats, type TypingDraft, type TypingStats } from '../core/typing';
import { RecallCards } from '../exercises/RecallCards';
import { TrapView, trapReport } from '../exercises/TrapView';
import { TypingChallenge } from '../exercises/TypingChallenge';
import { VimChallenge, vimVerdict, type VimSolved } from '../exercises/VimChallenge';
import {
  BugView,
  FixView,
  ChoiceView,
  InputView,
  MatchView,
  OrderView,
  correctAnswerText,
  emptyAnswer,
  grade,
  isAnswered,
  type AnswerValue,
} from '../exercises/views';
import { puzzleForLevel } from '../puzzles/catalog';
import { hrefFor, useGame } from '../state';
import { CodeBlock } from '../ui/Code';
import { Bolt, Confetti, Flame, Hearts, MasteryMeter, ProgressBar, Stars, TrackBadge } from '../ui/common';
import { LessonDemo } from '../ui/demo/LessonDemo';
import { AchievementIcon, Glyph, Medal } from '../ui/Icons';
import { ListenButton } from '../ui/Listen';
import { Inline, Markdown } from '../ui/Markdown';
import { Mascot, MascotSays, useMascotLine, type MascotMood } from '../ui/Mascot';
import { plural } from '../ui/plural';
import { motionReduced } from '../ui/reading';
import { ReportLink, chosenAnswerText, exerciseCode, type ReportTarget } from '../ui/ReportLink';
import { ShareBox } from '../ui/Share';
import { play } from '../ui/sound';
import { medalCheer, TrackMedal } from '../ui/TrackMedal';

/** Un ejercicio de la sesión, con de dónde viene (para el repaso) y cómo resaltar su código. */
export interface SessionItem {
  exercise: Exercise;
  key: string;
  trackId: string;
  levelId: string;
  syntax: SyntaxId;
  /** La dificultad estimada (core/ability.ts): con ella, la respuesta corrige la habilidad de la pista. */
  difficulty?: number;
  /** La probabilidad de acertarlo es baja para quien juega: se avisa, como en Duolingo. */
  hard?: boolean;
  /** Es de repaso, de otro nivel de la pista (core/rounds.ts): el título de ese nivel. */
  from?: string;
}

/** La ronda de un nivel que se juega (core/rounds.ts): cuál es, cómo se llama y con qué dominio se empezó. */
export interface RoundInfo {
  index: 1 | 2 | 3;
  name: string;
  /** Ejercicios de repaso que trae, de otros niveles. */
  reviews: number;
  /** El dominio del nivel antes de esta ronda. */
  masteryBefore: number;
  /** El título del nivel siguiente, para decir si la ronda lo abre. */
  nextTitle?: string;
}

export interface PlaySpec {
  /** `ahead`: repasar por adelantado (se cierra como una práctica); `daily`: el reto del día; `legendary`: el modo
   * legendario de un nivel; `exam`: el examen de la certificación de una pista. */
  mode: 'level' | 'legendary' | 'review' | 'practice' | 'placement' | 'ahead' | 'daily' | 'exam';
  title: string;
  color: string;
  items: SessionItem[];
  /** Vidas; `null` = sin vidas (repaso y práctica). */
  hearts: number | null;
  backHref: string;
  backLabel: string;
  /** La lección, para los niveles: se lee antes y se puede reabrir durante la partida. */
  /** La lección del nivel, con su animación si la tiene (`demo`). */
  lesson?: { markdown: string; syntax: SyntaxId; trackName: string; glyph: string; demo?: Demo };
  /** El modo legendario no tiene lección: antes de empezar se dicen sus reglas. */
  intro?: { trackName: string; glyph: string };
  level?: { trackId: string; levelId: string; boss: boolean };
  placement?: { track: TrackLike; worldIndex: number; worldTitle: string };
  /** Dónde se practica: la pista y, si es la de un mundo o el repaso rápido de un nivel, ese mundo o ese nivel. Con él,
   * la práctica se guarda a medias (core/resume.ts) y se retoma por su enlace. */
  practice?: { trackId: string; worldIndex?: number; levelId?: string };
  nextHref?: string;
  /** Para "Otra ronda" en la práctica: arma una sesión nueva. */
  onAgain?: () => void;
  /** La ronda del nivel que se juega; sin ella, el nivel se juega como una partida suelta. */
  round?: RoundInfo;
  /** Arma la ronda siguiente del nivel (otros ejercicios): el cierre la ofrece en vez de repetir la misma. */
  onNextRound?: () => void;
  /** Abre el desafío de difíciles (core/rounds.ts, pickChallenge): el cierre de una ronda limpia lo ofrece. */
  onChallenge?: () => void;
  /** La sesión es ese desafío: se cierra como una práctica, con su propio título. */
  challenge?: boolean;
  /** El nivel que ofreció el desafío. Con él, el desafío se guarda a medias (core/resume.ts) y se retoma por su enlace,
   * `#desafio-<pista>--<nivel>`. */
  challengeOf?: { trackId: string; levelId: string };
  /** El id del nivel siguiente: para saber, al cerrar, si quedó abierto. */
  nextLevelId?: string;
  /** El reto del día que se juega: con él se califica cada parte al terminar. */
  daily?: DailyChallenge;
  /** El examen de una certificación: de qué pista, cuántas preguntas tienen que salir bien y los mundos de la pista
   * (`examWorlds`), para decir al final cómo le fue a cada uno. */
  exam?: { trackId: string; trackName: string; pass: number; worlds: ExamWorld[] };
  /** Una partida guardada a medias (core/resume.ts), de un nivel (legendario o no), del desafío, del repaso del día, de
   * repasar por adelantado, del reto del día, de la práctica o de la prueba para saltar un mundo: se sigue desde ahí, sin la
   * lección. `items` tiene que ser el de la partida guardada. */
  resume?: SavedPlay;
}

/** Las partidas a medias que una práctica, un repaso por adelantado o un desafío no reemplazan (#240). El desafío
 * también es de esas: se gana con una ronda limpia y no se vuelve a ofrecer. */
const STICKY = new Set<SavedKind>(['level', 'legendary', 'challenge', 'placement']);

/** `elsewhere`: la misma partida, retomada en otra pestaña, ya se cerró allá (core/resume.ts): aquí no se cuenta. */
type Phase = 'lesson' | 'play' | 'done' | 'failed' | 'elsewhere';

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
  /** Mecanografía: lo que va del texto, mientras no se termina (se guarda con la partida). */
  typingSoFar?: TypingDraft;
}

/** Aciertos seguidos que devuelven una vida en un nivel. */
export const STREAK_FOR_HEART = 5;

const KIND_LABEL: Record<Exercise['kind'], string> = {
  choice: 'Elige la respuesta',
  input: 'Escribe la respuesta',
  order: 'Ordena las líneas',
  bug: 'Encuentra el error',
  fix: 'Arregla el error',
  match: 'Empareja',
  vim: 'Reto de Vim',
  typing: 'Mecanografía',
  trap: 'Salva a Peuco',
};

/** Salir a medias: el nombre del botón (y de la pregunta) y qué se pierde, según la sesión. */
const LEAVE: Record<PlaySpec['mode'], { label: string; what: string }> = {
  level: { label: 'Salir del nivel', what: 'partida' },
  legendary: { label: 'Salir del modo legendario', what: 'partida' },
  review: { label: 'Salir del repaso', what: 'sesión' },
  practice: { label: 'Salir de la práctica', what: 'ronda' },
  placement: { label: 'Salir de la prueba', what: 'partida' },
  ahead: { label: 'Salir del repaso', what: 'sesión' },
  daily: { label: 'Salir del reto', what: 'partida' },
  exam: { label: 'Salir del examen', what: 'vuelta (no cuenta como intento)' },
};

export function Player({ spec }: { spec: PlaySpec }) {
  const { progress, setProgress, tracks, user, fetchServerProgress } = useGame();
  const items = spec.items;
  const maxHearts = spec.hearts ?? 0;
  const withHearts = spec.hearts !== null;
  const total = items.length;

  const legendary = spec.mode === 'legendary';
  // En el examen no hay ayudas y cada pregunta se responde una vez: la equivocada no vuelve al final.
  const exam = spec.mode === 'exam';
  // Se guardan a medias un nivel (también en modo legendario), el desafío de una ronda limpia, el repaso del día,
  // repasar por adelantado, el reto del día, la práctica y la prueba para saltar un mundo (#240). El examen no se
  // reanuda: ver «Una partida a medias» en docs/DISEÑO.md.
  const saveKind: SavedKind | null =
    spec.mode === 'level' && spec.level
      ? 'level'
      : spec.mode === 'legendary' && spec.level
        ? 'legendary'
        : spec.mode === 'review'
        ? 'review'
        : spec.mode === 'ahead'
          ? 'ahead'
        : spec.mode === 'daily' && spec.daily
          ? 'daily'
          : spec.mode === 'practice' && spec.challenge && spec.challengeOf
            ? 'challenge'
          : spec.mode === 'practice' && spec.practice && !spec.challenge
            ? 'practice'
          : spec.mode === 'placement' && spec.placement
            ? 'placement'
            : null;
  const saves = saveKind !== null;
  const resumed = saveKind && spec.resume && kindOf(spec.resume) === saveKind ? spec.resume : undefined;
  // El día del repaso o del reto: el de la lista que se juega, aunque se cierre pasada la medianoche.
  const playDay = useRef(resumed?.day ?? spec.daily?.day ?? dayOf(new Date()));
  // La partida tiene un id: la misma en cada pestaña que la retoma, para cerrarla (y contarla) una sola vez.
  const playId = useRef(resumed?.id ?? newPlayId());
  const [phase, setPhase] = useState<Phase>(resumed ? 'play' : spec.lesson || spec.intro ? 'lesson' : 'play');
  const [queue, setQueue] = useState<number[]>(() => resumed?.queue ?? items.map((_, i) => i));
  const [turn, setTurn] = useState<Turn>(() => {
    if (!resumed) return newTurn(items, 0, 0);
    const { index, attempt, hint, gaveUp, typing } = resumed.turn;
    // Lo que iba del texto, si sigue siendo ese texto y le falta algo (el contenido pudo cambiar entre medio). La pausa
    // desde la última tecla guardada hasta ahora cuenta, como si no se hubiera recargado: si no, recargar subía las PPM.
    const ex = items[index].exercise;
    const typingSoFar =
      typing && ex.kind === 'typing' && typing.text === textId(ex.text) && typing.pos < ex.text.length ? afterPause(typing, Date.now() - resumed.savedAt) : undefined;
    return { ...newTurn(items, index, attempt), hint, gaveUp, ...(typingSoFar ? { typingSoFar } : {}) };
  });
  const [hearts, setHearts] = useState(resumed?.hearts ?? maxHearts);
  const [solved, setSolved] = useState(resumed?.solved ?? 0);
  const [mistakes, setMistakes] = useState(resumed?.mistakes ?? 0);
  const [overPar, setOverPar] = useState(resumed?.overPar ?? 0);
  const [underPar, setUnderPar] = useState(resumed?.underPar ?? 0);
  // De los de `overPar`, cuántos son textos de mecanografía que no llegaron a la meta: el resultado los nombra
  // aparte de los retos de Vim sobre el par.
  const [belowGoal, setBelowGoal] = useState(resumed?.belowGoal ?? 0);
  const [combo, setCombo] = useState(resumed?.combo ?? 0);
  /** Aciertos seguidos para devolver una vida. También suman uno con ayuda, sobre el par o bajo la meta (#158). */
  const streak = useRef(resumed?.streak ?? 0);
  /** En qué racha se devolvió la última vida: el aviso dura hasta la respuesta siguiente. */
  const [heartBack, setHeartBack] = useState<number | null>(null);
  const [maxCombo, setMaxCombo] = useState(resumed?.maxCombo ?? 0);
  const [result, setResult] = useState<(AppliedResult & { passed?: boolean; counted?: boolean }) | null>(null);
  const [showLesson, setShowLesson] = useState(false);
  // Cuándo empezó a jugar (para la misión de tiempo y el resultado) y cuánto duró, en segundos.
  // Una partida retomada sigue con el tiempo que llevaba: el que pasó con la pestaña cerrada no cuenta.
  const startedAt = useRef<number | null>(resumed ? Date.now() - resumed.elapsedMs : null);
  const [elapsed, setElapsed] = useState(0);
  const attempts = useRef(resumed?.attempts ?? 0);
  // Para el repaso: qué ejercicios costaron algo, cuáles salieron bien a la primera y cuáles ya se resolvieron.
  const costly = useRef(new Set<number>(resumed?.costly));
  const firstTryOk = useRef(new Set<number>(resumed?.firstTry));
  const seen = useRef(new Set<number>(resumed?.seen));
  const solvedSet = useRef(new Set<number>(resumed?.solvedSet));
  // Para el reto del día: con cuántas teclas salió cada reto de Vim (null si se vio la solución) y los números de
  // cada texto.
  const vimKeysAt = useRef(new Map<number, number | null>(resumed?.vimKeys));
  const typingAt = useRef(new Map<number, TypingStats>(resumed?.typing));
  // En qué ejercicios se pidió ayuda: en el reto del día, esa parte no sale bien y vuelve al repaso, como en un nivel.
  const helped = useRef(new Set<number>(resumed?.helped));
  const [dailyOutcome, setDailyOutcome] = useState<DailyOutcome | null>(null);
  // Con cuenta, el examen espera al servidor antes de cerrarse (#119): mientras, no se cierra dos veces.
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  // Lo de ahora, para cerrar cuando contesta el servidor: en esa espera otra pestaña pudo guardar algo (evento
  // `storage` de state.tsx) que el progreso del momento en que se terminó el examen no tiene.
  const progressNow = useRef(progress);
  progressNow.current = progress;
  // Si el jugador se fue mientras se esperaba, el examen se anota igual (se respondió entero), pero sin sonido.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const item = items[turn.index];
  const ex = item.exercise;
  // Para «Reportar un error»: los nombres que se leen, no solo los ids (un ejercicio de repaso es de otro nivel).
  const itemTrack = tracks.find((t) => t.id === item.trackId);
  const itemLevelTitle = itemTrack?.worlds.flatMap((w) => w.levels).find((l) => l.id === item.levelId)?.title;
  const lessonReport: ReportTarget | null =
    spec.level && spec.lesson
      ? { trackId: spec.level.trackId, trackName: spec.lesson.trackName, levelId: spec.level.levelId, levelTitle: spec.title }
      : null;
  const promptRef = useRef<HTMLHeadingElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const outOfHearts = withHearts && hearts <= 0;

  // En cada ejercicio nuevo, el foco va a la consigna (así un lector de pantalla la lee). El editor Vim, la
  // mecanografía y los ejercicios de escribir se enfocan solos. Todos en el commit que muestra el ejercicio, no en un
  // useEffect: el cuadro con que App enfoca el título (ui/focus.ts) puede llegar antes de los efectos pasivos.
  useLayoutEffect(() => {
    if (phase === 'play' && (ex.kind === 'choice' || ex.kind === 'order' || ex.kind === 'bug' || ex.kind === 'fix' || ex.kind === 'match' || ex.kind === 'trap')) {
      promptRef.current?.focus({ preventScroll: true });
    }
  }, [phase, turn.index, turn.attempt, ex.kind]);

  useEffect(() => {
    if (phase === 'play' && startedAt.current === null) startedAt.current = Date.now();
  }, [phase]);

  // El pie con la corrección es fijo: el ejercicio deja abajo tanto espacio como mide el pie, para que nada
  // quede tapado.
  useEffect(() => {
    const el = footerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      document.documentElement.style.setProperty('--footer-h', `${el.offsetHeight}px`);
      // En una pantalla chica la corrección larga se desplaza dentro del pie: ahí recibe el foco, para leerla con las flechas.
      const text = el.querySelector<HTMLElement>('.feedback-text');
      if (text && text.scrollHeight > text.clientHeight + 1) text.tabIndex = 0;
      else text?.removeAttribute('tabindex');
    });
    ro.observe(el);
    return () => ro.disconnect();
    // Con cada ejercicio se observa de nuevo: `next` borra el alto, y si el pie nuevo mide lo mismo nadie más avisaría.
  }, [phase, turn.attempt]);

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
    streak.current = 0;
  }, [withHearts]);

  const gainCombo = useCallback(() => {
    setCombo((c) => {
      setMaxCombo((m) => Math.max(m, c + 1));
      return c + 1;
    });
    // Como la Energía de Duolingo (2025): equivocarse no corta el avance y una racha de aciertos devuelve una vida.
    // Solo en los niveles: el legendario y las pruebas miden justamente cuántos errores se tienen.
    streak.current += 1;
    if (spec.mode === 'level' && withHearts && streak.current % STREAK_FOR_HEART === 0 && hearts < maxHearts) {
      setHearts((h) => Math.min(maxHearts, h + 1));
      setHeartBack(streak.current);
    }
  }, [spec.mode, withHearts, hearts, maxHearts]);

  const check = useCallback(() => {
    if (turn.revealed || ex.kind === 'vim' || ex.kind === 'typing' || !isAnswered(ex, turn.value)) return;
    const ok = grade(ex, turn.value, item.syntax);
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
  }, [turn, ex, item.syntax, loseHeart, gainCombo, noteResult]);

  const onVimSolved = useCallback(
    ({ keys }: VimSolved) => {
      if (ex.kind !== 'vim') return;
      play('good');
      noteResult(turn.index, !turn.gaveUp && !turn.hint && keys <= ex.par, true);
      if (!vimKeysAt.current.has(turn.index)) vimKeysAt.current.set(turn.index, turn.gaveUp ? null : keys);
      setTurn((t) => ({ ...t, revealed: true, correct: true, vimKeys: keys }));
      setSolved((s) => s + 1);
      if (!turn.gaveUp) {
        if (keys < ex.par) setUnderPar((n) => n + 1);
        if (keys > ex.par) {
          setOverPar((n) => n + 1);
          // En el modo legendario, pasarse del par es un error: cuesta la vida.
          if (legendary) loseHeart();
          else gainCombo();
        } else gainCombo();
      }
    },
    [ex, turn.gaveUp, turn.hint, turn.index, noteResult, gainCombo, legendary, loseHeart],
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
      // En el modo legendario, quedar bajo la meta es un error: cuesta la vida.
      if (legendary && verdict === 'over') loseHeart();
      else gainCombo();
    },
    [ex, turn.index, turn.hint, noteResult, gainCombo, legendary, loseHeart],
  );

  // Lo que va de un texto se guarda con la partida: recargar a medias no lo empieza de nuevo con los errores en cero.
  // En el legendario, el texto que ya no puede llegar a la precisión de la meta termina el intento enseguida, como el
  // primer error de otro ejercicio: así se cierra la partida, y otra pestaña que la retomó no la gana después.
  const onTypingProgress = useCallback(
    (draft: TypingDraft) => {
      if (legendary && ex.kind === 'typing' && !turn.revealed && !canReachAccuracy(draft, ex)) {
        play('bad');
        noteResult(turn.index, false, false);
        setTurn((t) => (t.revealed ? t : { ...t, typingSoFar: undefined, revealed: true, correct: false, typing: draftStats(draft) }));
        loseHeart();
        return;
      }
      setTurn((t) => (t.revealed ? t : { ...t, typingSoFar: draft }));
    },
    [legendary, ex, turn.revealed, turn.index, noteResult, loseHeart],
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
    if (closingRef.current) return;
    // Otra pestaña con esta misma partida ya la cerró: contarla aquí daría XP y dominio sin jugar.
    if (saves && !closePlay(playId.current)) {
      setPhase('elsewhere');
      return;
    }
    const now = new Date();
    const started = startedAt.current ?? now.getTime();
    const seconds = sessionSeconds(started, now.getTime(), total);
    setElapsed(Math.max(0, Math.round((now.getTime() - started) / 1000)));
    const firstTry = [...firstTryOk.current].filter((i) => !costly.current.has(i));
    const keyOf = (i: number) => items[i].key;
    // Lo que salió limpio a la primera, con la dificultad de cada ejercicio: corrige la habilidad de la pista.
    const answers = items.flatMap((it, i) => (it.difficulty === undefined ? [] : [{ trackId: it.trackId, difficulty: it.difficulty, correct: firstTry.includes(i) }]));
    // El error encontrado (o arreglado) sin ayuda: lo que cuenta el logro «Cazabichos».
    const bugs = firstTry.filter((i) => ['bug', 'fix'].includes(items[i].exercise.kind)).length;
    const show = (r: AppliedResult & { passed?: boolean; counted?: boolean }) => {
      setProgress(r.progress);
      setResult(r);
      setPhase('done');
      if (mounted.current) play('win');
    };
    let r: AppliedResult & { passed?: boolean; counted?: boolean };
    if ((spec.mode === 'level' || spec.mode === 'legendary') && spec.level) {
      r = (spec.mode === 'legendary' ? applyLegendary : applyOutcome)(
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
          seconds,
          bugs,
          answers,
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
      if (helped.current.has(vimAt)) outcome.vimHelp = true;
      const typingIndex = at(c.typing?.key);
      const typing = typingAt.current.get(typingIndex);
      if (typing) outcome.typing = typing;
      if (helped.current.has(typingIndex)) outcome.typingHelp = true;
      const trackAt = at(c.track?.key);
      if (trackAt >= 0) outcome.trackCorrect = firstTry.includes(trackAt);
      // El reto de código va aparte: si ya se resolvió hoy, el texto para compartir suma su línea.
      if (isDailyCodeDone(progress, c.day)) outcome.code = true;
      const first = progress.challengeDay !== c.day;
      r = applyDaily(progress, gradeDaily(c, outcome), tracks, now, { combo: maxCombo, seconds });
      // El detalle no va al progreso: queda en este dispositivo para volver a copiarlo hoy.
      if (first) saveDailyShare(c.day, dailyShareText(c, outcome));
      setDailyOutcome(outcome);
    } else if (spec.mode === 'exam' && spec.exam) {
      // Sale bien lo que salió limpio a la primera: Vim dentro del par y sin ver la solución, la mecanografía en la meta.
      const results = items.map((it, i) => ({ key: it.key, correct: firstTry.includes(i) }));
      const trackId = spec.exam.trackId;
      const close = (base: Progress) => show(applyExam(base, trackId, results, tracks, now, { combo: maxCombo, seconds, bugs }));
      // Con cuenta, se cierra sobre lo que el servidor guarda ahora: si otro dispositivo reprobó hoy y este no se
      // enteró, este intento no cuenta (#119). Sin red o sin respuesta a tiempo, con lo de aquí: un aprobado de otro
      // dispositivo igual se conserva al fusionar (mergeExams se queda con el primer `passedAt`). Sin cuenta, al tiro.
      if (!user) {
        close(progress);
        return;
      }
      closingRef.current = true;
      setClosing(true);
      void fetchServerProgress().then((saved) => {
        closingRef.current = false;
        setClosing(false);
        const base = progressNow.current;
        close(saved ? mergeProgress(base, saved) : base);
      });
      return;
    } else if (spec.mode === 'placement' && spec.placement) {
      // Los que costaron (un error, pedir ayuda, ver la solución) van al repaso para mañana, como en un nivel.
      r = applyPlacement(progress, spec.placement.track, spec.placement.worldIndex, mistakes, items.map((it) => it.key), tracks, now, [...costly.current].map(keyOf), seconds);
    } else {
      const results = items.map((it, i) => ({ key: it.key, correct: firstTry.includes(i), trackId: it.trackId, difficulty: it.difficulty }));
      // Repasar por adelantado se cierra como una práctica: acertar no adelanta la caja; fallar la devuelve a la 1.
      const due = spec.mode === 'review';
      r = applySession(progress, results, due ? 'review' : 'practice', tracks, now, due, { combo: maxCombo, seconds, bugs });
    }
    show(r);
  }, [progress, spec, items, total, mistakes, overPar, underPar, maxCombo, tracks, setProgress, user, fetchServerProgress, saves]);

  const next = useCallback(() => {
    if (!turn.revealed) return;
    if (outOfHearts) {
      // En la prueba de saltar mundos, quedarse sin vidas es no pasarla: se muestra el resultado igual.
      if (spec.mode === 'placement') finish();
      else {
        // Lo fallado va al repaso aunque el jugador se vaya sin terminar el nivel (#165). En el legendario no: ahí
        // el nivel ya está dominado y el intento termina con el primer error o el primer reto sobre el par.
        if (spec.mode === 'level') {
          const missed = [...costly.current].map((i) => items[i].key);
          setProgress((p) => fileMissed(p, missed, new Date()));
        }
        setPhase('failed');
      }
      return;
    }
    const rest = queue.slice(1);
    if (!turn.correct && !exam) rest.push(turn.index);
    if (rest.length === 0) {
      finish();
      return;
    }
    // El campo del ejercicio que sigue toma el foco antes de que se mida su pie: con el alto de la corrección, la página
    // se desplazaría para destapar algo que no está tapado, y la consigna quedaría fuera de la pantalla.
    document.documentElement.style.setProperty('--footer-h', '0px');
    attempts.current += 1;
    setQueue(rest);
    setTurn(newTurn(items, rest[0], attempts.current));
  }, [turn, outOfHearts, queue, items, finish, spec.mode, exam, setProgress]);

  // La partida de un nivel se guarda en cada paso (core/resume.ts), para seguirla si la página se recarga. Un ejercicio
  // ya corregido se guarda como si se hubiera pulsado «Continuar»: recargar no da otra oportunidad con el mismo. Sin
  // vidas no se guarda nada: ese intento ya terminó. Se borra al terminar, al quedarse sin vidas y al salir con el
  // botón; solo la borra la partida que la guardó o la retomó (otro nivel abierto sin jugar no la toca).
  const ownsSaved = useRef(!!resumed);
  const forget = useCallback(() => {
    if (ownsSaved.current) clearSavedPlay(playId.current);
    ownsSaved.current = false;
  }, []);
  useEffect(() => {
    if (!saveKind) return;
    if (phase === 'done' || phase === 'failed' || phase === 'elsewhere') {
      forget();
      return;
    }
    if (phase !== 'play') return;
    // El repaso, el reto, la práctica y la prueba no tienen lección: abrirlos no es jugarlos. Hasta la primera respuesta (o la
    // ayuda), no ocupan el único lugar, que puede tener la partida a medias de un nivel. El legendario, como el nivel,
    // ya empezó al dejar atrás sus reglas, y el desafío, al aceptarlo: se gana con una ronda limpia y recargar antes de
    // contestar no tiene que perderlo.
    // Empezar un texto de mecanografía ya es jugarlo: sus errores cuentan.
    if (saveKind !== 'level' && saveKind !== 'legendary' && saveKind !== 'challenge' && !ownsSaved.current && !turn.revealed && !turn.hint && !turn.gaveUp && !turn.typingSoFar) return;
    // La práctica y repasar por adelantado se juegan cuando sea y empezarlas de nuevo no cuesta nada: no pisan la
    // partida a medias de un nivel, de un legendario, de un desafío o de una prueba, que sí costaría perder. Se juegan
    // sin guardarse. El desafío tampoco pisa las otras (la de otro nivel, a medias en otra pestaña): no cuesta vidas.
    if ((saveKind === 'practice' || saveKind === 'ahead' || saveKind === 'challenge') && !ownsSaved.current) {
      const other = loadSavedPlay();
      if (other && other.id !== playId.current && STICKY.has(kindOf(other))) return;
    }
    let rest = queue;
    let at: SavedPlay['turn'] = { index: turn.index, attempt: turn.attempt, hint: turn.hint, gaveUp: turn.gaveUp, ...(turn.typingSoFar ? { typing: turn.typingSoFar } : {}) };
    if (turn.revealed) {
      if (outOfHearts) {
        // El legendario sin vidas ya terminó: se cierra, y otra pestaña que lo retomó no lo puede ganar después del
        // error. El nivel no: «Seguir con lo que falta» sigue esta misma partida. La prueba se cierra en `finish`.
        if (saveKind === 'legendary') closePlay(playId.current);
        forget();
        return;
      }
      rest = queue.slice(1);
      if (!turn.correct) rest.push(turn.index);
      if (rest.length > 0) at = { index: rest[0], attempt: attempts.current + 1, hint: false, gaveUp: false };
    }
    ownsSaved.current = true;
    saveSavedPlay({
      version: 1,
      id: playId.current,
      savedAt: Date.now(),
      ...((saveKind === 'level' || saveKind === 'legendary') && spec.level
        ? { ...(saveKind === 'legendary' ? { kind: 'legendary' as const } : {}), trackId: spec.level.trackId, levelId: spec.level.levelId }
        : saveKind === 'challenge' && spec.challengeOf
          ? { kind: 'challenge' as const, trackId: spec.challengeOf.trackId, levelId: spec.challengeOf.levelId }
        : saveKind === 'placement' && spec.placement
          ? { kind: 'placement' as const, trackId: spec.placement.track.id, worldIndex: spec.placement.worldIndex }
          : saveKind === 'practice' && spec.practice
            ? {
                kind: 'practice' as const,
                trackId: spec.practice.trackId,
                ...(spec.practice.worldIndex !== undefined ? { worldIndex: spec.practice.worldIndex } : {}),
                ...(spec.practice.levelId !== undefined ? { levelId: spec.practice.levelId } : {}),
              }
            : { kind: saveKind as 'review' | 'ahead' | 'daily', day: playDay.current }),
      title: spec.title,
      items: items.map((it) => ({ key: it.key, ...(it.hard ? { hard: true } : {}), ...(it.from ? { review: true } : {}) })),
      queue: rest,
      turn: at,
      hearts,
      solved,
      mistakes,
      overPar,
      underPar,
      belowGoal,
      combo,
      maxCombo,
      streak: streak.current,
      attempts: turn.revealed && rest.length > 0 ? attempts.current + 1 : attempts.current,
      elapsedMs: Math.max(0, Date.now() - (startedAt.current ?? Date.now())),
      costly: [...costly.current],
      firstTry: [...firstTryOk.current],
      seen: [...seen.current],
      solvedSet: [...solvedSet.current],
      ...(saveKind === 'daily'
        ? {
            vimKeys: [...vimKeysAt.current],
            typing: [...typingAt.current].map(([i, t]) => [i, { wpm: t.wpm, accuracy: t.accuracy, elapsedMs: t.elapsedMs }] as [number, TypingStats]),
            helped: [...helped.current],
          }
        : {}),
    });
  }, [saveKind, spec.level, spec.challengeOf, spec.placement, spec.practice, spec.title, phase, queue, turn, outOfHearts, items, hearts, solved, mistakes, overPar, underPar, belowGoal, combo, maxCombo, forget]);

  // Retomada con el último ejercicio ya corregido: solo faltaba cerrar la partida.
  const finishOnResume = useRef(resumed?.queue.length === 0);
  useEffect(() => {
    if (!finishOnResume.current) return;
    finishOnResume.current = false;
    finish();
  }, [finish]);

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
  // Esc cierra la pregunta de salir o la lección; 1-9 eligen opción (o línea, en los de encontrar o arreglar el error: el número que
  // se ve a su lado) mientras el foco está en el ejercicio. En el editor Vim y en la mecanografía, todas las teclas
  // son del ejercicio hasta resolverlo.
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
      const numbered = ex.kind === 'choice' || ex.kind === 'trap' ? '.options .option' : ex.kind === 'bug' || ex.kind === 'fix' ? '.bug .bug-line' : null;
      if (numbered && !turn.revealed && /^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && inExercise && !target?.closest('input, textarea')) {
        const pos = Number(e.key) - 1;
        const btn = document.querySelectorAll<HTMLButtonElement>(numbered)[pos];
        if (!btn) return;
        // Elegir la línea de un `fix` pasa el foco a su caja: que el número no se escriba ahí.
        e.preventDefault();
        btn.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /**
   * Reintentar: `onlyPending` sigue con lo que faltaba (lo ya resuelto queda); si no, todo desde cero. `then` es
   * la fase con que se vuelve: la partida, o la lección para releerla antes (su «Ir a los ejercicios» sigue desde ahí).
   */
  const restart = (onlyPending = false, then: Phase = 'play') => {
    attempts.current += 1;
    const pending = items.map((_, i) => i).filter((i) => !solvedSet.current.has(i));
    const order = onlyPending && pending.length > 0 ? pending : items.map((_, i) => i);
    if (!onlyPending) {
      // Desde cero es otra partida.
      playId.current = newPlayId();
      startedAt.current = null;
      costly.current = new Set();
      firstTryOk.current = new Set();
      seen.current = new Set();
      solvedSet.current = new Set();
      vimKeysAt.current = new Map();
      typingAt.current = new Map();
      helped.current = new Set();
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
    streak.current = 0;
    setHeartBack(null);
    setResult(null);
    // Lo que quedó abierto en la partida anterior (la pregunta de salir, la lección) no pasa a la nueva.
    setAskLeave(false);
    setShowLesson(false);
    setPhase(then);
  };

  // Salir con el botón es dejar la partida: no se ofrece seguirla después.
  const leaveNow = () => {
    forget();
    window.location.hash = spec.backHref;
  };
  const leave = () => {
    if (phase === 'play' && solved > 0) setAskLeave(true);
    else leaveNow();
  };

  // Lo que dice la mascota si el intento termina antes: en el legendario, al primer error; si no, sin vidas.
  const failedLine = useMascotLine(legendary ? 'legendarioFallido' : 'sinVidas', `${spec.title}|${solved}|${legendary ? total : mistakes}`);

  if (phase === 'elsewhere') {
    return (
      <main className="page narrow">
        <h1>{spec.title}</h1>
        <p role="status">Esta partida ya se terminó en otra pestaña: lo que jugaste se contó allá, una sola vez.</p>
        <div className="hero-actions">
          <a className="btn primary" href={spec.backHref}>{spec.backLabel}</a>
        </div>
      </main>
    );
  }

  if (phase === 'lesson' && spec.intro) {
    return (
      <main className="page narrow lesson-page">
        <div className="crumbs">
          <a href={spec.backHref}>
            <TrackBadge track={{ id: spec.level?.trackId, glyph: spec.intro.glyph, color: spec.color }} size={28} /> {spec.intro.trackName}
          </a>
        </div>
        <p className="eyebrow">Modo legendario</p>
        <h1>{spec.title}</h1>
        <article className="card lesson legendary-rules">
          <p>Ya dominas este nivel. Demuéstralo de memoria:</p>
          <ul>
            <li>Sin lección ni ayudas, y sin ver la solución.</li>
            <li>Los ejercicios vienen en otro orden.</li>
            <li>Un error, un reto de Vim sobre el par o un texto de mecanografía bajo la meta terminan el intento.</li>
          </ul>
          <p>Si lo superas, el nivel queda como legendario en el mapa y la primera vez ganas XP extra.</p>
        </article>
        <div className="lesson-actions">
          <span className="muted">{plural(total, 'ejercicio')} · sin errores</span>
          <button ref={startButton} className="btn primary big" type="button" onClick={() => setPhase('play')}>
            Empezar el intento
          </button>
        </div>
      </main>
    );
  }

  if (phase === 'lesson' && spec.lesson && spec.round && spec.round.index > 1) {
    const r = spec.round;
    const opens = r.masteryBefore < MASTERY_TO_UNLOCK && r.nextTitle;
    return (
      <main className="page narrow lesson-page">
        <div className="crumbs">
          <a href={spec.backHref}>
            <TrackBadge track={{ id: spec.level?.trackId, glyph: spec.lesson.glyph, color: spec.color }} size={28} /> {spec.lesson.trackName}
          </a>
        </div>
        <p className="eyebrow">Ronda {r.index} de {MASTERY_MAX} · {r.name}</p>
        <h1>{spec.title}</h1>
        <article className="card lesson">
          <p>{r.index === 2 ? 'Lo mismo de la lección, para que se quede:' : 'Para dominar el nivel:'}</p>
          <ul className="round-rules">
            <li>{r.index === 2 ? 'Los ejercicios de este nivel, en otro orden.' : 'Los ejercicios más difíciles de este nivel, de menor a mayor.'}</li>
            {r.reviews > 0 &&
              (spec.level?.boss ? (
                <li>Uno de cada nivel de este mundo, elegido a tu medida: el jefe repasa el mundo entero.</li>
              ) : (
                <li>{r.reviews === 1 ? 'Uno de repaso' : `${r.reviews} de repaso`} de niveles anteriores, elegidos a tu medida.</li>
              ))}
            <li>La lección queda a un botón, arriba, mientras juegas.</li>
          </ul>
          {opens && <p>Al terminar esta ronda se abre «{r.nextTitle}».</p>}
        </article>
        <div className="lesson-actions">
          <span className="muted">{plural(total, 'ejercicio')}{withHearts ? ` · ${plural(maxHearts, 'vida')}` : ''}</span>
          <button ref={startButton} className="btn primary big" type="button" onClick={() => setPhase('play')}>
            Empezar la ronda
          </button>
        </div>
      </main>
    );
  }

  if (phase === 'lesson' && spec.lesson) {
    return (
      <main className="page narrow lesson-page">
        <div className="crumbs">
          <a href={spec.backHref}>
            <TrackBadge track={{ id: spec.level?.trackId, glyph: spec.lesson.glyph, color: spec.color }} size={28} /> {spec.lesson.trackName}
          </a>
        </div>
        <p className="eyebrow">
          {spec.level?.boss ? 'Jefe del mundo' : 'Lección'}
          {spec.round && <> · Ronda 1 de {MASTERY_MAX}</>}
        </p>
        <h1>{spec.title}</h1>
        <ListenButton source={spec.lesson.markdown} />
        <article className="card lesson">
          {spec.lesson.demo && <LessonDemo demo={spec.lesson.demo} syntax={spec.lesson.syntax} />}
          <Markdown source={spec.lesson.markdown} syntax={spec.lesson.syntax} />
        </article>
        {spec.level && <LessonPuzzle trackId={spec.level.trackId} levelId={spec.level.levelId} />}
        {/* El jefe es el repaso de la unidad (core/rounds.ts): se dice antes de empezar, no al encontrarse los ejercicios. */}
        {spec.level?.boss && spec.round && spec.round.reviews > 0 && (
          <p className="muted">Repasa el mundo entero: además de lo suyo, trae uno de cada nivel de este mundo.</p>
        )}
        <div className="lesson-actions">
          <span className="muted">{plural(total, 'ejercicio')}{withHearts ? ` · ${plural(maxHearts, 'vida')}` : ''}</span>
          <button ref={startButton} className="btn primary big" type="button" onClick={() => setPhase('play')}>
            {/* «Ir a los ejercicios» y no «Empezar»: el «Empezar» del inicio es otra cosa (issue #105). */}
            {spec.level?.boss ? 'Enfrentar al jefe' : 'Ir a los ejercicios'}
          </button>
        </div>
        {lessonReport && <p className="report-line"><ReportLink target={lessonReport} label="Reportar un error en la lección" /></p>}
      </main>
    );
  }

  if (phase === 'failed' && legendary) {
    return (
      <main className="page narrow center-page">
        <div className="card result-card">
          <MascotSays mood="sorprendido" line={failedLine} />
          <p className="eyebrow">Modo legendario</p>
          <h1>El intento terminó</h1>
          <p className="muted">
            Resolviste {solved} de {total}. En el modo legendario no hay margen: un error, un reto de Vim sobre el par o un
            texto bajo la meta terminan el intento. Puedes probar otra vez cuando quieras.
          </p>
          <div className="result-actions">
            <button className="btn primary big" type="button" autoFocus onClick={() => restart(false)}>
              Intentar de nuevo
            </button>
            {spec.level && (
              <a className="btn ghost" href={hrefFor({ name: 'level', trackId: spec.level.trackId, levelId: spec.level.levelId })}>
                Practicar el nivel normal
              </a>
            )}
            <a className="btn ghost" href={spec.backHref}>{spec.backLabel}</a>
          </div>
        </div>
      </main>
    );
  }

  if (phase === 'failed') {
    const pending = total - solvedSet.current.size;
    return (
      <main className="page narrow center-page">
        <div className="card result-card">
          <MascotSays mood="sorprendido" line={failedLine} />
          <Hearts left={0} max={maxHearts} />
          <h1>Te quedaste sin vidas</h1>
          <p className="muted">
            Resolviste {solved} de {total}. Sigue con {pending === 1 ? 'el que falta' : `los ${pending} que faltan`}, con todas tus vidas.
          </p>
          {/* Las vidas son por nivel y no cortan el estudio (#165): ni temporizador ni vidas que se compran. */}
          <p>Sin espera: vuelve a intentarlo ahora. Y lo que fallaste queda en tu repaso para mañana.</p>
          <div className="result-actions">
            <button className="btn primary big" type="button" autoFocus onClick={() => restart(true)}>
              Seguir con lo que falta
            </button>
            <button className="btn ghost" type="button" onClick={() => restart(false)}>Empezar de nuevo</button>
            {/* Sin vidas, volver a la lección a secas dejaba la partida muerta: su «Ir a los ejercicios» sigue con lo que falta. */}
            {spec.lesson && <button className="btn ghost" type="button" onClick={() => restart(true, 'lesson')}>Releer la lección</button>}
            <a className="btn ghost" href={spec.backHref}>{spec.backLabel}</a>
          </div>
        </div>
      </main>
    );
  }

  if (phase === 'done' && result) {
    if (spec.mode === 'level' || spec.mode === 'legendary') {
      return <Results spec={spec} result={result} stats={{ solved, mistakes, maxCombo, underPar, overPar, belowGoal, seconds: elapsed, missed: [...costly.current].map((i) => items[i].key) }} onRetry={() => restart(false)} />;
    }
    if (spec.mode === 'daily' && spec.daily && dailyOutcome) {
      return <DailyResults spec={spec} daily={spec.daily} result={result} outcome={dailyOutcome} />;
    }
    if (spec.mode === 'exam' && spec.exam) {
      const rightSet = new Set([...firstTryOk.current].filter((i) => !costly.current.has(i)));
      const byWorld = examByWorld(spec.exam.worlds, items, rightSet);
      return <ExamResults spec={spec} exam={spec.exam} result={result} right={rightSet.size} total={total} seconds={elapsed} byWorld={byWorld} />;
    }
    const firstTryRight = [...firstTryOk.current].filter((i) => !costly.current.has(i)).length;
    return <SessionResults spec={spec} result={result} firstTryRight={firstTryRight} total={total} passed={result.passed} seconds={elapsed} onAgain={spec.onAgain} />;
  }

  const answered = isAnswered(ex, turn.value);
  const continueButton = (
    <button
      className={`btn big ${turn.correct ? 'success' : 'danger'}`}
      type="button"
      autoFocus
      aria-describedby="resultado"
      aria-disabled={closing || undefined}
      onClick={next}
    >
      {outOfHearts ? 'Ver resultado' : 'Continuar'}
    </button>
  );
  const leaveLabel = LEAVE[spec.mode].label;
  // La mascota acompaña la consigna y reacciona: contenta al llegar, pensando con una respuesta elegida, celebra el
  // acierto y se sorprende con el error. No va en el examen (es una prueba seria, sin compañía) ni en la trampa, donde
  // la escena ya tiene a Peuco.
  const coach = spec.mode !== 'exam' && ex.kind !== 'trap';
  const coachMood: MascotMood = turn.revealed ? (turn.correct ? 'celebrando' : 'sorprendido') : answered ? 'pensando' : 'contento';
  return (
    <main className="page narrow play-page">
      <h1 className="sr-only">{spec.title}</h1>
      <header className="play-bar">
        <button ref={leaveButton} className="icon-btn" type="button" onClick={leave} aria-label={leaveLabel}>✕</button>
        <ProgressBar
          value={exam ? total - queue.length + (turn.revealed ? 1 : 0) : solved}
          max={total}
          color={spec.color}
          label="Avance"
          valueText={exam ? `${total - queue.length + (turn.revealed ? 1 : 0)} de ${total} preguntas` : `${solved} de ${total} ejercicios`}
        />
        {combo >= 2 && <span className="combo" key={combo}>×{combo}</span>}
        {boostsLeft(progress) > 0 && <span className="pill boost" title="Por cumplir las tres misiones de un día">XP doble</span>}
        {spec.lesson && (
          <button className="btn ghost small-btn" type="button" onClick={() => setShowLesson(true)}>
            Lección
          </button>
        )}
        {withHearts && <Hearts left={hearts} max={maxHearts} />}
        <span className="heart-back" role="status">
          {heartBack !== null && heartBack === combo ? `+1 vida por ${STREAK_FOR_HEART} seguidas` : ''}
        </span>
      </header>
      {spec.mode === 'level' && spec.round && (
        <p className="session-tag">
          Ronda {spec.round.index} de {MASTERY_MAX} · {spec.round.name}
        </p>
      )}
      {spec.mode !== 'level' && (
        <p className="session-tag">
          {spec.title}
          {item.trackId && <span className="muted"> · {tracks.find((t) => t.id === item.trackId)?.name}</span>}
          {/* La prueba no tiene lección: la regla para pasarla se dice antes de empezar, no al final. */}
          {spec.mode === 'placement' && <span className="muted"> · {plural(PLACEMENT_MAX_MISTAKES, 'error', 'errores')} como máximo</span>}
          {spec.exam && <span className="muted"> · {spec.exam.pass} de {total} para aprobar</span>}
        </p>
      )}
      {askLeave && (
        <div className="confirm-bar" role="alertdialog" aria-label={leaveLabel} aria-describedby="confirmar-salida">
          <span id="confirmar-salida">¿{leaveLabel}? Perderás lo que llevas de esta {LEAVE[spec.mode].what}.</span>
          <span className="confirm-actions">
            <button className="btn ghost" type="button" autoFocus onClick={closeAskLeave}>Seguir jugando</button>
            <button className="btn danger" type="button" onClick={leaveNow}>Salir</button>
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
            {spec.lesson.demo && <LessonDemo demo={spec.lesson.demo} syntax={spec.lesson.syntax} />}
            <Markdown source={spec.lesson.markdown} syntax={spec.lesson.syntax} />
            {lessonReport && <p className="report-line"><ReportLink target={lessonReport} label="Reportar un error en la lección" /></p>}
          </div>
        </div>
      )}

      <section className={`exercise kind-${ex.kind}`} key={`${turn.index}-${turn.attempt}`}>
        <div className={coach ? 'exercise-head has-coach' : 'exercise-head'}>
          {coach && <span className="exercise-coach"><Mascot mood={coachMood} size={64} /></span>}
          <div className="exercise-ask">
            <p className="eyebrow">{KIND_LABEL[ex.kind]}</p>
            {(item.hard || item.from) && (
              <p className="exercise-tags">
                {item.hard && <span className="pill hard">Ejercicio difícil</span>}
                {item.from && <span className="pill">Repaso de «{item.from}»</span>}
              </p>
            )}
            <h2 className="prompt" id="consigna" tabIndex={-1} ref={promptRef}><Inline text={ex.prompt} /></h2>
          </div>
        </div>
        <ExerciseBody
          ex={ex}
          itemKey={item.key}
          turn={turn}
          syntax={item.syntax}
          setValue={(v) => setTurn((t) => ({ ...t, value: v }))}
          onSubmit={check}
          onVimSolved={onVimSolved}
          onTypingSolved={onTypingSolved}
          onTypingProgress={onTypingProgress}
          onGiveUp={legendary ? undefined : onGiveUp}
          giveUpCost={withHearts ? '−1 vida' : undefined}
        />
        {ex.hint && !turn.revealed && !legendary && !exam && (
          turn.hint ? (
            <p className="hint"><strong>Ayuda:</strong> <Inline text={ex.hint} /></p>
          ) : (
            <button
              className="link-btn"
              type="button"
              onClick={() => {
                costly.current.add(turn.index);
                helped.current.add(turn.index);
                setTurn((t) => ({ ...t, hint: true }));
              }}
            >
              ¿Necesitas ayuda? <span className="muted small">(este ejercicio volverá en el repaso)</span>
            </button>
          )
        )}
        <p className="report-line">
          <ReportLink
            label="Reportar un error en este ejercicio"
            target={{
              trackId: item.trackId,
              trackName: itemTrack?.name,
              levelId: item.levelId,
              levelTitle: itemLevelTitle,
              exercise: { key: item.key, prompt: ex.prompt, code: exerciseCode(ex), answer: chosenAnswerText(ex, turn.value) },
            }}
          />
        </p>
      </section>

      <footer ref={footerRef} className={`feedback ${turn.revealed ? (turn.correct ? 'is-right' : 'is-wrong') : ''}`}>
        {turn.revealed ? (
          <div className="feedback-inner">
            {/* La marca del veredicto: decorativa, el título lo dice con palabras. */}
            <span className="feedback-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width={26} height={26} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                <path d={turn.correct ? 'M5 12.5l4.5 4.5L19 7.5' : 'M6.5 6.5l11 11M17.5 6.5l-11 11'} />
              </svg>
            </span>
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
                    : turn.typing !== null
                      ? typingText(turn.typing, ex)
                      : wrongTitle(ex.kind, turn.attempt, ex.kind === 'fix' && turn.value?.kind === 'fix' && turn.value.line === ex.answer)}
              </strong>
              {/* En Vim, la solución ya está arriba, dibujada en teclas: la notación cruda (`iw<Esc>`) sobraría. Al
                  elegir una opción o una línea, la correcta ya queda marcada en su lugar con ✓: aquí se repetiría, así
                  que solo la oye el lector de pantalla (este pie es la descripción del botón para seguir). */}
              {!turn.correct && ex.kind !== 'vim' && ex.kind !== 'typing' && (
                <div className={ex.kind === 'choice' || ex.kind === 'bug' || ex.kind === 'trap' ? 'correct-answer sr-only' : 'correct-answer'}>
                  <span>Respuesta correcta:</span>
                  {ex.kind === 'match' ? (
                    <ul className="match-answer">
                      {ex.pairs.map(([a, b]) => (
                        <li key={a}>
                          <Inline text={a} /> <span aria-hidden="true">→</span><span className="sr-only">:</span> <Inline text={b} />
                        </li>
                      ))}
                    </ul>
                  ) : ex.kind === 'order' || ex.kind === 'input' || ex.kind === 'fix' ? (
                    <CodeBlock code={correctAnswerText(ex)} syntax={ex.kind === 'input' && !ex.code ? 'plain' : item.syntax} />
                  ) : (
                    <>
                      {' '}
                      <span className="answer-text">{ex.kind === 'choice' ? <Inline text={correctAnswerText(ex)} /> : correctAnswerText(ex)}</span>
                    </>
                  )}
                </div>
              )}
              {/* La consola de la trampa ya lo dice arriba, junto a la escena: aquí solo lo oye el lector de pantalla. */}
              {ex.kind === 'trap' && turn.value?.kind === 'choice' && turn.value.index !== null && (
                <p className="sr-only">
                  Peuco corrió tu código: {trapReport(ex, turn.value.index).output}. {trapReport(ex, turn.value.index).outcome}
                </p>
              )}
              {!turn.correct && chosenFeedback(ex, turn.value) && (
                <p className="explain chosen"><Inline text={chosenFeedback(ex, turn.value)!} /></p>
              )}
              <p className="explain"><Inline text={ex.explain} /></p>
            </div>
            {exam ? (
              // Como «Entrando…» en el perfil: el botón conserva su nombre, en espera (aria-disabled, sin soltar el foco),
              // y un aviso de estado que se lee en la página dice qué pasa. Siempre está, vacío mientras no espera: un
              // lector anuncia lo que cambia en una región que ya existía.
              <div className="feedback-action">
                {continueButton}
                <p className="muted small exam-status" role="status">
                  {closing ? 'Cerrando el examen…' : ''}
                </p>
              </div>
            ) : (
              continueButton
            )}
          </div>
        ) : ex.kind === 'typing' ? (
          <div className="feedback-inner">
            <span className="muted small">
              Se corrige solo al escribir el último carácter. Meta: {ex.targetWpm} <abbr title="palabras por minuto">PPM</abbr> con {Math.round((ex.minAccuracy ?? DEFAULT_MIN_ACCURACY) * 100)} % de precisión.
            </span>
          </div>
        ) : ex.kind !== 'vim' ? (
          <div className="feedback-inner">
            <span className="muted small kbd-hint-only">{answered && ex.kind !== 'match' ? 'Enter para comprobar' : ''}</span>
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

function ExerciseBody({ ex, itemKey, turn, syntax, setValue, onSubmit, onVimSolved, onTypingSolved, onTypingProgress, onGiveUp, giveUpCost }: {
  ex: Exercise;
  /** La clave del ejercicio (`SessionItem.key`): con ella, dos niveles no barajan sus opciones igual. */
  itemKey: string;
  turn: Turn;
  syntax: SyntaxId;
  setValue: (v: AnswerValue) => void;
  onSubmit: () => void;
  onVimSolved: (r: VimSolved) => void;
  onTypingSolved: (s: TypingStats, keys: KeyStats) => void;
  onTypingProgress: (draft: TypingDraft) => void;
  onGiveUp?: () => void;
  giveUpCost?: string;
}) {
  const seed = turnSeed(turn.index, turn.attempt, itemKey);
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
    case 'fix':
      return v?.kind === 'fix' ? <FixView ex={ex} value={v} onChange={setValue} {...common} /> : null;
    case 'match':
      return v?.kind === 'match' ? <MatchView ex={ex} value={v} onChange={setValue} {...common} /> : null;
    case 'trap':
      return v?.kind === 'choice' ? <TrapView ex={ex} value={v} onChange={setValue} {...common} /> : null;
    case 'typing':
      return <TypingChallenge ex={ex} locked={turn.revealed} onSolved={onTypingSolved} initial={turn.typingSoFar} onProgress={onTypingProgress} />;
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
  if ((ex.kind === 'choice' || ex.kind === 'trap') && v?.kind === 'choice' && v.index !== null) return ex.feedback?.[String(v.index)];
  if (ex.kind === 'bug' && v?.kind === 'bug' && v.line !== null) return ex.lineFeedback?.[String(v.line)];
  if (ex.kind === 'fix' && v?.kind === 'fix' && v.line !== null) return ex.lineFeedback?.[String(v.line)];
  return undefined;
}

const RIGHT = ['¡Bien!', '¡Exacto!', '¡Eso es!', '¡Perfecto!', '¡Muy bien!'];
const pick = (list: string[], n: number) => list[n % list.length];

/** Los títulos de un error, por tipo de ejercicio: dicen qué falló sin sequedad; la explicación de abajo dice por qué. */
const WRONG: Partial<Record<Exercise['kind'], string[]>> = {
  choice: ['Casi: esa no es', 'Esa no era: mira por qué', 'Todavía no: aquí va la clave'],
  trap: ['Casi: esa no es', 'Esa no era: mira por qué', 'Todavía no: aquí va la clave'],
  // No afirma nada de la línea elegida: en «¿qué línea falla primero?» puede fallar también, pero después.
  bug: ['Casi: el error está en otra línea', 'Todavía no: el error está en otra parte'],
  fix: ['Casi: el error está en otra línea', 'Todavía no: el error está en otra parte'],
  order: ['Casi: el orden no es ese', 'Alguna línea va en otro lugar'],
  match: ['Casi: algún par no va así', 'Todavía no: hay parejas cruzadas'],
  input: ['Casi: no es eso', 'Esa no es la respuesta: mira por qué'],
};
/** En un `fix`, la línea era esa y falló lo escrito. */
const WRONG_FIX = ['Casi: la línea es esa, la corrección no', 'Todavía no: es esa línea, corregida de otra forma'];
const WRONG_OTHER = ['Casi: todavía no', 'Todavía no: mira por qué'];

/** El título del pie cuando la respuesta no es la correcta; `n` lo varía de un intento al siguiente. */
export function wrongTitle(kind: Exercise['kind'], n: number, lineFound = false): string {
  return pick(lineFound ? WRONG_FIX : WRONG[kind] ?? WRONG_OTHER, n);
}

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

/** «2:05» o «45 s». */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Aciertos sobre respuestas dadas, en porcentaje: lo que se resolvió contra lo que se intentó. */
export function accuracy(solved: number, mistakes: number): number {
  return solved + mistakes === 0 ? 100 : Math.round((100 * solved) / (solved + mistakes));
}

function Results({ spec, result, stats, onRetry }: {
  spec: PlaySpec;
  result: AppliedResult & { passed?: boolean };
  stats: { solved: number; mistakes: number; maxCombo: number; underPar: number; overPar: number; belowGoal: number; seconds: number; missed: string[] };
  onRetry: () => void;
}) {
  const legendary = spec.mode === 'legendary';
  // Las tarjetas de recuerdo (core/recall.ts): preguntas de esta ronda, del nivel, sin sus opciones. Se ofrecen al
  // cerrar la ronda; abiertas, ocupan el lugar del resultado, y al terminar se vuelve a él.
  const ownItems = spec.items.filter((it) => !legendary && spec.round && it.levelId === spec.level?.levelId);
  const [cards] = useState(() => pickRecallCards(ownItems));
  const [recall, setRecall] = useState<'closed' | 'open' | 'done'>('closed');
  const recallDoneRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (recall === 'done') recallDoneRef.current?.focus();
  }, [recall]);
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
  const why = legendary
    ? result.passed
      ? `De memoria, ${clean}: el nivel queda como legendario.`
      : `No fue legendario: tuviste ${lost}.`
    : result.stars === 3
      ? `Tres estrellas: ${clean}.`
      : `Perdiste ${plural(3 - result.stars, 'estrella')} por ${lost}.`;
  const reduced = motionReduced();
  const round = legendary ? undefined : spec.round;
  const eyebrow = legendary
    ? 'Modo legendario'
    : spec.level?.boss
      ? '¡Jefe vencido!'
      : round
        ? `Ronda ${round.index} de ${MASTERY_MAX} terminada`
        : 'Nivel terminado';
  // El dominio después de la ronda y si el nivel siguiente quedó abierto (core/game.ts, isUnlocked).
  const mastery = spec.level ? masteryOf(result.progress.levels[levelKey(spec.level.trackId, spec.level.levelId)]) : 0;
  const nextOpen =
    !round || !spec.level || mastery >= MASTERY_TO_UNLOCK || !spec.nextLevelId || isCompleted(result.progress, spec.level.trackId, spec.nextLevelId);
  // Limpia: sin errores, sin retos sobre el par y sin nada que fue al repaso por pedir ayuda (core/game.ts, isCleanRound).
  const perfectRound = isCleanRound(stats);
  const nextRound = round && spec.onNextRound ? { index: Math.min(MASTERY_MAX, mastery + 1), name: ROUND_NAMES[Math.min(MASTERY_MAX, mastery + 1) - 1] } : null;
  // La mascota celebra lo impecable y anima lo demás; en el legendario fallido, se sorprende con quien juega.
  const great = legendary ? !!result.passed : result.stars === 3;
  const line = useMascotLine(great ? 'celebra' : legendary ? 'legendarioFallido' : 'anima', `${spec.title}|${result.progress.xp}`);
  if (recall === 'open') {
    return (
      <main className="page narrow center-page">
        <RecallCards cards={cards} syntax={ownItems[0]?.syntax ?? 'plain'} onClose={() => setRecall('done')} />
      </main>
    );
  }
  return (
    <main className="page narrow center-page">
      {!reduced && recall === 'closed' && (!legendary || result.passed) && <Confetti />}
      <div className="card result-card">
        {!wonMedal(result) && <MascotSays mood={great ? 'celebrando' : legendary ? 'sorprendido' : 'contento'} line={line} />}
        <p className="eyebrow">{eyebrow}</p>
        <h1>{legendary ? (result.passed ? `¡${spec.title}: legendario!` : spec.title) : spec.title}</h1>
        {legendary ? (
          result.passed && <p className="legend-mark" aria-hidden="true"><Medal glyph="gem" kind="reto" size={56} /></p>
        ) : (
          <Stars count={result.stars} size="lg" />
        )}
        <p className="stars-why">{why}</p>
        {round && (
          <div className="mastery-line">
            <span>Dominio del nivel</span>
            <MasteryMeter value={mastery} max={MASTERY_MAX} />
            {mastery - round.masteryBefore >= 2 && <span className="pill done">Ronda limpia: vale por dos</span>}
          </div>
        )}
        {round && !nextOpen && round.nextTitle && (
          <p className="muted small">
            Una ronda más abre «{round.nextTitle}»: lo que te costó vuelve antes de seguir. Una ronda sin errores vale por dos.
          </p>
        )}
        {round && nextOpen && round.masteryBefore < MASTERY_TO_UNLOCK && round.nextTitle && <p className="small">Se abrió «{round.nextTitle}».</p>}
        <XpGain result={result} />
        {/* Repetir un nivel el mismo día no da XP (core/game.ts, xpFor): un cero sin explicación parece un error. */}
        {result.xp === 0 && (!legendary || result.passed) && (
          <p className="muted small xp-note">
            Hoy ya lo jugaste: {legendary ? 'vuelve otro día para ganar XP con él.' : round ? 'mejora tus estrellas o vuelve otro día para ganar XP con él.' : 'mejora tus estrellas para volver a ganar XP.'}
          </p>
        )}
        <div className="result-stats">
          <span><strong>{accuracy(stats.solved, stats.mistakes)} %</strong> de precisión</span>
          <span><strong>{formatDuration(stats.seconds)}</strong> de tiempo</span>
          <span><strong>×{stats.maxCombo}</strong> mejor combo</span>
          {stats.underPar > 0 && <span><strong>{stats.underPar}</strong> bajo el par</span>}
        </div>
        <DayChips result={result} />
        <NewMedals result={result} />
        <NewAchievements result={result} />
        {/* Como Duolingo desde octubre de 2026: al final de la lección, recordar sin opciones. */}
        {cards.length > 0 && recall === 'closed' && (
          <div className="challenge-offer">
            <p>
              <strong>Tarjetas de recuerdo:</strong> {cards.length} preguntas de esta ronda, sin opciones. Recordar sin
              ayuda es lo que más fija.
            </p>
            <button className="btn" type="button" onClick={() => setRecall('open')}>Repasar con tarjetas</button>
          </div>
        )}
        {recall === 'done' && (
          <p className="muted small" tabIndex={-1} ref={recallDoneRef}>Tarjetas de recuerdo hechas.</p>
        )}
        {/* Como Duolingo desde 2025: después de una lección perfecta, unos ejercicios difíciles, con quien te anima. */}
        {round && perfectRound && spec.onChallenge && (
          <div className="challenge-offer">
            <p>
              <strong>¡Ronda perfecta!</strong> ¿Te atreves con {CHALLENGE_SIZE} ejercicios difíciles? No cuestan vidas y lo
              que salga mal vuelve al repaso.
            </p>
            <button className="btn" type="button" onClick={spec.onChallenge}>Aceptar el desafío</button>
          </div>
        )}
        <div className="result-actions">
          {legendary ? (
            <a className="btn primary big" href={spec.backHref}>{spec.backLabel}</a>
          ) : !nextOpen && nextRound ? (
            <button className="btn primary big" type="button" onClick={spec.onNextRound}>
              Seguir con la ronda {nextRound.index}: {nextRound.name}
            </button>
          ) : spec.nextHref ? (
            <a className="btn primary big" href={spec.nextHref}>Siguiente nivel</a>
          ) : (
            <a className="btn primary big" href={hrefFor({ name: 'home' })}>¡Pista terminada! Elegir otra</a>
          )}
          {/* Las dos salidas secundarias en una fila: el botón principal sube y no quedan tres barras iguales. */}
          <div className="result-secondary">
            {nextRound && nextOpen ? (
              <button className="btn ghost" type="button" onClick={spec.onNextRound}>
                {mastery < MASTERY_MAX ? `Ronda ${nextRound.index}: ${nextRound.name}` : 'Practicar otra vez'}
              </button>
            ) : (
              !nextRound && <button className="btn ghost" type="button" onClick={onRetry}>{legendary ? 'Otro intento legendario' : 'Repetir'}</button>
            )}
            {!legendary && <a className="btn ghost" href={spec.backHref}>{spec.backLabel}</a>}
          </div>
        </div>
      </div>
    </main>
  );
}

/**
 * La XP ganada: la de la sesión (con la XP doble, si estaba activa) y, aparte, la de las misiones cumplidas. Junto a
 * ella, las monedas que dio la partida (core/coins.ts: estrellas nuevas, misiones y grados de medalla).
 */
export function XpGain({ result }: { result: AppliedResult }) {
  const xp = result.xp + result.questXp;
  if (xp === 0 && result.coins === 0) return null;
  return (
    <>
      {/* Sin XP (repetir el mismo día) puede haber monedas: un grado de medalla nuevo. Entonces, solo las monedas. */}
      <p className="xp-gain">
        {xp > 0 && <span className="xp-amount"><Bolt /> +{xp} XP</span>}
        {result.coins > 0 && <> <span className="coin-gain">+{plural(result.coins, 'moneda')}</span></>}
      </p>
      {(result.boosted || result.questXp > 0) && (
        <p className="muted small">
          {listOf([
            result.boosted ? `${result.xp} XP de la sesión, con XP doble` : result.questXp > 0 ? `${result.xp} XP de la sesión` : '',
            result.questXp > 0 ? `${result.questXp} XP de misiones` : '',
          ].filter(Boolean))}
        </p>
      )}
    </>
  );
}

export function DayChips({ result }: { result: AppliedResult }) {
  const quests = result.questsCompleted.length > 0 || result.boostEarned || result.monthlyBadge !== null;
  const streakNews = result.streakExtended || result.streakRepaired || result.repairOffer !== null || result.streakGoalReached !== null;
  if (!quests && !streakNews && !result.offStreak && !result.leveledUp && !result.dailyGoalReached && !result.earnedFreeze && !result.usedFreezes) return null;
  // El título cambia cada dos rangos (core/game.ts, playerLevel): solo se celebra cuando de verdad hay uno nuevo.
  const rank = playerLevel(result.progress.xp);
  const newTitle = rank.title !== playerLevel(result.progress.xp - result.xp - result.questXp).title;
  return (
    <div className="result-chips">
      {result.leveledUp && <p className="banner level-up">Subiste a rango {rank.level}{newTitle ? `: ${rank.title}` : ''}</p>}
      {/* La racha que vuelve o que se puede recuperar hoy (core/streakRepair.ts) dice más que «empezaste una racha». */}
      {result.streakRepaired ? (
        <p className="banner streak"><Flame lit /> ¡Recuperaste tu racha: {plural(result.streak, 'día')}!</p>
      ) : result.repairOffer ? (
        <p className="banner streak">
          <Flame lit={false} /> Tu racha de {plural(result.repairOffer.count, 'día')} se cortó. Recupérala hoy: {result.repairOffer.left === 1 ? 'te falta' : 'te faltan'}{' '}
          {plural(result.repairOffer.left, 'partida')} que sumen a la racha.
        </p>
      ) : (
        result.streakExtended && (
          <p className="banner streak"><Flame lit /> {result.streak === 1 ? '¡Empezaste una racha!' : `Racha de ${plural(result.streak, 'día')}`}</p>
        )
      )}
      {/* Dio XP sin sumar a la racha (repetir un nivel de otro día, solo misiones) y hoy todavía no suma: que no
          parezca que la racha de hoy ya está. El calendario lo marca igual («jugaste, sin sumar a la racha»). */}
      {result.offStreak && (
        <p className="banner streak"><Flame lit={false} /> Esta partida no sumó a la racha de hoy: algo nuevo, como un nivel, una práctica de 5 ejercicios o el reto del día, sí suma.</p>
      )}
      {result.streakGoalReached !== null && (
        <p className="banner goal"><Glyph name="flag" /> ¡Cumpliste tu meta de racha: {plural(result.streakGoalReached, 'día')} seguidos!</p>
      )}
      {result.usedFreezes > 0 && <p className="banner streak">Un protector cubrió {plural(result.usedFreezes, 'día')} sin jugar</p>}
      {result.earnedFreeze && <p className="banner goal">Ganaste un protector de racha</p>}
      {result.dailyGoalReached && <p className="banner goal">Meta de hoy cumplida</p>}
      {result.questsCompleted.map((q) => (
        <p key={q.metric} className="banner quest-done"><Glyph name="target" /> Misión cumplida: {questText(q)}</p>
      ))}
      {result.boostEarned && <p className="banner boost">¡Las tres misiones! XP doble en tus {BOOST_SESSIONS} próximas partidas</p>}
      {result.monthlyBadge && <p className="banner goal"><Glyph name="badge" /> Ganaste la insignia de {monthName(result.monthlyBadge)}</p>}
    </div>
  );
}

/** Lo que un logro abre en la vitrina (core/cosmetics.ts): una mascota («Probarla»). */
function opensWith(achievementId: string): { what: string; cta: string } | null {
  const mascot = MASCOTS.find((m) => m.unlock.by === 'achievement' && m.unlock.id === achievementId);
  return mascot ? { what: `Abre la mascota ${mascot.name}`, cta: 'Probarla' } : null;
}

export function NewAchievements({ result }: { result: AppliedResult }) {
  if (result.newAchievements.length === 0) return null;
  return (
    <div className="new-achievements">
      <p className="eyebrow">Logros nuevos</p>
      {result.newAchievements.map((a) => {
        const opens = opensWith(a.id);
        return (
          <div key={a.id} className="achievement unlocked pop">
            <AchievementIcon id={a.id} />
            <span>
              <strong>{a.title}</strong>
              <br />
              <span className="muted small">{a.description}</span>
              {/* Lo nuevo se prueba en un toque: el enlace lleva a la vitrina misma, no al comienzo del perfil. */}
              {opens && (
                <span className="achievement-opens">
                  <span>{opens.what}.</span>
                  <a className="btn ghost small-btn" href={hrefFor({ name: 'profile', section: 'estilo' })}>{opens.cta}</a>
                </span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Si la partida dio una medalla: su festejo trae a la mascota, que entonces no va arriba del aviso. */
export const wonMedal = (result: AppliedResult) => result.newMedals.length > 0;

/**
 * El festejo de una medalla nueva, más grande que el de un logro: la medalla grande con su grado y su lenguaje, y la
 * mascota puesta que la celebra con su voz. Sale una vez por medalla y grado (newMedals trae solo lo que subió). Con
 * «reducir movimiento», aparece sin animación.
 */
export function NewMedals({ result }: { result: AppliedResult }) {
  return result.newMedals.map((m) => <MedalWon key={`${m.trackId}/${m.grade}`} trackId={m.trackId} grade={m.grade} />);
}

function MedalWon({ trackId, grade }: { trackId: string; grade: MedalGrade }) {
  const { tracks } = useGame();
  const line = useMascotLine('celebra', `medalla|${trackId}|${grade}`);
  const titleId = useId();
  const title = medalCheer(tracks.find((t) => t.id === trackId)?.name ?? trackId, grade);
  return (
    <section className="medal-won" aria-labelledby={titleId}>
      <TrackMedal trackId={trackId} grade={grade} size={132} />
      <h2 id={titleId}>{title}</h2>
      <MascotSays mood="celebrando" size={56} line={line} />
    </section>
  );
}

/** El cierre de un repaso, una práctica o la prueba para saltar mundos. */
function SessionResults({ spec, result, firstTryRight, total, passed, seconds, onAgain }: {
  spec: PlaySpec;
  result: AppliedResult;
  firstTryRight: number;
  total: number;
  passed?: boolean;
  seconds: number;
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
          : spec.challenge
            ? 'Desafío terminado'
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
  const failedPlacement = spec.mode === 'placement' && !passed;
  const line = useMascotLine(failedPlacement ? 'pruebaFallida' : spec.mode === 'placement' ? 'celebra' : 'sesion', `${spec.title}|${result.progress.xp}`);
  return (
    <main className="page narrow center-page">
      <div className="card result-card">
        {!wonMedal(result) && (
          <MascotSays
            mood={failedPlacement ? 'pensando' : spec.mode === 'placement' || wrong === 0 ? 'celebrando' : 'contento'}
            line={line}
          />
        )}
        <p className="eyebrow">{spec.title}</p>
        <h1>{head}</h1>
        <p className="muted">{sub}</p>
        {spec.mode !== 'placement' && (
          <div className="result-stats">
            <span><strong>{firstTryRight}</strong> de {total} a la primera</span>
            <span><strong>{formatDuration(seconds)}</strong> de tiempo</span>
          </div>
        )}
        <XpGain result={result} />
        <DayChips result={result} />
        <NewMedals result={result} />
        <NewAchievements result={result} />
        <div className="result-actions">
          {onAgain && <button className="btn primary big" type="button" onClick={onAgain}>Otra ronda</button>}
          <a className={`btn ${onAgain ? 'ghost' : 'primary big'}`} href={spec.backHref}>{spec.backLabel}</a>
        </div>
      </div>
    </main>
  );
}

/**
 * El cierre del examen de una certificación: la nota, si aprobó y qué sigue (reclamar o volver otro día). Un intento
 * que no contó (`counted: false` en `applyExam`: ya lo había reprobado hoy, en otra pestaña u otro dispositivo) lo dice,
 * con la nota pero sin aprobar.
 */
function ExamResults({ spec, exam, result, right, total, seconds, byWorld }: {
  spec: PlaySpec;
  exam: NonNullable<PlaySpec['exam']>;
  result: AppliedResult & { counted?: boolean };
  right: number;
  total: number;
  seconds: number;
  byWorld: ExamWorldScore[];
}) {
  const counted = result.counted !== false;
  const passed = counted && right >= exam.pass;
  const line = useMascotLine(passed ? 'celebra' : 'pruebaFallida', `examen|${exam.trackId}|${result.progress.xp}`);
  const wrong = total - right;
  // Sin aprobar (también un intento que no contó: igual sirve saber qué repasar), el mundo más flojo (el primero del
  // desglose) lleva a su práctica, la del final del mundo en el mapa.
  const weakest = !passed && byWorld[0] && byWorld[0].right < byWorld[0].total ? byWorld[0] : null;
  const title = !counted ? 'Este intento no cuenta' : passed ? '¡Aprobaste el examen!' : 'Esta vez no alcanzó';
  const text = !counted
    ? 'Ya rendiste este examen hoy (quizás en otra pestaña o en otro dispositivo): mañana puedes volver a rendirlo.'
    : passed
      ? `Ya puedes reclamar tu certificado de ${exam.trackName}.`
      : `Te faltaron ${plural(exam.pass - right, 'pregunta')} para aprobar. Lo que costó vuelve mañana al repaso, y mañana puedes volver a rendirlo.`;
  return (
    <main className="page narrow center-page">
      <div className="card result-card">
        {!wonMedal(result) && <MascotSays mood={passed ? 'celebrando' : 'pensando'} line={line} />}
        <p className="eyebrow">{spec.title}</p>
        <h1>{title}</h1>
        <p className="muted">{text}</p>
        <div className="result-stats">
          <span>
            <strong>{right}</strong> de {total} bien (para aprobar, {exam.pass})
          </span>
          <span><strong>{formatDuration(seconds)}</strong> de tiempo</span>
        </div>
        {passed && wrong > 0 && <p className="muted small">{plural(wrong, 'pregunta')} que no salió {wrong === 1 ? 'vuelve' : 'vuelven'} mañana al repaso.</p>}
        {/* Cuántas salieron bien en cada mundo, sin las respuestas: el examen se vuelve a rendir (#413). */}
        {byWorld.length > 1 && (
          <ul className="daily-parts exam-worlds" aria-label="Cómo te fue en cada mundo">
            {byWorld.map((w) => (
              <li key={w.worldIndex}>
                <span>
                  <strong>{w.title}</strong>: {w.right} de {w.total}
                </span>
                {w === weakest && (
                  <a className="btn ghost" href={hrefFor({ name: 'practice', trackId: exam.trackId, worldIndex: w.worldIndex })}>
                    Practicar {w.title}
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
        <XpGain result={result} />
        <DayChips result={result} />
        <NewMedals result={result} />
        <NewAchievements result={result} />
        <div className="result-actions">
          <a className="btn primary big" href={spec.backHref}>
            {passed ? 'Reclamar el certificado' : spec.backLabel}
          </a>
          {!passed && <a className="btn ghost" href={hrefFor({ name: 'practice', trackId: exam.trackId })}>Practicar {exam.trackName}</a>}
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
        : `${plural(keys, 'tecla')}, par ${par} · ${keys < par ? 'bajo el par' : keys === par ? 'en el par' : 'sobre el par'}${outcome.vimHelp ? ' · con ayuda' : ''}`;
    rows.push({ key: daily.vim.key, name: daily.vim.trackName, detail, ok: ok(daily.vim.key) });
  }
  if (daily.typing && outcome.typing) {
    const verdict = typingVerdict(outcome.typing, daily.typing.exercise);
    const goal = verdict === 'over' ? 'bajo la meta' : verdict === 'par' ? 'meta cumplida' : 'superaste la meta';
    const detail = `${Math.round(outcome.typing.wpm)} PPM, ${Math.round(outcome.typing.accuracy * 100)} % · ${goal}${outcome.typingHelp ? ' · con ayuda' : ''}`;
    rows.push({ key: daily.typing.key, name: daily.typing.trackName, detail, ok: ok(daily.typing.key) });
  }
  if (daily.track && outcome.trackCorrect !== undefined) {
    rows.push({ key: daily.track.key, name: daily.track.trackName, detail: outcome.trackCorrect ? 'a la primera' : 'no salió a la primera', ok: ok(daily.track.key) });
  }
  const allOk = rows.every((r) => r.ok);
  const line = useMascotLine(allOk ? 'celebra' : 'anima', `${spec.title}|${result.progress.xp}`);
  return (
    <main className="page narrow center-page">
      <div className="card result-card">
        {!wonMedal(result) && <MascotSays mood={allOk ? 'celebrando' : 'contento'} line={line} />}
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
        <XpGain result={result} />
        <DayChips result={result} />
        <NewMedals result={result} />
        <NewAchievements result={result} />
        <ShareBox text={dailyShareText(daily, outcome)} />
        {!outcome.code && <DailyCodeInvite />}
        <div className="result-actions">
          <a className="btn primary big" href={spec.backHref}>{spec.backLabel}</a>
          <a className="btn ghost" href={hrefFor({ name: 'dojo' })}>Ir a Práctica</a>
        </div>
      </div>
    </main>
  );
}

/** La invitación a la cuarta parte del reto, que es opcional: el reto de código, en JavaScript o en Python. */
export function DailyCodeInvite() {
  return (
    <p className="daily-code-invite">
      ¿Te quedan ganas? <a href={hrefFor({ name: 'dailyCode' })}>Resuelve el reto de código</a>: una función con cinco
      pruebas, en JavaScript o en Python. Es opcional y da {DAILY_XP} XP más.
    </p>
  );
}

/** El enlace de la lección a su puzzle, si el nivel tiene uno (puzzles/catalog.ts, `LEVEL_PUZZLES`): lo mismo, de otra forma. */
function LessonPuzzle({ trackId, levelId }: { trackId: string; levelId: string }) {
  const puzzle = puzzleForLevel(trackId, levelId);
  if (!puzzle) return null;
  return (
    <p className="lesson-puzzle">
      Para practicar lo mismo de otra forma, prueba el puzzle{' '}
      <a href={hrefFor({ name: 'puzzle', kind: puzzle.kind, puzzleId: puzzle.puzzleId })}>{puzzle.name}</a>.
    </p>
  );
}
