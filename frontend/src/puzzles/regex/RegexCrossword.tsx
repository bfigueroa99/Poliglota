// El Crucigrama de regex en pantalla: la cuadrícula de casillas, las pistas con su estado en vivo, «Revelar una
// casilla» y, al resolverlo, qué pedía cada pista. Las reglas viven en logic.ts.
//
// La cuadrícula es una sola grilla de CSS con todo adentro: las pistas de las columnas, y cada fila con sus pistas y
// sus casillas, en el orden en que se leen. Con espacio, las pistas de las filas van a la izquierda y las de las
// columnas arriba; en un teléfono no caben, y la misma grilla las pasa a una lista debajo (regex.css). Así cada pista
// existe una sola vez en la página y cada casilla la nombra en su descripción.

import { Fragment, useEffect, useId, useRef, useState, type ChangeEvent, type CSSProperties, type KeyboardEvent } from 'react';
import { Stars } from '../../ui/common';
import { Inline } from '../../ui/Markdown';
import { plural } from '../../ui/plural';
import type { PuzzleProps, PuzzleResult } from '../types';
import {
  cellToReveal,
  clueStates,
  emptyGrid,
  isSolved,
  lineState,
  normalizeLetter,
  patternChunks,
  resultFor,
  size,
  starsFor,
  stateChanges,
  type ClueState,
  type Grid,
  type LineKind,
  type RegexClue,
  type RegexPuzzle,
} from './logic';
import './regex.css';

const STATE_TEXT: Record<ClueState, string> = { ok: 'cumple', bad: 'no cumple', incomplete: 'incompleta' };
const STATE_ICON: Record<ClueState, string> = { ok: '✓', bad: '✗', incomplete: '○' };

const ARROWS = new Map<string, [number, number]>([
  ['ArrowUp', [-1, 0]],
  ['ArrowDown', [1, 0]],
  ['ArrowLeft', [0, -1]],
  ['ArrowRight', [0, 1]],
]);

function lineName(kind: LineKind, index: number): string {
  return `${kind === 'row' ? 'Fila' : 'Columna'} ${index + 1}`;
}

/** Cada crucigrama empieza en limpio: otro `puzzle` monta otro tablero. */
export function RegexCrossword(props: PuzzleProps<RegexPuzzle>) {
  return <Board key={props.puzzle.id} {...props} />;
}

function Board({ puzzle, onSolved }: PuzzleProps<RegexPuzzle>) {
  const { rows: height, cols: width } = size(puzzle);
  const uid = useId();
  const [grid, setGrid] = useState<Grid>(() => emptyGrid(puzzle));
  const [revealed, setRevealed] = useState<boolean[][]>(() => emptyGrid(puzzle).map((row) => row.map(() => false)));
  const [result, setResult] = useState<PuzzleResult | null>(null);
  const [say, setSay] = useState('');
  const [current, setCurrent] = useState<[number, number] | null>(null);
  // Lo mismo que el estado, para los manejadores: dos teclas seguidas tienen que ver la letra de la anterior.
  const gridRef = useRef(grid);
  const revealedRef = useRef(revealed);
  const solvedRef = useRef(false);
  const lastCell = useRef<[number, number]>([0, 0]);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const resultHeading = useRef<HTMLHeadingElement>(null);

  // Al resolver, el foco pasa al resultado: lo que sigue es leer qué pedía cada pista.
  useEffect(() => {
    if (result) resultHeading.current?.focus();
  }, [result]);

  const states = clueStates(puzzle, grid);
  const reveals = revealed.flat().filter(Boolean).length;
  const solved = result !== null;
  const id = (part: string) => `${uid}-${part}`;

  function focusCell(r: number, c: number) {
    inputs.current[r * width + c]?.focus();
  }

  function commit(next: Grid, nextRevealed: boolean[][], lead: string[] = []) {
    const changes = stateChanges(puzzle, clueStates(puzzle, gridRef.current), clueStates(puzzle, next));
    gridRef.current = next;
    revealedRef.current = nextRevealed;
    setGrid(next);
    setRevealed(nextRevealed);
    const lines = [...lead, ...changes.map((ch) => `${lineName(ch.kind, ch.line)}: ${ch.clue.pattern} ${STATE_TEXT[ch.state]}.`)];
    if (!solvedRef.current && isSolved(puzzle, next)) {
      solvedRef.current = true;
      const res = resultFor(nextRevealed.flat().filter(Boolean).length);
      setResult(res);
      lines.push(`¡Resuelto! ${plural(res.stars, 'estrella')}, ${res.detail}.`);
      onSolved(res);
    }
    setSay(lines.join(' '));
  }

  function withCell(r: number, c: number, letter: string): Grid {
    const next = gridRef.current.map((row) => [...row]);
    next[r][c] = letter;
    return next;
  }

  /** La casilla siguiente en orden de lectura que se puede escribir, o null al final. */
  function nextOpen(r: number, c: number): [number, number] | null {
    for (let i = r * width + c + 1; i < height * width; i++) {
      const [nr, nc] = [Math.floor(i / width), i % width];
      if (!revealedRef.current[nr][nc]) return [nr, nc];
    }
    return null;
  }

  function write(r: number, c: number, letter: string) {
    if (solvedRef.current) return;
    if (!revealedRef.current[r][c]) commit(withCell(r, c, letter), revealedRef.current);
    if (solvedRef.current) return;
    const next = nextOpen(r, c);
    if (next) focusCell(...next);
  }

  function clear(r: number, c: number) {
    if (solvedRef.current || revealedRef.current[r][c] || gridRef.current[r][c] === '') return;
    commit(withCell(r, c, ''), revealedRef.current);
  }

  /** Retroceso: borra la letra de la casilla; si ya estaba vacía, vuelve a la anterior y borra esa. */
  function backspace(r: number, c: number) {
    if (solvedRef.current) return;
    if (gridRef.current[r][c] !== '' && !revealedRef.current[r][c]) {
      clear(r, c);
      return;
    }
    const i = r * width + c - 1;
    if (i < 0) return;
    const [pr, pc] = [Math.floor(i / width), i % width];
    focusCell(pr, pc);
    clear(pr, pc);
  }

  function move(r: number, c: number, dr: number, dc: number) {
    const nr = Math.min(height - 1, Math.max(0, r + dr));
    const nc = Math.min(width - 1, Math.max(0, c + dc));
    focusCell(nr, nc);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>, r: number, c: number) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const arrow = ARROWS.get(e.key);
    if (arrow) {
      e.preventDefault();
      move(r, c, ...arrow);
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      focusCell(r, e.key === 'Home' ? 0 : width - 1);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      backspace(r, c);
    } else if (e.key === 'Delete') {
      e.preventDefault();
      clear(r, c);
    } else if (e.key.length === 1) {
      // Una tecla que escribe: la letra entra aquí y no por `onChange`, así reemplaza a la que había.
      e.preventDefault();
      if (solvedRef.current) return;
      const letter = normalizeLetter(e.key);
      if (letter) write(r, c, letter);
      else setSay('Solo entran letras de la A a la Z.');
    }
  }

  /**
   * Lo que no llega como tecla: el teclado de un teléfono (que suele mandar «Unidentified») o una tilde compuesta.
   * El campo puede traer la letra vieja y la nueva juntas: se queda la nueva.
   */
  function onChange(e: ChangeEvent<HTMLInputElement>, r: number, c: number) {
    const old = gridRef.current[r][c];
    let value = e.target.value;
    if (value === '') {
      clear(r, c);
      return;
    }
    if (old && value.length > 1) {
      const at = value.toUpperCase().indexOf(old);
      if (at >= 0) value = value.slice(0, at) + value.slice(at + 1);
    }
    const letter = [...value].reverse().map(normalizeLetter).find((l) => l !== null);
    if (letter) write(r, c, letter);
    else setSay('Solo entran letras de la A a la Z.');
  }

  function reveal() {
    if (solvedRef.current) return;
    const target = cellToReveal(puzzle, gridRef.current, revealedRef.current, lastCell.current);
    if (!target) return;
    const [r, c] = target;
    const letter = puzzle.solution[r][c];
    const nextRevealed = revealedRef.current.map((row) => [...row]);
    nextRevealed[r][c] = true;
    commit(withCell(r, c, letter), nextRevealed, [`Fila ${r + 1}, columna ${c + 1}: ${letter}.`]);
  }

  const cellStyle = (r: number, c: number) => ({ '--r': r + 2, '--c': c + 3 }) as CSSProperties;

  return (
    <div className={solved ? 'rx is-solved' : 'rx'}>
      <p className="rx-focus">
        Practica: <Inline text={puzzle.focus} />
      </p>
      <div
        className="rx-board"
        role="group"
        aria-label={`Crucigrama de ${height} por ${width}`}
        style={{ '--cols': width } as CSSProperties}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setCurrent(null);
        }}
      >
        {puzzle.cols.map((clues, c) => (
          <ClueLine
            key={`col-${c}`}
            id={id(`col-${c}`)}
            kind="col"
            index={c}
            clues={clues}
            states={states.cols[c]}
            current={current?.[1] === c}
            style={{ '--wide-row': 1, '--wide-col': c + 3, '--list-row': 2 * height + 2 + c } as CSSProperties}
          />
        ))}
        {puzzle.cols.map((_, c) => (
          <LineMark key={`mark-col-${c}`} kind="col" index={c} state={lineState(states.cols[c])} style={{ '--r': 1, '--c': c + 3 } as CSSProperties} />
        ))}
        {puzzle.rows.map((clues, r) => (
          <Fragment key={`row-${r}`}>
            <ClueLine
              id={id(`row-${r}`)}
              kind="row"
              index={r}
              clues={clues}
              states={states.rows[r]}
              current={current?.[0] === r}
              style={{ '--wide-row': r + 2, '--wide-col': 2, '--list-row': height + 2 + r } as CSSProperties}
            />
            <LineMark kind="row" index={r} state={lineState(states.rows[r])} style={{ '--r': r + 2, '--c': 2 } as CSSProperties} />
            {grid[r].map((letter, c) => (
              <span key={c} className={revealed[r][c] ? 'rx-cell is-revealed' : 'rx-cell'} style={cellStyle(r, c)}>
                <input
                  ref={(el) => {
                    inputs.current[r * width + c] = el;
                  }}
                  type="text"
                  className="rx-input"
                  value={letter}
                  aria-label={`Fila ${r + 1}, columna ${c + 1}`}
                  aria-describedby={[id(`row-${r}`), id(`col-${c}`), revealed[r][c] ? id('revealed-note') : '']
                    .filter(Boolean)
                    .join(' ')}
                  readOnly={solved || revealed[r][c]}
                  inputMode="text"
                  autoCapitalize="characters"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  onFocus={(e) => {
                    lastCell.current = [r, c];
                    setCurrent([r, c]);
                    e.currentTarget.select();
                  }}
                  onKeyDown={(e) => onKeyDown(e, r, c)}
                  onChange={(e) => onChange(e, r, c)}
                />
              </span>
            ))}
          </Fragment>
        ))}
      </div>
      <span id={id('revealed-note')} hidden>
        Casilla revelada.
      </span>

      {!solved && (
        <div className="rx-actions">
          <button type="button" className="btn" onClick={reveal} aria-describedby={id('cost')}>
            Revelar una casilla
          </button>
          <p className="rx-stake small" id={id('cost')}>
            Cuesta una estrella. Si lo resuelves ahora: <Stars count={starsFor(reveals)} size="sm" />
          </p>
        </div>
      )}

      <p className="sr-only" role="status" aria-live="polite">
        {say}
      </p>

      {result && (
        <section className="rx-result" aria-labelledby={id('result')}>
          <h2 id={id('result')} className="rx-result-title" tabIndex={-1} ref={resultHeading}>
            ¡Resuelto!
          </h2>
          <p className="rx-result-stars">
            <Stars count={result.stars} /> <span>{result.detail[0].toUpperCase() + result.detail.slice(1)}.</span>
          </p>
          <h3 className="rx-explain-title">Qué pedía cada pista</h3>
          <ul className="rx-explain">
            {(['row', 'col'] as const).flatMap((kind) =>
              (kind === 'row' ? puzzle.rows : puzzle.cols).flatMap((clues, i) =>
                clues.map((clue, k) => (
                  <li key={`${kind}-${i}-${k}`}>
                    <span className="rx-explain-line">{lineName(kind, i)}</span>{' '}
                    <code className="rx-pattern">{clue.pattern}</code> = <Inline text={clue.explain} />
                  </li>
                )),
              ),
            )}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Las pistas de una fila o de una columna, cada una con su estado: ícono y texto, no solo color. */
function ClueLine({
  id,
  kind,
  index,
  clues,
  states,
  current,
  style,
}: {
  id: string;
  kind: LineKind;
  index: number;
  clues: RegexClue[];
  states: ClueState[];
  current: boolean;
  style: CSSProperties;
}) {
  return (
    <div id={id} className={`rx-line rx-line-${kind}${current ? ' is-current' : ''}`} data-line={`${kind}-${index}`} style={style}>
      <span className="rx-line-name">
        {lineName(kind, index)}
        <span className="sr-only">:</span>
        <span className="rx-arrow" aria-hidden="true">
          {kind === 'row' ? ' →' : ' ↓'}
        </span>
      </span>
      <ul className="rx-clues">
        {clues.map((clue, k) => (
          <li key={k} className={`rx-clue is-${states[k]}`}>
            <code className="rx-pattern">
              {patternChunks(clue.pattern).map((chunk, j) => (
                <Fragment key={j}>
                  {j > 0 && <wbr />}
                  {chunk}
                </Fragment>
              ))}
            </code>
            <span className="sr-only">,</span>{' '}
            <span className="rx-state">
              <span className="rx-icon" aria-hidden="true">
                {STATE_ICON[states[k]]}
              </span>{' '}
              {STATE_TEXT[states[k]]}
            </span>
            <span className="sr-only">.</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * El estado de una línea junto a la cuadrícula, para cuando sus pistas se van a la lista de abajo (en el teléfono).
 * Repite lo que la lista dice, así que los lectores de pantalla lo saltan.
 */
function LineMark({ kind, index, state, style }: { kind: LineKind; index: number; state: ClueState; style: CSSProperties }) {
  return (
    <span className={`rx-mark rx-mark-${kind} is-${state}`} style={style} aria-hidden="true">
      <span className="rx-mark-num">{index + 1}</span>
      <span className="rx-icon">{STATE_ICON[state]}</span>
    </span>
  );
}
