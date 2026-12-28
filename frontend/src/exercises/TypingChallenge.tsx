// Un ejercicio de mecanografía: el texto, el teclado con la tecla que sigue y los números en vivo.
// Termina solo al tipear el último carácter; una tecla equivocada cuenta como error y no avanza.

import { memo, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { TypingExercise } from '../core/types';
import { DEFAULT_MIN_ACCURACY, heatSummary, keyHeatmap, resumeTyping, startTyping, typeKey, typingConsistency, typingDraft, typingStats, type KeyStats, type TypingDraft, type TypingState, type TypingStats } from '../core/typing';
import { Keyboard, KeyHeatmap } from '../ui/Keyboard';
import { KeyboardLayoutPicker } from '../ui/KeyboardLayoutPicker';

interface Props {
  ex: TypingExercise;
  locked: boolean;
  /** Al terminar: los números del texto y, por tecla, aciertos, errores y tiempo (para las teclas débiles). */
  onSolved: (stats: TypingStats, keys: KeyStats) => void;
  /** Teclas débiles para marcar en el teclado de la pantalla. */
  weak?: readonly string[];
  /** Lo que iba del texto antes de recargar la página (#240): se sigue desde ahí, con sus errores y su tiempo. */
  initial?: TypingDraft;
  /** Tras cada tecla que no lo termina, lo que va del texto, para guardarlo. */
  onProgress?: (draft: TypingDraft) => void;
}

const fmtPct = (x: number) => `${Math.round(x * 100)} %`;

export function TypingChallenge({ ex, locked, onSolved, weak, initial, onProgress }: Props) {
  const [state, setState] = useState<TypingState>(() => (initial ? resumeTyping(initial, performance.now()) : startTyping()));
  const [now, setNow] = useState(() => performance.now());
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const solved = useRef(false);
  const textId = useId();
  const hintId = useId();
  // Para lectores de pantalla: tras un error, qué tecla toca; al terminar una palabra, la que sigue.
  const [say, setSay] = useState('');

  // En el commit que lo muestra, como el editor Vim (ver VimEditor): así el foco no pasa antes por el título.
  useLayoutEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  // Lo que va del texto, tras cada tecla. En un efecto: avisar al reproductor no es parte del nuevo estado. De layout y no
  // pasivo: con uno pasivo, el guardado de la partida llegaba una tarea después de pintar la tecla, y recargar justo
  // entonces perdía la última (la e2e de #240 fallaba 1 de cada 20).
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const resumedAt = useRef(initial ? state : null);
  useLayoutEffect(() => {
    if (state === resumedAt.current) return;
    const draft = typingDraft(state, ex.text);
    if (draft) onProgressRef.current?.(draft);
  }, [state, ex.text]);

  // El reloj corre solo mientras se tipea, para que la cifra de PPM se mueva en vivo.
  useEffect(() => {
    if (state.startedAt === null || state.finishedAt !== null) return;
    const id = window.setInterval(() => setNow(performance.now()), 250);
    return () => window.clearInterval(id);
  }, [state.startedAt, state.finishedAt]);

  const press = useCallback(
    (ch: string) => {
      if (locked || solved.current) return;
      setState((s) => {
        const t = performance.now();
        const next = typeKey(s, ex.text, ch, t);
        if (next.finishedAt !== null && !solved.current) {
          solved.current = true;
          const stats = typingStats(next, t);
          // Fuera del setState: avisar al reproductor es un efecto, no parte del nuevo estado.
          queueMicrotask(() => onSolved(stats, next.keys));
          // El resultado aparece donde estaba el teclado, con el campo ya bloqueado: se resume en la región viva.
          setSay(`Terminado. ${heatSummary(next)}`);
        }
        if (next.finishedAt !== null) {
          // Ya dicho arriba.
        } else if (next.lastError && next.errors > s.errors) {
          const want = ex.text[next.pos];
          setSay(`Error: la tecla es ${want === ' ' ? 'espacio' : want === '\n' ? 'Enter' : `«${want}»`}`);
        } else if (next.pos > s.pos && (ch === ' ' || ch === '\n') && next.pos < ex.text.length) {
          setSay(ex.text.slice(next.pos).split(/[ \n]/)[0]);
        }
        return next;
      });
      setNow(performance.now());
    },
    [ex.text, locked, onSolved],
  );

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.metaKey || (e.ctrlKey && !e.altKey)) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      press('\n');
      return;
    }
    // Las teclas muertas (la tilde) esperan a la letra: el navegador entrega "á" en la siguiente.
    if ([...e.key].length === 1) {
      e.preventDefault();
      press(e.key);
    }
  };

  // Teclados virtuales que no informan la tecla en keydown: se lee lo que escribieron.
  const onInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const text = el.value;
    el.value = '';
    for (const ch of text) press(ch);
  };

  const stats = typingStats(state, now);
  const minAcc = ex.minAccuracy ?? DEFAULT_MIN_ACCURACY;
  const chars = [...ex.text];
  const next = state.pos < chars.length ? chars[state.pos] : undefined;
  const finished = state.finishedAt !== null;

  return (
    <div className={`typing ${focused ? 'is-focused' : ''} ${locked ? 'is-locked' : ''}`}>
      <div className="typing-stats" aria-live="off">
        <span className={stats.wpm >= ex.targetWpm ? 'ok' : ''}><strong>{Math.round(stats.wpm)}</strong> <abbr title="palabras por minuto">PPM</abbr></span>
        <span className={stats.accuracy >= minAcc ? 'ok' : 'low'}><strong>{fmtPct(stats.accuracy)}</strong> precisión</span>
        <span><strong>{state.errors}</strong> {state.errors === 1 ? 'error' : 'errores'}</span>
        <span className="muted">Meta: {ex.targetWpm} <abbr title="palabras por minuto">PPM</abbr> y {fmtPct(minAcc)} de precisión</span>
      </div>
      <div className="typing-text">
        <textarea
          ref={inputRef}
          className="typing-input"
          aria-label="Escribe el texto"
          aria-describedby={finished ? textId : `${textId} ${hintId}`}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onKeyDown={onKeyDown}
          onInput={onInput}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          disabled={locked}
        />
        <TypingText text={ex.text} pos={state.pos} lastError={state.lastError} />
        {!focused && !locked && <span className="typing-hint">Toca o haz clic aquí para escribir</span>}
      </div>
      <p id={textId} className="sr-only">Texto a escribir: {ex.text}</p>
      <p className="sr-only" role="status" aria-live="polite">{say}</p>
      <div className="typing-progress" aria-hidden>
        <span style={{ transform: `scaleX(${state.pos / chars.length})` }} />
      </div>
      {/* Al terminar, el teclado deja de decir qué tecla sigue y muestra cómo le fue a cada una en este texto. */}
      {finished ? (
        <KeyHeatmap heat={keyHeatmap({ ...state.keys, ...state.spaces })} consistency={typingConsistency(state.intervals)} />
      ) : (
        <Keyboard next={next} hintId={hintId} weak={weak} />
      )}
      {/* La distribución, junto al teclado que cambia: al elegir, el foco vuelve al texto, para seguir escribiendo. */}
      {!locked && !finished && (
        <div className="kb-layout">
          <KeyboardLayoutPicker className="kb-layout-pick" onChosen={() => inputRef.current?.focus({ preventScroll: true })} />
        </div>
      )}
      <p className="typing-coarse-note">
        En el teléfono, el teclado dibujado se oculta mientras escribes, para dejar espacio al tuyo, y vuelve al terminar con
        tu resultado. La mecanografía se aprende mejor con un teclado físico.
      </p>
    </div>
  );
}

/**
 * El texto a tipear, un tramo por carácter. Va aparte y memorizado porque el reloj de las PPM vuelve a dibujar el
 * ejercicio cuatro veces por segundo: así esos ticks solo tocan los números, no los cientos de tramos del texto
 * (ni el teclado, que también está memorizado).
 */
const TypingText = memo(function TypingText({ text, pos, lastError }: { text: string; pos: number; lastError: boolean }) {
  return (
    <>
      {[...text].map((ch, i) => {
        const cls = i < pos ? 'done' : i === pos ? (lastError ? 'cur err' : 'cur') : 'todo';
        if (ch === '\n') {
          return (
            <span key={i}>
              <span className={`tc ${cls} nl`}>↵</span>
              <br />
            </span>
          );
        }
        return (
          <span key={i} className={`tc ${cls} ${ch === ' ' ? 'sp' : ''}`}>
            {ch}
          </span>
        );
      })}
    </>
  );
});
