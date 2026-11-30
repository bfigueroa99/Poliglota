// Las reglas del Laberinto Vim, sin pantalla: qué tecla vale, qué es un choque, qué moneda se recoge, cuándo se
// termina y cuántas estrellas da. Todo pasa por el motor Vim de verdad.

import { describe, expect, it } from 'vitest';
import { parseKeys } from '../../vim/keys';
import {
  allCoins,
  coinsLeft,
  keyAllowed,
  parseMaze,
  press,
  resultFor,
  slack,
  starsFor,
  startRun,
  type Outcome,
  type Run,
} from './logic';

// Dos monedas a los lados de una pared, y la salida al final:
//   fila 0: « * #*S»
//   fila 1: «   #  »
const DEF = { rows: [' * #*S', '   #  '], cursor: [0, 0] as [number, number] };
const maze = parseMaze(DEF);
const COUNTS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
// `x`, `i` y `:` están en la lista a propósito: aun así no valen, porque editarían el texto.
const ALLOWED = ['h', 'j', 'k', 'l', 'f', 'x', 'i', ':', ...COUNTS];

/** Juega una secuencia y devuelve la partida y lo que pasó con cada tecla. */
function play(keys: string, allowed: string[] = ALLOWED, from: Run = startRun(maze)) {
  let run = from;
  const outcomes: Outcome['kind'][] = [];
  for (const key of parseKeys(keys)) {
    const step = press(maze, allowed, run, key);
    run = step.run;
    outcomes.push(step.outcome.kind);
  }
  return { run, outcomes };
}

describe('el laberinto leído', () => {
  it('encuentra las monedas en orden, la salida y el texto del editor', () => {
    expect(maze.coins).toEqual([
      [0, 1],
      [0, 4],
    ]);
    expect(maze.exit).toEqual([0, 5]);
    expect(maze.text).toBe(' * #*S\n   #  ');
    expect(allCoins(maze)).toBe(0b11);
    expect(coinsLeft(maze, 0b01)).toBe(1);
  });
});

describe('qué teclas valen', () => {
  it('las de la lista, Esc siempre y cualquier carácter después de f o t', () => {
    expect(keyAllowed(['h', 'l'], [], 'l')).toBe(true);
    expect(keyAllowed(['h', 'l'], [], 'w')).toBe(false);
    expect(keyAllowed(['h', 'l'], [], 'Esc')).toBe(true);
    expect(keyAllowed(['f'], ['f'], '*')).toBe(true);
    expect(keyAllowed(['t'], ['2', 't'], '#')).toBe(true);
    expect(keyAllowed(['f'], ['f'], 'Esc')).toBe(true);
  });

  it('el 0 después de un dígito es parte del conteo; suelto, es el movimiento y necesita estar en la lista', () => {
    expect(keyAllowed(['j', ...COUNTS], ['1'], '0')).toBe(true);
    expect(keyAllowed(['j', ...COUNTS], [], '0')).toBe(false);
    expect(keyAllowed(['j', '0'], [], '0')).toBe(true);
    expect(keyAllowed(['j', '0'], ['1'], '0')).toBe(false);
  });
});

describe('una tecla en el laberinto', () => {
  it('mueve el cursor y la cuenta', () => {
    const { run, outcomes } = play('jl');
    expect(outcomes).toEqual(['move', 'move']);
    expect(run.cursor).toEqual([1, 1]);
    expect(run.keys).toEqual(['j', 'l']);
  });

  it('una pared es un choque: no se mueve, no cuenta como tecla y se anota', () => {
    const { run, outcomes } = play('llll');
    expect(outcomes).toEqual(['move', 'move', 'wall', 'wall']);
    expect(run.cursor).toEqual([0, 2]);
    expect(run.keys).toEqual(['l', 'l']);
    expect(run.bumps).toBe(2);
  });

  it('un salto vuela por encima de la pared: solo importa dónde queda', () => {
    const { run, outcomes } = play('ll2l');
    expect(outcomes).toEqual(['move', 'move', 'move', 'move']);
    expect(run.cursor).toEqual([0, 4]);
  });

  it('si el salto termina en una pared, el conteo queda a medias y se puede completar con otra tecla', () => {
    const { run, outcomes } = play('3lj');
    expect(outcomes).toEqual(['move', 'wall', 'move']);
    // `3` quedó esperando; `j` lo completa: `3j` en un buffer de dos filas baja a la última.
    expect(run.keys).toEqual(['3', 'j']);
    expect(run.cursor).toEqual([1, 0]);
  });

  it('recoge la moneda donde queda, no las que sobrevuela', () => {
    expect(play('2l').run.got).toBe(0);
    const { run, outcomes } = play('l');
    expect(outcomes).toEqual(['move']);
    expect(run.got).toBe(0b01);
    expect(press(maze, ALLOWED, startRun(maze), 'l').outcome).toEqual({ kind: 'move', coin: true, moved: true });
    expect(press(maze, ALLOWED, run, 'l').outcome).toEqual({ kind: 'move', coin: false, moved: true });
  });

  it('`f` busca en la línea, también una moneda', () => {
    const { run } = play('f*');
    expect(run.cursor).toEqual([0, 1]);
    expect(run.got).toBe(0b01);
  });

  it('nunca edita: x, i y : no se aplican aunque estén en la lista, y las fuera de la lista tampoco', () => {
    const { run, outcomes } = play('xi:wdd');
    expect(outcomes).toEqual(['blocked', 'blocked', 'blocked', 'blocked', 'blocked', 'blocked']);
    expect(run).toEqual(startRun(maze));
  });

  it('la salida sin todas las monedas no termina; con todas, sí, y después ya no se aceptan teclas', () => {
    const early = play('4ll');
    expect(early.run.cursor).toEqual([0, 5]);
    expect(early.run.solved).toBe(false);

    const { run } = play('l3ll');
    expect(run.solved).toBe(true);
    expect(run.got).toBe(allCoins(maze));
    expect(press(maze, ALLOWED, run, 'h')).toEqual({ run, outcome: { kind: 'blocked' } });
  });
});

describe('estrellas', () => {
  it('tres dentro del par, dos hasta un cuarto más (al menos dos teclas), una si se termina', () => {
    expect(slack(4)).toBe(2);
    expect(slack(12)).toBe(3);
    expect(slack(13)).toBe(4);
    expect([starsFor(3, 4), starsFor(4, 4), starsFor(6, 4), starsFor(7, 4)]).toEqual([3, 3, 2, 1]);
    expect([starsFor(15, 12), starsFor(16, 12)]).toEqual([2, 1]);
  });

  it('el detalle dice teclas, par y choques', () => {
    expect(resultFor(12, 12, 0)).toEqual({ stars: 3, detail: '12 teclas (par 12), sin choques' });
    expect(resultFor(14, 12, 1)).toEqual({ stars: 2, detail: '14 teclas (par 12), 1 choque' });
    expect(resultFor(1, 1, 3)).toEqual({ stars: 3, detail: '1 tecla (par 1), 3 choques' });
  });
});
