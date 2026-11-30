// Un reto de Vim: el editor, la meta y el contador de teclas. Se resuelve solo, en cuanto el buffer llega a
// la meta: no hace falta "Comprobar".

import { useCallback, useMemo, useRef, useState } from 'react';
import type { VimExercise } from '../core/types';
import { KeySequence } from '../ui/common';
import { plural } from '../ui/plural';
import type { Vim } from '../vim/engine';
import { keyAllowed, vimGoalReached } from '../vim/goal';
import { parseKeys } from '../vim/keys';
import { VimEditor } from '../vim/VimEditor';

export interface VimSolved {
  keys: number;
}

interface Props {
  ex: VimExercise;
  locked: boolean;
  onSolved: (r: VimSolved) => void;
  /** Rendirse: muestra la solución. El reproductor decide cuánto cuesta. */
  onGiveUp?: () => void;
  /** Lo que cuesta ver la solución, para decirlo en el botón (sin vidas, no cuesta nada). */
  giveUpCost?: string;
  showSolution: boolean;
}

/** El veredicto de un reto resuelto, contra su par: lo dicen el nivel y la práctica libre con las mismas palabras. */
export function vimVerdict(keys: number, ex: VimExercise, gaveUp: boolean): string {
  if (gaveUp) return `Resuelto tras ver la solución (${plural(keys, 'tecla')})`;
  if (keys < ex.par) return `¡Bajo par! ${plural(keys, 'tecla')} (par ${ex.par}) ⛳`;
  if (keys === ex.par) return `¡En el par! ${plural(keys, 'tecla')}`;
  return `Resuelto en ${plural(keys, 'tecla')}; el par es ${ex.par}: ¿ves un camino más corto?`;
}

export function VimChallenge({ ex, locked, onSolved, onGiveUp, giveUpCost, showSolution }: Props) {
  const [reset, setReset] = useState(0);
  const [flash, setFlash] = useState(0);
  const [current, setCurrent] = useState(ex.start);
  const solvedRef = useRef(false);

  const accept = useCallback((v: Vim, key: string) => keyAllowed(v, ex, key), [ex]);
  const onKey = useCallback(
    (v: Vim) => {
      setCurrent(v.text);
      if (!solvedRef.current && vimGoalReached(v, ex)) {
        solvedRef.current = true;
        onSolved({ keys: v.keyCount });
      }
    },
    [ex, onSolved],
  );

  const targetLines = ex.target?.split('\n');
  const startLines = ex.start.split('\n');
  const goalCell = ex.targetCursor
    ? `línea ${ex.targetCursor[0] + 1}, columna ${ex.targetCursor[1] + 1}, sobre ${(() => {
        const ch = startLines[ex.targetCursor[0]]?.[ex.targetCursor[1]];
        return ch === undefined ? 'el final' : ch === ' ' ? 'un espacio' : `«${ch}»`;
      })()}`
    : '';
  const description = [
    ex.target !== undefined ? `Meta: que el texto quede así: ${ex.target.split('\n').map((l, i) => `línea ${i + 1}: ${l || 'vacía'}`).join('; ')}` : '',
    goalCell ? `Meta: el cursor en ${goalCell}` : '',
  ]
    .filter(Boolean)
    .join('. ');
  const currentLines = current.split('\n');
  const allowedText = ex.allowed ? `En este reto solo valen: ${ex.allowed.join(' ')}` : undefined;
  const solutionKeys = useMemo(() => parseKeys(ex.solution), [ex.solution]);

  return (
    <div className="vim-challenge">
      <div className={`vim-panes ${targetLines ? 'two' : ''}`}>
        <div className="pane">
          <div className="pane-title">Tu texto</div>
          <VimEditor
            start={ex.start}
            cursor={ex.cursor}
            targetCursor={ex.targetCursor}
            accept={accept}
            blockedMessage={allowedText}
            locked={locked}
            resetToken={reset}
            onKey={onKey}
            autoFocus
            par={ex.par}
            description={description}
            onReject={() => setFlash((n) => n + 1)}
            touchKeys={ex.allowed ? [...ex.allowed, 'Esc'] : undefined}
          />
        </div>
        {targetLines && (
          <div className="pane">
            <div className="pane-title">Meta</div>
            <pre className="vim-target" aria-label="Texto al que tienes que llegar">
              {targetLines.map((line, i) => (
                <div key={i} className={currentLines[i] === line && currentLines.length === targetLines.length ? 'ok' : 'diff'}>
                  <span className="vim-num">{i + 1}</span>
                  <span>{line || ' '}</span>
                </div>
              ))}
            </pre>
          </div>
        )}
      </div>
      {ex.targetCursor && !targetLines && (
        <p className="goal-note"><span className="goal-swatch" aria-hidden="true" /> Lleva el cursor a la casilla marcada ({goalCell}).</p>
      )}
      {allowedText && (
        <p className={`allowed-note ${flash ? 'flash' : ''}`} key={flash}>
          {allowedText}
        </p>
      )}
      {!locked && (
        <div className="vim-actions">
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              setReset((r) => r + 1);
              setCurrent(ex.start);
            }}
          >
            Reiniciar
          </button>
          {onGiveUp && !showSolution && (
            <button type="button" className="btn ghost" onClick={onGiveUp}>
              {giveUpCost ? `Ver solución (${giveUpCost})` : 'Ver solución'}
            </button>
          )}
        </div>
      )}
      {showSolution && (
        <div className="solution-box">
          <span>Una solución:</span> <KeySequence keys={solutionKeys} />
        </div>
      )}
    </div>
  );
}
