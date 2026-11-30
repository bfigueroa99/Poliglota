// Mecanografía: el avance de quien tipea y sus números (palabras por minuto y precisión). Puro, sin DOM.

import type { TypingExercise } from './types';

export interface TypingState {
  /** Cuántos caracteres del texto ya están bien tipeados. */
  pos: number;
  keystrokes: number;
  errors: number;
  /** Si la última tecla fue un error (para marcarlo en pantalla). */
  lastError: boolean;
  startedAt: number | null;
  finishedAt: number | null;
}

export const DEFAULT_MIN_ACCURACY = 0.95;

export function startTyping(): TypingState {
  return { pos: 0, keystrokes: 0, errors: 0, lastError: false, startedAt: null, finishedAt: null };
}

/** Una tecla: si es el carácter que sigue, avanza; si no, cuenta un error y se queda ahí. */
export function typeKey(state: TypingState, text: string, ch: string, now: number): TypingState {
  if (state.finishedAt !== null || state.pos >= text.length) return state;
  const startedAt = state.startedAt ?? now;
  const ok = ch === text[state.pos];
  const pos = ok ? state.pos + 1 : state.pos;
  return {
    pos,
    keystrokes: state.keystrokes + 1,
    errors: state.errors + (ok ? 0 : 1),
    lastError: !ok,
    startedAt,
    finishedAt: pos === text.length ? now : null,
  };
}

export interface TypingStats {
  /** Palabras por minuto, contando una palabra cada 5 caracteres (la convención de la mecanografía). */
  wpm: number;
  /** De 0 a 1: teclas correctas sobre teclas pulsadas. */
  accuracy: number;
  elapsedMs: number;
}

export function typingStats(state: TypingState, now: number): TypingStats {
  if (state.startedAt === null) return { wpm: 0, accuracy: 1, elapsedMs: 0 };
  const elapsedMs = Math.max(1, (state.finishedAt ?? now) - state.startedAt);
  // Con menos de un segundo la cifra se dispara: no tiene sentido mostrarla todavía.
  const wpm = elapsedMs < 1000 ? 0 : state.pos / 5 / (elapsedMs / 60000);
  const accuracy = state.keystrokes === 0 ? 1 : (state.keystrokes - state.errors) / state.keystrokes;
  return { wpm, accuracy, elapsedMs };
}

/**
 * Contra la meta del ejercicio, como el par de Vim: `over` si no llegó a la velocidad o a la precisión,
 * `under` si la pasó con holgura (30 % más rápido y casi sin errores), `par` si la cumplió.
 */
export function typingVerdict(stats: Pick<TypingStats, 'wpm' | 'accuracy'>, ex: Pick<TypingExercise, 'targetWpm' | 'minAccuracy'>): 'under' | 'par' | 'over' {
  const minAcc = ex.minAccuracy ?? DEFAULT_MIN_ACCURACY;
  if (stats.wpm < ex.targetWpm || stats.accuracy < minAcc) return 'over';
  if (stats.wpm >= ex.targetWpm * 1.3 && stats.accuracy >= Math.max(minAcc, 0.98)) return 'under';
  return 'par';
}
