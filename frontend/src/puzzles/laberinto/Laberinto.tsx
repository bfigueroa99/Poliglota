// El Laberinto Vim en pantalla: el editor de la app hace de tablero. Las reglas están en `logic.ts`; aquí se le
// pasan al editor (cada tecla se prueba antes en una copia del motor, con `press`) y se muestra cómo va la partida.
// El «Cómo se juega» (HOW_TO, en data.ts) no va aquí: la sección Puzzles lo muestra para todos los tipos por igual.
// Con WebGPU, arriba del editor va el mismo laberinto en 3D (escena3d.ts): se juega igual, con las teclas en el editor.

import { Fragment, useCallback, useMemo, useRef, useState } from 'react';
import { Keycap, Stars } from '../../ui/common';
import { Inline } from '../../ui/Markdown';
import { plural } from '../../ui/plural';
import type { Vim } from '../../vim/engine';
import { VimEditor, type CellMark } from '../../vim/VimEditor';
import { Vista3D } from '../mundo3d/Vista3D';
import type { PuzzleProps, PuzzleResult } from '../types';
import { escenaLaberinto } from './escena3d';
import {
  allCoins,
  coinsLeft,
  parseMaze,
  press,
  resultFor,
  samePos,
  startRun,
  WALL,
  type LaberintoDef,
  type Outcome,
  type Run,
} from './logic';
import './laberinto.css';

/** Lo último que pasó, para la línea de aviso bajo el tablero. */
type Note = { kind: 'idle' | 'move' | 'stay' | 'coin' | 'wall' | 'key' | 'closed' | 'done'; text: string };

// Al empezar no hay aviso: la barra del editor ya dice cómo entrar y salir del tablero.
const IDLE: Note = { kind: 'idle', text: '' };

/** «fila 3, columna 5», contadas desde 1, como los números de línea del editor. */
const cell = ([r, c]: [number, number]) => `fila ${r + 1}, columna ${c + 1}`;

/** Las teclas que valen, para mostrarlas: `g` se lee `gg` y los dígitos se juntan en «conteos». */
function allowedLabels(allowed: string[]): { keys: string[]; counts: boolean } {
  const counts = allowed.includes('1');
  const keys = allowed.filter((k) => !/^[1-9]$/.test(k)).map((k) => (k === 'g' ? 'gg' : k));
  return { keys, counts };
}

export function Laberinto(props: PuzzleProps<LaberintoDef>) {
  // Otro laberinto empieza de cero: el tablero se rearma entero.
  return <Board key={props.puzzle.id} {...props} />;
}

function Board({ puzzle, onSolved }: PuzzleProps<LaberintoDef>) {
  const maze = useMemo(() => parseMaze(puzzle), [puzzle]);
  const total = maze.coins.length;
  // La partida vive en una ref porque el editor pregunta por cada tecla (`accept`) antes de aplicarla; el estado
  // de React es la copia que se dibuja.
  const runRef = useRef<Run | null>(null);
  runRef.current ??= startRun(maze);
  const outcomeRef = useRef<Outcome | null>(null);
  const solvedRef = useRef(false);
  const [run, setRun] = useState<Run>(runRef.current);
  const [reset, setReset] = useState(0);
  const [note, setNote] = useState<Note>(IDLE);
  const [announce, setAnnounce] = useState('');
  const [result, setResult] = useState<PuzzleResult | null>(null);
  // El último choque contra una pared, para que la vista 3D lo muestre una vez.
  const [choque, setChoque] = useState<{ pos: [number, number]; n: number } | null>(null);

  const { keys: allowedKeys, counts } = allowedLabels(puzzle.allowed);
  const allowedText = `${allowedKeys.join(' ')}${counts ? ' y conteos' : ''}`;

  const accept = useCallback(
    (_vim: Vim, key: string) => {
      const { run: next, outcome } = press(maze, puzzle.allowed, runRef.current!, key);
      runRef.current = next;
      outcomeRef.current = outcome;
      return outcome.kind === 'move';
    },
    [maze, puzzle.allowed],
  );

  const onReject = useCallback(() => {
    const r = runRef.current!;
    const o = outcomeRef.current;
    setRun(r);
    if (o?.kind === 'wall') {
      setChoque({ pos: o.pos, n: r.bumps });
      setNote({ kind: 'wall', text: '¡Pared! No te mueves y esa tecla no cuenta.' });
      setAnnounce(`Pared en la ${cell(o.pos)}: no te mueves. ${plural(r.bumps, 'choque')}.`);
    } else {
      const text = `Esa tecla no vale en este laberinto. Valen: ${allowedText}.`;
      setNote({ kind: 'key', text });
      setAnnounce(text);
    }
  }, [allowedText]);

  const onKey = useCallback(
    (vim: Vim) => {
      const r = runRef.current!;
      const o = outcomeRef.current;
      setRun(r);
      if (o?.kind !== 'move') return;
      if (!o.moved && !r.solved) {
        // A medias (`5`, `f`, `g`): falta el resto del comando y todavía no pasa nada.
        if (vim.pendingKeys.length > 0) return;
        const text =
          r.keys[r.keys.length - 1] === 'Esc'
            ? 'Comando cancelado.'
            : 'No te moviste: ese movimiento no tenía adónde ir (la tecla cuenta igual).';
        setNote({ kind: 'stay', text });
        setAnnounce(text);
        return;
      }
      const left = coinsLeft(maze, r.got);
      const coins = left === 0 ? 'Tienes todas las monedas' : `Quedan ${plural(left, 'moneda')}`;
      if (r.solved) {
        const res = resultFor(r.keys.length, puzzle.par, r.bumps);
        setResult(res);
        // El resultado se ve abajo, con sus estrellas: el aviso queda vacío para no repetirlo.
        setNote({ kind: 'done', text: '' });
        setAnnounce(`¡Saliste del laberinto! ${res.detail}: ${plural(res.stars, 'estrella')}.`);
        if (!solvedRef.current) {
          solvedRef.current = true;
          onSolved(res);
        }
        return;
      }
      let next: Note;
      if (o.coin)
        next = {
          kind: 'coin',
          text: left === 0 ? '¡Todas las monedas! La salida está abierta.' : `¡Moneda! Quedan ${left}.`,
        };
      else if (samePos(r.cursor, maze.exit))
        next = { kind: 'closed', text: `La salida sigue cerrada: faltan ${plural(left, 'moneda')}.` };
      else next = { kind: 'move', text: '' };
      setNote(next);
      setAnnounce(`Estás en la ${cell(r.cursor)}. ${next.text || `${coins}.`}`);
    },
    [maze, puzzle.par, onSolved],
  );

  const restart = () => {
    runRef.current = startRun(maze);
    outcomeRef.current = null;
    // Una vuelta nueva: si se vuelve a salir, se avisa otra vez (ver `onSolved` en ../types.ts). La sección se queda
    // con las mejores estrellas.
    solvedRef.current = false;
    setRun(runRef.current);
    setReset((n) => n + 1);
    setChoque(null);
    setResult(null);
    setNote(IDLE);
    setAnnounce(`Laberinto reiniciado. Quedan ${plural(total, 'moneda')}.`);
  };

  // Las paredes no cambian; las monedas y la salida, sí (se apagan y se abre).
  const walls = useMemo(() => {
    const out: CellMark[] = [];
    maze.lines.forEach((line, r) =>
      [...line].forEach((ch, c) => ch === WALL && out.push({ pos: [r, c], className: 'lab-wall' })),
    );
    return out;
  }, [maze]);
  const open = run.got === allCoins(maze);
  const marks = useMemo<CellMark[]>(
    () => [
      ...walls,
      ...maze.coins.map(
        (pos, i): CellMark => ({ pos, className: run.got & (1 << i) ? 'lab-coin lab-coin-got' : 'lab-coin' }),
      ),
      { pos: maze.exit, className: open ? 'lab-exit lab-exit-open' : 'lab-exit' },
    ],
    [walls, maze, run.got, open],
  );

  // En el celular, la fila táctil trae las teclas que valen (y los caracteres que buscan `f` y `t`): así no hace
  // falta abrir el teclado.
  const touchKeys = useMemo(() => {
    const zero = puzzle.allowed.includes('1') ? ['0'] : [];
    const finds = puzzle.allowed.some((k) => 'fFtT'.includes(k));
    const targets = finds ? [...maze.text.replace(/\s/g, '')] : [];
    return [...new Set([...puzzle.allowed, ...zero, ...targets, 'Esc'])];
  }, [puzzle.allowed, maze.text]);

  const left = coinsLeft(maze, run.got);
  const description =
    `Laberinto: recoge ${plural(total, 'moneda')} (asteriscos) y termina en la salida, la S de la ${cell(maze.exit)}. ` +
    `Las paredes son almohadillas. Valen: ${allowedText}`;
  const escena = useMemo(() => escenaLaberinto({ maze, run, choque, vuelta: reset }), [maze, run, choque, reset]);
  // La paridad de los choques alterna la animación: así un choque seguido de otro la vuelve a empezar.
  const bumpClass = run.bumps === 0 ? '' : run.bumps % 2 ? 'bump-a' : 'bump-b';

  return (
    <div className="laberinto">
      <p className="lab-tip">
        <Inline text={puzzle.tip} />
      </p>
      <div className="lab-hud">
        <span className={`lab-stat lab-coins ${left === 0 ? 'is-done' : ''}`}>
          <span className="lab-coin-icon" aria-hidden="true">
            *
          </span>
          {left === 0 ? 'Todas las monedas' : `Quedan ${left} de ${plural(total, 'moneda')}`}
        </span>
        <span className="lab-stat">{`Teclas: ${run.keys.length} / par ${puzzle.par}`}</span>
        <span className={`lab-stat ${run.bumps ? 'has-bumps' : ''}`}>{`Choques: ${run.bumps}`}</span>
      </div>
      {/* Decorativa para un lector de pantalla: el editor de abajo es el tablero y tiene la descripción. */}
      <Vista3D escena={escena} plano={null} />
      <div className={`lab-board ${bumpClass}`}>
        <VimEditor
          start={maze.text}
          cursor={maze.cursor}
          accept={accept}
          blockedMessage=""
          onReject={onReject}
          onKey={onKey}
          locked={result !== null}
          resetToken={reset}
          autoFocus
          label="Laberinto Vim: muévete con teclas de Vim"
          description={description}
          marks={marks}
          touchKeys={touchKeys}
        />
      </div>
      <p className={`lab-note is-${note.kind}`}>{note.text}</p>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announce}
      </div>
      {result && (
        <div className="lab-result">
          <Stars count={result.stars} size="sm" />
          <span>
            <strong>¡Saliste!</strong> {result.detail}
          </span>
        </div>
      )}
      <p className="lab-allowed">
        <span>Valen:</span>
        {allowedKeys.map((k) => (
          <Fragment key={k}>
            {k === 'gg' ? (
              <span className="key-seq">
                <Keycap k="g" />
                <Keycap k="g" />
              </span>
            ) : (
              <Keycap k={k} />
            )}
          </Fragment>
        ))}
        {counts && <span>y conteos (un número antes del movimiento)</span>}
      </p>
      <div className="vim-actions">
        <button type="button" className="btn ghost" onClick={restart}>
          Reiniciar
        </button>
      </div>
    </div>
  );
}
