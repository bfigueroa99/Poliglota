// El validador de las animaciones de las lecciones: lo que se ve mal en un teléfono, lo que nombra algo que no existe y
// los pasos de Vim que no hacen lo que dicen.

import { describe, expect, it } from 'vitest';
import type { BoardDemo, CodeDemo, Demo, TableDemo, VimDemo } from '../core/types';
import { validateDemo } from './demo';

const two = (say = 'Algo pasa.') => [{ say }, { say }];

describe('validateDemo', () => {
  it('pide una animación, de un tipo que exista, con 2 a 10 pasos que digan algo', () => {
    expect(validateDemo(undefined)).toEqual(['falta la animación de la lección (demo)']);
    expect(validateDemo({ kind: 'cine', steps: two() } as never)).toEqual([expect.stringContaining('«cine» no existe')]);
    const terminal = (steps: { say: string; cmd?: string }[]): Demo => ({ kind: 'terminal', steps });
    expect(validateDemo(terminal([{ cmd: 'ls', say: 'Lista.' }]))).toEqual(['la animación lleva de 2 a 10 pasos (tiene 1)']);
    expect(validateDemo(terminal([{ cmd: 'ls', say: ' ' }, { cmd: 'ls', say: 'x'.repeat(181) }]))).toEqual([
      'paso 1: falta la frase (say)',
      'paso 2: la frase tiene 181 caracteres (a lo más 180)',
    ]);
  });

  describe('vim', () => {
    const vim = (steps: VimDemo['steps'], start = 'hola mundo'): VimDemo => ({ kind: 'vim', start, steps });

    it('corre las teclas en el motor y acepta un paso sin teclas', () => {
      expect(validateDemo(vim([{ say: 'Así empieza.' }, { keys: 'w', say: 'Salta.' }, { keys: 'dw', say: 'Borra.' }]))).toEqual([]);
    });

    it('rechaza un paso con un comando a medias y terminar fuera del modo normal', () => {
      expect(validateDemo(vim([{ keys: 'd', say: 'Operador.' }, { keys: 'w', say: 'Movimiento.' }]))).toEqual([
        'paso 1: termina con un comando a medias (d)',
      ]);
      expect(validateDemo(vim([{ keys: 'i', say: 'Insertar.' }, { keys: 'x', say: 'Escribe.' }]))).toEqual([
        'la animación termina en modo insert: el último paso vuelve al modo normal',
      ]);
    });

    it('rechaza un cursor fuera del texto y líneas que no caben', () => {
      expect(validateDemo({ ...vim(two()), cursor: [3, 0] })).toEqual(['el cursor [3, 0] está fuera del texto']);
      expect(validateDemo(vim(two(), 'x'.repeat(45)))).toEqual([expect.stringContaining('pasa de 44 caracteres')]);
    });
  });

  it('typing: cada carácter tiene que estar en el teclado de la pantalla', () => {
    expect(validateDemo({ kind: 'typing', steps: [{ text: 'fff jjj', say: 'Índices.' }, { text: 'ñandú', say: 'Con tilde.' }] })).toEqual([]);
    expect(validateDemo({ kind: 'typing', steps: [{ text: 'a\tb', say: 'Tab.' }, { text: '¥', say: 'Yen.' }] })).toEqual([
      'paso 1: no se puede tipear en el teclado de la pantalla: "\\t"',
      'paso 2: no se puede tipear en el teclado de la pantalla: "¥"',
    ]);
  });

  it('typing: en las dos distribuciones del teclado (#238), y la que falta en una sola se nombra', () => {
    // La ç y el € solo están en el de España; el ° solo en el latinoamericano.
    expect(validateDemo({ kind: 'typing', steps: [{ text: 'ça €', say: 'Francés.' }, { text: '20°', say: 'Grados.' }] })).toEqual([
      'paso 1: no se puede tipear en el teclado de la pantalla (Latinoamérica): "ç", "€"',
      'paso 2: no se puede tipear en el teclado de la pantalla (España): "°"',
    ]);
  });

  describe('code', () => {
    const code = (steps: CodeDemo['steps']): CodeDemo => ({ kind: 'code', code: 'let x = 5;\nprintln!("{x}");', steps });

    it('acepta líneas que existen, trozos que están en su línea, variables y salida', () => {
      expect(
        validateDemo(code([
          { line: 1, hi: 'x = 5', vars: { x: '5' }, say: 'Crea x.' },
          { line: 2, out: '5', say: 'Imprime.' },
          { vars: { x: null }, say: 'x sale de alcance.' },
        ])),
      ).toEqual([]);
    });

    it('rechaza una línea que no existe, un trozo que no está y un paso vacío', () => {
      expect(validateDemo(code([{ line: 3, say: 'a' }, { line: 1, hi: 'y', say: 'b' }, { say: 'c' }]))).toEqual([
        'paso 1: la línea 3 no existe (el código tiene 2)',
        'paso 2: «y» no está en la línea 1',
        'paso 3: el paso no muestra nada: dale una línea, variables o salida',
      ]);
    });
  });

  it('table: filas y columnas que existen en la tabla que se ve en ese paso', () => {
    const t: TableDemo = {
      kind: 'table',
      code: 'SELECT nombre\nFROM alumnos;',
      table: { name: 'alumnos', columns: ['nombre', 'edad'], rows: [['Ana', '20'], ['Bruno', '19']] },
      steps: [
        { line: 2, rows: [0, 1], say: 'Todas las filas.' },
        { line: 1, table: { columns: ['nombre'], rows: [['Ana']] }, rows: [0], cols: [0], say: 'El resultado.' },
      ],
    };
    expect(validateDemo(t)).toEqual([]);
    expect(validateDemo({ ...t, steps: [{ rows: [2], say: 'a' }, { line: 3, cols: [0], table: { columns: ['n'], rows: [['A', 'B']] }, say: 'b' }] })).toEqual([
      'paso 1: la fila 2 no existe',
      'paso 2: la tabla: la fila 0 no tiene 1 celdas',
      'paso 2: la línea 3 no existe',
    ]);
  });

  describe('board', () => {
    const board: BoardDemo = {
      kind: 'board',
      nodes: [
        { id: 'pc', label: 'Tu PC', x: 0, y: 0 },
        { id: 'router', label: 'Router', x: 3, y: 0, shape: 'round' },
        { id: 'nota', label: 'Responde el dueño', x: 1, y: 1, shape: 'note', w: 2, hidden: true },
      ],
      edges: [{ from: 'pc', to: 'router', id: 'cable', dir: 'both' }],
      steps: [
        { send: [{ from: 'pc', to: 'router', label: '¿Quién tiene .1?' }], on: ['pc', 'cable'], say: 'Pregunta a todos.' },
        { show: ['nota'], set: { router: 'Router .1' }, move: { nota: [1, 2] }, good: ['router'], say: 'Responde.' },
      ],
    };

    it('acepta piezas, flechas y pasos que nombran lo que existe', () => {
      expect(validateDemo(board)).toEqual([]);
    });

    it('una tarjeta lleva una frase de hasta 90 caracteres; las demás piezas, hasta 48', () => {
      const sentence = 'x'.repeat(60);
      const withLabel = (shape: 'note' | 'box', label: string): BoardDemo => ({
        ...board,
        nodes: [{ id: 'n', label, x: 0, y: 0, w: 3, shape }],
        edges: [],
        steps: [{ say: 'a' }, { set: { n: label }, say: 'b' }],
      });
      expect(validateDemo(withLabel('note', sentence))).toEqual([]);
      expect(validateDemo(withLabel('box', sentence))).toEqual([
        '«n»: el texto va de 0 a 48 caracteres',
        'paso 2: set: el texto de «n» va de 0 a 48 caracteres',
      ]);
      expect(validateDemo(withLabel('note', 'x'.repeat(91)))).toHaveLength(2);
    });

    it('rechaza lo que nombra piezas que no existen, ids repetidos y piezas ocultas que nunca aparecen', () => {
      expect(
        validateDemo({
          ...board,
          nodes: [...board.nodes, { id: 'pc', label: 'Otra', x: 3.5, y: 0 }],
          edges: [{ from: 'pc', to: 'nadie' }],
          steps: [{ on: ['fantasma'], say: 'a' }, { move: { router: [1, 6] }, say: 'b' }],
        }),
      ).toEqual([
        'id de pieza repetido: «pc»',
        '«pc»: no cabe en el tablero (x + w hasta 4 e y hasta 5)',
        'la flecha pc → nadie une piezas que no existen',
        'paso 1: on: «fantasma» no es una pieza ni una flecha',
        'paso 2: move: «router» va a un [x, y] dentro del tablero (x + w hasta 4 e y hasta 5)',
        '«nota» empieza oculta y ningún paso la muestra',
      ]);
    });
  });
});
