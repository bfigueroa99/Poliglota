// La carrera contra el fantasma: escribir un texto corto mientras el fantasma avanza por el mismo texto. La primera
// vez, el fantasma es un rival a ritmo fijo; después, tu mejor carrera en ese texto, tecla por tecla. El reloj y el
// fantasma largan con la primera tecla; una tecla equivocada no avanza, como en la mecanografía de la app.

import { Fragment, memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { heatSummary, keyHeatmap, typingConsistency, typingStats } from '../../core/typing';
import { Stars } from '../../ui/common';
import { Keyboard, KeyHeatmap } from '../../ui/Keyboard';
import { Vista3D } from '../mundo3d/Vista3D';
import type { PuzzleProps } from '../types';
import { escenaCarrera } from './escena3d';
import type { GhostPuzzle } from './puzzles';
import {
  ANNOUNCE_EVERY_MS,
  fmtPct,
  fmtSeconds,
  ghostFinishMs,
  ghostPos,
  ghostWpm,
  leader,
  leadOf,
  leadText,
  MIN_ACCURACY_3,
  outcomeDetail,
  outcomeTitle,
  raceElapsed,
  raceKey,
  raceOutcome,
  starsWhy,
  startRace,
  type Ghost,
  type RaceOutcome,
  type RaceState,
} from './race';
import { loadGhost, saveGhostIfBetter } from './storage';
import './fantasma.css';

/** Cada cuánto se mueve el fantasma en pantalla mientras se corre, en ms. */
const TICK_MS = 50;

/** El fantasma de la próxima carrera: la mejor guardada en este texto o, si no hay, el rival fijo. */
function nextGhost(puzzle: GhostPuzzle): Ghost {
  const times = loadGhost(puzzle.id, puzzle.text.length);
  return times ? { kind: 'record', times } : { kind: 'rival', wpm: puzzle.rivalWpm };
}

const keyName = (ch: string | undefined) => (ch === ' ' ? 'espacio' : ch === '\n' ? 'Enter' : `«${ch}»`);

/** Un puzzle de otro texto empieza de cero: la carrera y el fantasma. */
export function GhostRace(props: PuzzleProps<GhostPuzzle>) {
  return <Race key={props.puzzle.id} {...props} />;
}

interface End {
  outcome: RaceOutcome;
  /** Si esta carrera quedó guardada como el nuevo fantasma. */
  saved: boolean;
  /** Si fue contra el rival fijo: no había una carrera guardada que mejorar. */
  first: boolean;
  /** El fantasma de la revancha. */
  next: Ghost;
}

function Race({ puzzle, onSolved }: PuzzleProps<GhostPuzzle>) {
  const { text } = puzzle;
  const length = text.length;
  const [ghost, setGhost] = useState<Ghost>(() => nextGhost(puzzle));
  const [race, setRace] = useState<RaceState>(startRace);
  // Lo último de la carrera, para las teclas y el reloj: cada tecla parte de la anterior aunque React no haya
  // vuelto a dibujar todavía.
  const raceRef = useRef(race);
  const [now, setNow] = useState(() => performance.now());
  const [end, setEnd] = useState<End | null>(null);
  const [say, setSay] = useState('');
  const [focused, setFocused] = useState(false);
  // Cuántas carreras van: en la vista 3D, la revancha empieza su propia pista.
  const [vuelta, setVuelta] = useState(0);
  const announcedAt = useRef(0);
  const ghostArrived = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const textId = useId();
  const hintId = useId();
  const resultId = useId();

  const started = race.typing.startedAt !== null;
  const finished = race.typing.finishedAt !== null;
  const elapsed = raceElapsed(race, now);
  const gPos = ghostPos(ghost, length, elapsed);
  const lead = leadOf(race.typing.pos, gPos);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  // El reloj corre solo durante la carrera: mueve al fantasma y, cada tanto, cuenta la ventaja a un lector de
  // pantalla (en cada tecla sería ruido). También avisa una vez si el fantasma llega primero.
  useEffect(() => {
    if (!started || finished) return;
    const id = window.setInterval(() => {
      const t = performance.now();
      setNow(t);
      const r = raceRef.current;
      const ms = raceElapsed(r, t);
      if (ms === null || r.typing.finishedAt !== null) return;
      const g = ghostPos(ghost, length, ms);
      if (g >= length && !ghostArrived.current) {
        ghostArrived.current = true;
        announcedAt.current = ms;
        setSay('El fantasma llegó a la meta. Termina igual: todavía hay estrellas.');
      } else if (ms - announcedAt.current >= ANNOUNCE_EVERY_MS) {
        announcedAt.current = ms;
        setSay(leadText(leadOf(r.typing.pos, g)));
      }
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [started, finished, ghost, length]);

  // Las etiquetas de los cursores salen hacia la derecha del carácter; al final de un renglón se correrían fuera
  // del recuadro, así que se empujan hacia adentro lo que sobre.
  useLayoutEffect(() => {
    const box = trackRef.current;
    const rect = box?.getBoundingClientRect();
    // Sin diseño (jsdom, o todavía sin dibujar) no hay nada que medir.
    if (!box || !rect || rect.width === 0) return;
    const right = rect.right - 8;
    for (const tag of box.querySelectorAll<HTMLElement>('.fg-tag')) {
      const left = (tag.parentElement ?? tag).getBoundingClientRect().left;
      const over = left + tag.offsetWidth - right;
      tag.style.setProperty('--fg-shift', over > 0 ? `${-Math.ceil(over)}px` : '0px');
    }
  }, [race.typing.pos, gPos]);

  function finish(r: RaceState) {
    const outcome = raceOutcome(r.typing, ghostFinishMs(ghost, length));
    const saved = saveGhostIfBetter(puzzle.id, r.times);
    setEnd({ outcome, saved, first: ghost.kind === 'rival', next: nextGhost(puzzle) });
    setSay(
      `${outcomeTitle(outcome)} ${Math.round(outcome.wpm)} PPM y ${fmtPct(outcome.accuracy)} de precisión: ${outcome.stars} de 3 estrellas. ${heatSummary(r.typing)}`,
    );
    // Cada carrera terminada avisa, también las revanchas: una revancha que sube las estrellas tiene que contar. La
    // sección se queda con lo mejor (core/game.ts, applyPuzzle). `press` no deja pasar teclas después de la meta, así
    // que una misma carrera avisa una sola vez.
    onSolved({ stars: outcome.stars, detail: outcomeDetail(outcome) });
  }

  function press(ch: string) {
    const prev = raceRef.current;
    if (prev.typing.finishedAt !== null) return;
    const t = performance.now();
    const next = raceKey(prev, text, ch, t);
    if (next === prev) return;
    raceRef.current = next;
    setRace(next);
    setNow(t);
    if (next.typing.finishedAt !== null) finish(next);
    else if (next.typing.errors > prev.typing.errors) setSay(`Error: la tecla es ${keyName(text[next.typing.pos])}`);
  }

  function rematch() {
    const fresh = startRace();
    raceRef.current = fresh;
    setRace(fresh);
    setGhost(nextGhost(puzzle));
    setVuelta((v) => v + 1);
    setEnd(null);
    setSay('');
    setNow(performance.now());
    announcedAt.current = 0;
    ghostArrived.current = false;
    inputRef.current?.focus({ preventScroll: true });
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.metaKey || (e.ctrlKey && !e.altKey)) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      press('\n');
      return;
    }
    // Las teclas muertas (la tilde) esperan a la letra: el navegador entrega «á» en la siguiente.
    if ([...e.key].length === 1) {
      e.preventDefault();
      press(e.key);
    }
  };

  // Teclados virtuales que no informan la tecla en keydown: se lee lo que escribieron.
  const onInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const typed = el.value;
    el.value = '';
    for (const ch of typed) press(ch);
  };

  const { typing } = race;
  const { wpm, accuracy } = typingStats(typing, now);
  // La pista en 3D cambia solo cuando alguien avanza: los ticks del reloj no la vuelven a armar.
  const escena = useMemo(
    () => escenaCarrera({ text, pos: typing.pos, ghostAt: gPos, lastError: typing.lastError, errors: typing.errors, vuelta }),
    [text, typing.pos, gPos, typing.lastError, typing.errors, vuelta],
  );

  return (
    <div className={`fg ${focused ? 'is-focused' : ''}`}>
      <p className="fg-rival">
        <span aria-hidden="true">👻</span>{' '}
        {ghost.kind === 'rival' ? (
          <>Primera carrera: el fantasma corre a <strong>{ghost.wpm} PPM</strong>.</>
        ) : (
          <>
            El fantasma es tu mejor carrera: <strong>{Math.round(ghostWpm(ghost, length))} PPM</strong>, {fmtSeconds(ghostFinishMs(ghost, length))}.
          </>
        )}
      </p>

      <div className="fg-stats">
        <span><strong>{fmtSeconds(elapsed ?? 0)}</strong></span>
        <span><strong>{Math.round(wpm)}</strong> <abbr title="palabras por minuto">PPM</abbr></span>
        <span className={accuracy >= MIN_ACCURACY_3 ? 'ok' : 'low'}><strong>{fmtPct(accuracy)}</strong> precisión</span>
      </div>

      <Vista3D
        escena={escena}
        className="fg-mundo"
        plano={
          <div className="fg-lanes" aria-hidden="true">
            <Lane who="you" name="Tú" value={typing.pos / length} />
            <Lane who="ghost" name="Fantasma" value={gPos / length} />
          </div>
        }
      />

      <p className={`fg-lead is-${started ? leader(lead) : 'waiting'}`}>
        {!started
          ? 'El fantasma larga con tu primera tecla.'
          : finished
            ? '¡Meta!'
            : gPos >= length
              ? 'El fantasma ya llegó: termina igual, todavía hay estrellas.'
              : leadText(lead)}
      </p>

      <div className="fg-track" ref={trackRef}>
        <textarea
          ref={inputRef}
          className="fg-input"
          aria-label="Escribe el texto"
          aria-describedby={end ? textId : `${textId} ${hintId}`}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onKeyDown={onKeyDown}
          onInput={onInput}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
        <RaceText text={text} pos={typing.pos} ghostAt={gPos} lastError={typing.lastError} />
        {!focused && !finished && <span className="fg-hint">Toca o haz clic aquí para escribir</span>}
      </div>
      <p id={textId} className="sr-only">Texto a escribir: {text}</p>
      <p className="sr-only" role="status" aria-live="polite">{say}</p>

      {end && (
        <section className="fg-result" aria-labelledby={resultId}>
          <h2 id={resultId} className={end.outcome.won ? 'won' : undefined}>{outcomeTitle(end.outcome)}</h2>
          <Stars count={end.outcome.stars} size="lg" />
          <p className="fg-result-numbers">
            {Math.round(end.outcome.wpm)} PPM · {fmtPct(end.outcome.accuracy)} de precisión · {fmtSeconds(end.outcome.elapsedMs)}
          </p>
          <p>{starsWhy(end.outcome)}</p>
          <p className="fg-result-next">{nextLine(end)}</p>
          <button type="button" className="btn primary" onClick={rematch}>
            Revancha
          </button>
        </section>
      )}
      {/* Al terminar, el teclado deja de marcar la tecla que sigue y muestra cómo le fue a cada una en esta carrera,
          como en la mecanografía de la app (issue #177). Va después del resultado: la revancha queda a mano. */}
      {end ? (
        <KeyHeatmap heat={keyHeatmap({ ...typing.keys, ...typing.spaces })} consistency={typingConsistency(typing.intervals)} />
      ) : (
        <Keyboard next={typing.pos < length ? text[typing.pos] : undefined} hintId={hintId} />
      )}
    </div>
  );
}

/** Contra qué es la revancha, con palabras. */
function nextLine({ saved, first, next }: End): string {
  if (saved && first) return 'Tu primera marca en este texto: desde ahora, el fantasma es esta carrera.';
  if (saved) return 'Mejoraste tu tiempo: esta carrera es el nuevo fantasma.';
  if (next.kind === 'record') return `Tu récord sigue en ${fmtSeconds(next.times[next.times.length - 1])}: la revancha es contra él.`;
  // Sin almacenamiento (modo privado, vista previa) no queda nada guardado.
  return 'Esta carrera no quedó guardada en el navegador: la revancha es contra el mismo rival.';
}

function Lane({ who, name, value }: { who: 'you' | 'ghost'; name: string; value: number }) {
  return (
    <div className={`fg-lane fg-lane-${who}`}>
      <span className="fg-lane-name">{name}</span>
      <span className="fg-lane-bar">
        {/* Recortada, no escalada: escalar también aplastaría las rayas del carril del fantasma. */}
        <span style={{ clipPath: `inset(0 ${(100 - Math.min(1, value) * 100).toFixed(2)}% 0 0 round 999px)` }} />
      </span>
    </div>
  );
}

/**
 * El texto con los dos cursores: el tuyo subraya el carácter que sigue y lleva la etiqueta «Tú» abajo; el del
 * fantasma lo enmarca con una línea punteada y lleva «Fantasma» arriba. Al final va la meta, donde espera el que
 * llega primero. Memorizado: el reloj vuelve a dibujar la carrera veinte veces por segundo, y así esos ticks solo
 * tocan el texto cuando alguien avanza. Para un lector de pantalla está oculto: tiene el texto en la descripción del
 * campo y la ventaja en los anuncios.
 */
const RaceText = memo(function RaceText({ text, pos, ghostAt, lastError }: { text: string; pos: number; ghostAt: number; lastError: boolean }) {
  const cell = (i: number, glyph: string, extra = '') => {
    const you = i === pos;
    const ghost = i === ghostAt;
    const cls = [
      'fg-ch',
      extra,
      i < pos ? 'done' : 'todo',
      i >= pos && i < ghostAt ? 'trail' : '',
      you ? (lastError ? 'you err' : 'you') : '',
      ghost ? 'ghost' : '',
    ]
      .filter(Boolean)
      .join(' ');
    return (
      <span key={i} className={cls}>
        {glyph}
        {ghost && <span className="fg-tag fg-tag-ghost">Fantasma</span>}
        {you && <span className="fg-tag fg-tag-you">Tú</span>}
      </span>
    );
  };
  return (
    <div className="fg-text" aria-hidden="true">
      {text.split('').map((ch, i) =>
        ch === '\n' ? (
          <Fragment key={i}>
            {cell(i, '↵', 'nl')}
            <br />
          </Fragment>
        ) : (
          cell(i, ch, ch === ' ' ? 'sp' : '')
        ),
      )}
      {cell(text.length, '🏁', 'finish')}
    </div>
  );
});
