// Un Vim de juguete, pero fiel en lo que enseña: modos normal, insertar, reemplazar, visual y línea de comandos;
// operadores con movimientos y objetos de texto; conteos; registros; deshacer y rehacer; repetir con `.`;
// macros; búsqueda; y `:s`, `:g`, `:normal` y `:sort`.
// No toca el DOM: recibe teclas (`feed`) y expone su estado, para que los tests lo usen igual que la app.

import type { Pos } from '../core/types';
import { isCharKey, keysToText, parseKeys, textToKeys } from './keys';
import { afterSentence, sentenceMotion, sentenceObject } from './sentences';
import { tagBlock } from './tags';
import { currentSearch, lastOf, matchSpans } from './gn';
import { countJoined, joinedRows, substituteJoined } from './multiline';
import { compilePattern, compileReplacement, type CompiledPattern, type ReplPart, escapeVimLiteral, expandReplacement, nextIndex } from './pattern';
import {
  afterCluster,
  blockSlice,
  bracketPair,
  charAt,
  charClass,
  charStart,
  classAtCol,
  clusterStart,
  charCount,
  charsAfter,
  charsBefore,
  colAtScreen,
  enclosingPair,
  firstNonBlank,
  identUnderCursor,
  indentOf,
  insertAtScreen,
  matchBracket,
  onChar,
  quotePair,
  screenAt,
  unmatchedBracket,
  putCells,
  widthAt,
  widthBefore,
  wordBackward,
  wordEnd,
  wordEndBackward,
  wordForward,
  wordObjectCount,
  wordObjectVisual,
  showControl,
} from './text';

export type Mode = 'normal' | 'insert' | 'replace' | 'visual' | 'visual-line' | 'visual-block' | 'cmdline';

const SHIFT = '    ';
const MAX_COUNT = 9999;

interface Register {
  text: string;
  linewise: boolean;
  /**
   * Un rectángulo de `Ctrl-v`: una pieza por línea, unidas por saltos de línea. `width` es su ancho, con el que `p`
   * rellena las piezas cortas.
   */
  block?: { width: number };
}

/**
 * La última selección visual, como `b_visual` de Vim: el ancla (`start`), donde quedó el cursor (`end`), el modo y la
 * columna deseada (`Infinity` tras `$`). `gv` la vuelve a seleccionar, y `'<` y `'>` son su primera y su última fila.
 */
interface VisualMarks {
  start: Pos;
  end: Pos;
  mode: 'visual' | 'visual-line' | 'visual-block';
  want: number;
  /** `:delm <` y `:delm >` borran una punta de la selección (`vi_start` y `vi_end` de Vim): `gv` ya no la vuelve a hacer. */
  noStart?: boolean;
  noEnd?: boolean;
}

/** Un bloque visual: filas y columnas de la pantalla, incluidas. `right` es `Infinity` cuando llega al final de cada línea (`$`). */
interface BlockRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/**
 * Un `I`, `A` o `c` en un bloque, mientras se escribe en su primera línea (`op_insert` de Vim): `col` es donde empezó a
 * escribirse, y `pre`, cuántas unidades había desde ahí hasta el final de la línea. Al salir, lo que la línea creció
 * desde ahí es lo escrito.
 */
interface BlockInsert {
  /** `c` es el cambio de un bloque (`op_change` de Vim): lo escrito va a las demás líneas desde la columna izquierda. */
  kind: 'I' | 'A' | 'c';
  rect: BlockRect;
  /** El primer carácter del bloque en su primera línea. */
  from: number;
  col: number;
  pre: number;
  /** El largo de la línea más larga del bloque antes de escribir: tras `$`, su borde derecho. */
  longest: number;
  /** La sangría de su primera línea antes de escribir: lo que crezca con `<C-t>` no es texto que copiar. */
  indent: number;
  /** Un `c` en un registro que solo se lee (`<C-v>j":c`): no borró nada, y deshacer no devuelve lo copiado. */
  refused?: boolean;
}

interface Snapshot {
  lines: string[];
  cursor: Pos;
  /** Las marcas de antes del cambio (`uh_namedm` de Vim): deshacer devuelve las que había. */
  marks?: Record<string, Pos>;
  /** La última selección visual de antes del cambio (`uh_visual` de Vim): deshacer la devuelve, y rehacer, la de después. */
  visual?: VisualMarks | null;
  /**
   * La primera línea que guardó el paso aunque no haya cambiado (`u_save` de Vim desde ahí): un bloque guarda todas sus
   * líneas, y `<C-r>` vuelve al cursor guardado si cae entre ellas.
   */
  from?: number;
  /**
   * Cuántas líneas quedan, después del cambio, en lo que guardó desde `from` (el `newsize` de la entrada de Vim): `<C-r>`
   * vuelve al cursor guardado si cae entre ellas o justo al lado, aunque sean iguales a las de antes.
   */
  fromSize?: number;
  /**
   * El `from` de antes de `fromSize`: solo la cima de un bloque o la línea de un `J`. Lo usa la línea de `:` que corre
   * varios comandos con `|`, donde juntar en un rango lo guardado por cada uno da otra fila que Vim (ver `runEx`).
   */
  plainFrom?: number;
  /** Si el buffer era el vacío de Vim (`UH_EMPTYBUF`): deshacer o rehacer hasta aquí lo vuelve a dejar así. */
  empty?: boolean;
  /**
   * El cursor de antes del cambio (`uh_cursor` de Vim), cuando `cursor` es otro: un comando de `:` guarda en `cursor`
   * dónde lo deja `u` (`exUndoAt`), pero `<C-r>` decide con este (`G:1,2m4<CR>ggu<C-r>` sobre cinco líneas vuelve a la 4).
   */
  at?: Pos;
  /**
   * La fila donde `<C-r>` deja el cursor, cuando el comando la sabe de antemano: un `:m` solo, que Vim guarda en dos
   * entradas (`do_move`: primero donde entran las líneas, después de donde salen) y rehace en ese orden.
   */
  redoRow?: number;
}

/**
 * Una entrada de deshacer de Vim (`u_save`), en el orden en que se guardó: su primera fila (`top`), cuántas líneas quedan
 * ahí después del cambio (`size`, el `newsize`) y cuántas de las primeras quedaron iguales (`same`).
 */
interface SavedEntry {
  top: number;
  size: number;
  same: number;
  /**
   * Cuántas líneas viejas guardó (`ue_size`): las que vuelven al deshacerla. Lo anotan `splice`, un `J` y un `:m`.
   * De `splice`, además, cuántas tenía el texto al guardarla (`ue_lcount`) y, si guardó una, cuál era. Con eso, otra
   * entrada de una línea en la misma fila se junta con esta, como `u_savecommon`.
   */
  old?: number;
  count?: number;
  orig?: string;
}

/** Cuántas entradas de un cambio se anotan para `<C-r>`: con más, decide `redoCursor` con el cambio entero. */
const MAX_ENTRIES = 32;

/** Lo que anota un `:m` para su `<C-r>`: la fila (`redoRow`) y las líneas de antes y de después de mudarlas. */
interface MoveRedo {
  row: number;
  pre: string[];
  post: string[];
}

/** Un paso de rehacer: el texto que vuelve y el paso de deshacer de donde salió, con el cursor de antes del cambio. */
interface RedoStep extends Snapshot {
  undone: Snapshot;
}

type MotionType = 'exclusive' | 'inclusive' | 'linewise';

/** Cuántos saltos recuerda la lista, como Vim. */
const MAX_JUMPS = 100;
/** Cuántas teclas repite `<C-a>`: dos seguidas en una macro doblan lo escrito cada vez. */
const MAX_AGAIN = 10_000;
// Las teclas que ponen un registro en normal.
const PUTS = new Set(['p', 'P', 'gp', 'gP']);
/** Los que pegan con la sangría de la línea del cursor. En visual los cuatro hacen lo mismo, salvo sobre un bloque. */
const INDENTED_PUTS = new Set([']p', ']P', '[p', '[P']);

/** Lo más largo que puede quedar un reemplazo de `:s` con sus `~`. */
const MAX_REPLACEMENT = 10_000;

/** Los movimientos que, con `c`, `d` o `y`, no cancelan el operador cuando no pueden moverse (`motionRange`). */
const EMPTY_OK = new Set(['h', 'Left', 'BS', 'l', 'Right', ' ', 'w', 'W']);
/**
 * Los movimientos que piden `w_set_curswant` antes de intentar (`nv_wordcmd`, `nv_bck_word`, `normal_search`,
 * `nv_brace`, `nv_findpar` y `nv_gomark` en Vim 9.1): aunque fallen, la columna deseada pasa a ser la del cursor. `h`, `l`, `f` y los verticales no
 * están: si fallan, Vim deja la columna como estaba (#207).
 */
const WANT_ON_FAIL = new Set(['w', 'W', 'e', 'E', 'b', 'B', 'ge', 'gE', 'n', 'N', '/', '?', '(', ')', '{', '}', "'", '`']);

/** El desplazamiento de una búsqueda: `by` líneas, o caracteres desde el principio o el final de lo encontrado. */
interface SearchOffset {
  line: boolean;
  end: boolean;
  by: number;
}

interface MotionResult {
  pos: Pos;
  type: MotionType;
  /**
   * Movió el cursor pero falló, como `e` que se queda sin palabras o `3ge` que llega antes a [0, 0]: Vim corta la macro
   * igual y, con un operador, lo cancela.
   */
  fail?: boolean;
  /** El rango va tal cual, sin el ajuste de los exclusivos que terminan en la columna 0. */
  exact?: boolean;
}

interface OpRange {
  start: Pos;
  end: Pos;
  type: MotionType;
  /** Los objetos de texto ya traen el rango exacto: no se les aplican los ajustes de los movimientos exclusivos. */
  exact?: boolean;
  /** Viene de una selección: lo que se ve es lo que se opera, sin los ajustes de Vim para los movimientos. */
  visual?: boolean;
  /** Con `>` y `<`: cuántas veces se corre (en visual, la cuenta: `V3>`). */
  shift?: number;
  /** Lo de adentro de un par: dónde está el cierre (para la selección visual). */
  close?: Pos;
  /** Llevaba `v` o `V` antes del movimiento: `d` no pasa a borrar líneas enteras por su cuenta. */
  forced?: boolean;
  /** Es la coincidencia de `gn` o `gN`: aunque no haya nada que borrar, `.` la repite, como en Vim. */
  match?: boolean;
  /** El movimiento es uno de los que Vim borra siempre a `"1`, aunque no salga de la línea (`REG_ONE_MOTIONS`). */
  regOne?: boolean;
}

/**
 * Los movimientos con los que un borrado va a `"1` aunque quede en una sola línea (`use_reg_one` de Vim y `:help
 * quote1`): `%`, las oraciones, los párrafos, las búsquedas y las marcas.
 */
const REG_ONE_MOTIONS = new Set(['%', '(', ')', '{', '}', '/', '?', 'n', 'N', '*', '#', 'g*', 'g#', '`']);

interface Parsed {
  reg: string | null;
  count: number | null;
  /** Las teclas del comando sin el registro ni el conteo inicial: lo que repite `.`. */
  body: string[];
  op?: string;
  opCount?: number | null;
  double?: boolean;
  textObj?: { around: boolean; ch: string };
  /**
   * `dv`, `dV` y `d<C-v>` (`o_v`, `o_V` y `o_CTRL-V`): el movimiento toma caracteres, líneas enteras o un bloque, aunque
   * por su cuenta sea otra cosa. `<C-q>` también fuerza el bloque.
   */
  force?: 'v' | 'V' | 'C-v';
  motion?: string;
  arg?: string;
  action?: string;
  /** Lo que sobró después del comando y va como teclas aparte: la que cortó la cuenta de `r<C-v>65l`. */
  rest?: string[];
}

/**
 * Lo que pisó una tecla en modo reemplazar (`replace_push` de Vim), para que Backspace lo devuelva: desde `col`, lo
 * escrito ocupa `len` unidades y antes estaba `orig` (vacío si se agregó al final). `nl` es un salto de línea
 * puesto con Enter, que Backspace vuelve a unir; su `orig` es el espacio del principio que Enter le quitó a la línea.
 */
interface Overwritten {
  row: number;
  col: number;
  len: number;
  orig: string;
  nl?: boolean;
}

interface InsertSession {
  kind: string;
  count: number;
  keys: string[];
}

interface Change {
  reg: string | null;
  count: number | null;
  keys: string[];
  /** Un operador visual: `keys` es solo lo que se escribió después (con `c`). */
  visual?: VisualChange;
}

/**
 * Cuánto texto tomó un operador visual, para que `.` lo repita desde el cursor sobre la misma cantidad
 * (`:h visual-repeat`): por líneas, las mismas líneas; en una línea, los mismos caracteres; en varias, las mismas
 * líneas y, en la última, la misma columna.
 */
interface VisualChange {
  /** El operador, como lo recibe `visualOperator`; `r` es el reemplazo, con su carácter en `ch`. */
  op: string;
  ch?: string;
  linewise: boolean;
  lines: number;
  /** En una línea, cuántas columnas de la pantalla; en varias, la columna final de la última. En un bloque, su ancho. */
  cols: number;
  /** Si la columna deseada era el final (`v$`): `.` llega hasta el salto de línea de la última, como en Vim. */
  eol?: boolean;
  /** Con `>` y `<`, cuántas veces se corrió (`V3>`). `.` repite las mismas, aunque se le dé otra cuenta. */
  shift?: number;
  /**
   * Fue un bloque (`Ctrl-v`): `.` toma las mismas líneas y el mismo ancho (`cols`) desde el cursor; si el cursor quedó
   * con `$`, hasta el final de cada línea, como en Vim.
   */
  block?: boolean;
  /** Con `I` y `A` de bloque, la cuenta (`3I#`): `.` escribe lo mismo esas veces. Con `<C-a>` y `<C-x>`, cuánto suman. */
  count?: number;
}

/** `<C-a>` y `<C-x>` en visual, como los anota `visualAddSub` para que `.` los repita. */
const ADD_SUB = new Set(['C-a', 'C-x', 'gC-a', 'gC-x']);

const SIMPLE_MOTIONS = new Set([
  'h', 'j', 'k', 'l', 'w', 'W', 'b', 'B', 'e', 'E', '0', '^', '$', 'G', '%', '(', ')', '{', '}', ';', ',', 'n', 'N',
  'Left', 'Right', 'Up', 'Down', 'BS', ' ', '_', '-', '+', 'CR', 'C-j', '*', '#', '|', 'H', 'M', 'L',
]);
/** Los que bajan o suben sin cambiar la columna deseada. */
const VERTICAL = new Set(['j', 'k', 'Up', 'Down', 'C-j', 'gj', 'gk', 'gUp', 'gDown']);
const ARG_MOTIONS = new Set(['f', 'F', 't', 'T', '`', "'"]);
const OPERATORS = new Set(['d', 'c', 'y', '>', '<', '=']);
const SIMPLE_ACTIONS = new Set([
  'x', 'X', 'D', 'C', 's', 'S', 'Y', 'p', 'P', 'J', 'u', 'U', 'C-r', '.', '~', 'i', 'a', 'I', 'A', 'o', 'O', 'R',
  'v', 'V', 'C-v', '/', '?', ':', 'C-a', 'C-x', 'Esc', 'C-c', '&', 'C-o', 'C-i', 'Tab',
]);
/** Los que borran o copian a un registro. */
const WRITES_REGISTER = new Set(['d', 'c', 'y', 'x', 'X', 'D', 'C', 's', 'S', 'Y']);
const ARG_ACTIONS = new Set(['r', 'q', '@', 'm', 'z', 'Z']);
/** `=` todavía no sangra: toma su movimiento, para que no se escriba nada sin querer, y lo dice. */
const REINDENT_PENDING = 'Aquí «=» todavía no ordena la sangría. Usa > y < para moverla.';
/** Lo que `.` repite: lo que cambia el texto. */
const REPEATABLE = new Set([
  'x', 'X', 'D', 'C', 's', 'S', 'p', 'P', 'J', '~', 'r', 'i', 'a', 'I', 'A', 'o', 'O', 'R', 'C-a', 'C-x',
  'gJ', 'gp', 'gP', 'gi', 'gI', ']p', ']P', '[p', '[P',
]);

/** Las macros de nroff que abren una sección: el valor por omisión de 'sections' en Vim, de a dos letras. */
const SECTIONS = 'SHNHH HUnhsh';

/**
 * Si la línea abre una sección para `[[` y compañía (`startPS` de Vim, con `para` en `{` o `}`): empieza con ese
 * carácter, con un salto de página, con `}` si `both`, o con un punto y una macro de 'sections' (`inmacro`: un espacio
 * de la opción vale por un espacio de la línea o por su final).
 */
function sectionStart(line: string, what: string, both: boolean): boolean {
  const c = line[0];
  if (c === what || c === '\f' || (both && c === '}')) return true;
  if (c !== '.') return false;
  const [s0 = '', s1 = ''] = line.slice(1, 3);
  for (let i = 0; i < SECTIONS.length; i += 2) {
    const [m0, m1 = ''] = SECTIONS.slice(i, i + 2);
    const first = m0 === s0 || (m0 === ' ' && (s0 === '' || s0 === ' '));
    const second = m1 === s1 || ((m1 === '' || m1 === ' ') && (s0 === '' || s1 === '' || s1 === ' '));
    if (first && second) return true;
  }
  return false;
}

function isDigit(k: string | undefined): boolean {
  return k !== undefined && k.length === 1 && k >= '0' && k <= '9';
}

function parseCount(keys: string[], i: number): [number | null, number] {
  let s = '';
  while (i < keys.length && isDigit(keys[i]) && !(s === '' && keys[i] === '0')) {
    s += keys[i];
    i++;
  }
  return [s ? Math.min(MAX_COUNT, Number(s)) : null, i];
}

/** Si lo que espera es solo una cuenta o un registro (`2`, `"b`, `2"b3`), sin un comando empezado. */
function onlyPrefix(keys: string[]): boolean {
  if (keys.length === 0) return true;
  const p = parseNormal([...keys, 'x']);
  return p !== 'incomplete' && p !== 'invalid' && p.body.length === 1;
}

/**
 * Si la última tecla es una cifra de la cuenta que se está escribiendo (`3`, `"a2`, `d23`, `dv4`), y no un registro
 * (`"3`) ni el carácter de un comando: quitarla cambia la cuenta de lo que vendría después.
 */
function countTail(keys: string[]): boolean {
  if (keys.length === 0 || !isDigit(keys[keys.length - 1])) return false;
  // Se prueba con un `2` en lugar de todas las cifras del final: con seis o más, la cuenta entera y la que queda sin
  // la última se recortan las dos a `MAX_COUNT` y no se distinguirían. No un `1`: tras un registro, las cuentas se
  // multiplican (`3"a1` es 3, igual que `3"a`).
  let j = keys.length;
  while (j > 0 && isDigit(keys[j - 1])) j--;
  const a = parseNormal([...keys.slice(0, j), '2', 'l']);
  const b = parseNormal([...keys.slice(0, j), 'l']);
  if (typeof a === 'string' || typeof b === 'string') return false;
  return a.count !== b.count || a.opCount !== b.opCount;
}

type MotionParse = { motion: string; arg?: string; next: number } | 'incomplete' | 'invalid';

function parseMotion(keys: string[], i: number): MotionParse {
  if (i >= keys.length) return 'incomplete';
  const k = keys[i];
  if (SIMPLE_MOTIONS.has(k)) return { motion: k, next: i + 1 };
  if (ARG_MOTIONS.has(k)) {
    if (i + 1 >= keys.length) return 'incomplete';
    const a = keys[i + 1];
    if (!isCharKey(a)) return 'invalid';
    return { motion: k, arg: a, next: i + 2 };
  }
  if (k === 'g') {
    if (i + 1 >= keys.length) return 'incomplete';
    const a = keys[i + 1];
    if ('geE_*#jk0^$oMnN'.includes(a) || a === 'Down' || a === 'Up') return { motion: 'g' + a, next: i + 2 };
    return 'invalid';
  }
  // `[(`, `[{`, `])` y `]}`: el paréntesis o la llave sin pareja que encierra al cursor (`nv_bracket_block` de Vim).
  // `[[`, `]]`, `[]` y `][`: la sección anterior o la siguiente.
  if (k === '[' || k === ']') {
    if (i + 1 >= keys.length) return 'incomplete';
    const a = keys[i + 1];
    if (a === '[' || a === ']' || (k === '[' ? a === '(' || a === '{' : a === ')' || a === '}')) return { motion: k + a, next: i + 2 };
    return 'invalid';
  }
  return 'invalid';
}

/** Interpreta las teclas pendientes del modo normal: un comando completo, uno a medias o uno inválido. */
export function parseNormal(keys: string[]): Parsed | 'incomplete' | 'invalid' {
  let [c1, i] = parseCount(keys, 0);
  let reg: string | null = null;
  // Como `nv_regname` de Vim, que vuelve a leer cuenta y registro: en `"a".p` o `2"a3"bp` manda el último registro
  // y las cuentas se multiplican todas (`2"a3"0p` pega seis veces).
  let count: number | null = c1;
  while (keys[i] === '"') {
    if (i + 1 >= keys.length) return 'incomplete';
    reg = keys[i + 1];
    if (!/^[a-zA-Z0-9"_:/.%#-]$/.test(reg)) return 'invalid';
    const [c2, j] = parseCount(keys, i + 2);
    if (c2 !== null) count = Math.min(MAX_COUNT, (count ?? 1) * c2);
    i = j;
  }
  if (i >= keys.length) return 'incomplete';
  const body = keys.slice(i);
  const k = keys[i];

  let op: string | null = null;
  if (OPERATORS.has(k)) {
    op = k;
    i += 1;
  } else if (k === 'g') {
    if (i + 1 >= keys.length) return 'incomplete';
    const n = keys[i + 1];
    // `g?` es rot13 (`op_tilde` con `OP_ROT13`), de la familia de `g~`.
    if (n === '~' || n === 'u' || n === 'U' || n === '?') {
      op = 'g' + n;
      i += 2;
    } else if (n !== undefined && 'vJpPiI&;,nN'.includes(n)) return { reg, count, body, action: 'g' + n };
  }

  if (op !== null) {
    const [c3, i2] = parseCount(keys, i);
    i = i2;
    if (i >= keys.length) return 'incomplete';
    let force: 'v' | 'V' | 'C-v' | undefined;
    let opCount = c3;
    // `dvj`, `dV2w`, `d<C-v>j`: la cuenta puede ir también después de la `v`, y con varias manda la última. Como en Vim
    // (`nv_visual`), `<C-q>` fuerza el bloque igual que `<C-v>`.
    for (let v = keys[i]; v === 'v' || v === 'V' || v === 'C-v' || v === 'C-q'; v = keys[i]) {
      force = v === 'C-q' ? 'C-v' : v;
      const [c4, i3] = parseCount(keys, i + 1);
      if (c4 !== null) opCount = Math.min(MAX_COUNT, (opCount ?? 1) * c4);
      i = i3;
      if (i >= keys.length) return 'incomplete';
    }
    const n = keys[i];
    const last = op[op.length - 1];
    const base = { reg, count, body, op, opCount, ...(force ? { force } : {}) };
    if (n === last && !(op.length === 2 && n === 'g')) return { ...base, double: true };
    if (op.length === 2 && n === 'g') {
      if (i + 1 >= keys.length) return 'incomplete';
      if (keys[i + 1] === op[1]) return { ...base, double: true };
    }
    if (n === 'i' || n === 'a') {
      if (i + 1 >= keys.length) return 'incomplete';
      return { ...base, textObj: { around: n === 'a', ch: keys[i + 1] } };
    }
    // `d/patrón<CR>`: el patrón se escribe en la línea de comandos, y el operador espera allí (`searchOp`).
    if (n === '/' || n === '?') return i + 1 === keys.length ? { ...base, motion: n } : 'invalid';
    const m = parseMotion(keys, i);
    if (m === 'incomplete' || m === 'invalid') return m;
    if (m.next !== keys.length) return 'invalid';
    return { ...base, motion: m.motion, arg: m.arg };
  }

  // En normal, `<C-q>` es `<C-v>` (`nv_cmds` de Vim los manda los dos a `nv_visual`): abre el visual por bloque.
  if (k === 'C-q') return { reg, count, body, action: 'C-v' };
  if (SIMPLE_ACTIONS.has(k)) return { reg, count, body, action: k };
  if (ARG_ACTIONS.has(k)) {
    if (i + 1 >= keys.length) return 'incomplete';
    const a = keys[i + 1];
    if (k === 'r' && (a === 'C-v' || a === 'C-q')) {
      const lit = literalArg(keys, i + 2);
      if (lit === 'incomplete' || lit === 'invalid') return lit;
      // Lo que repite `.` es el carácter, como `prep_redo` de Vim, no las teclas: `r<C-v>65` no está completo sin la
      // tecla que cortó la cuenta. Se anota entero por su código (`r<C-v>U00000041`). Esa tecla (`r<C-v>65l`) no es del
      // `r`: hace lo suyo después.
      const code = lit.ch.codePointAt(0)!.toString(16).padStart(8, '0');
      return { reg, count, body: ['r', a, 'U', ...code], action: k, arg: lit.ch, ...(lit.next < keys.length ? { rest: keys.slice(lit.next) } : {}) };
    }
    // `r<CR>` y `r<C-j>` parten la línea (`nv_replace`); los demás nombres no son un carácter que poner.
    if (!isCharKey(a) && !(k === 'z' || k === 'Z') && !(k === 'r' && (a === 'CR' || a === 'C-j'))) return 'invalid';
    return { reg, count, body, action: k, arg: a };
  }
  if ((k === '[' || k === ']') && (keys[i + 1] === 'p' || keys[i + 1] === 'P')) return { reg, count, body, action: k + keys[i + 1] };
  const m = parseMotion(keys, i);
  if (m === 'incomplete' || m === 'invalid') return m;
  return { reg, count, body, motion: m.motion, arg: m.arg };
}

/**
 * Lo que `.` repite de un comando. La cuenta del operador va junto a la otra (`d2w` se guarda como `2dw`, igual que
 * en Vim): así `3.` la reemplaza entera, en vez de multiplicarla.
 */
const FORCE_KEYS = new Set(['v', 'V', 'C-v', 'C-q']);

/** El operador del bloque visual que hace lo mismo que uno forzado por bloque (`g~<C-v>j` es `~` sobre el bloque). */
const BLOCK_OPS: Record<string, string> = { 'g~': '~', gu: 'u', gU: 'U', 'g?': '?' };

function redoOf(p: Parsed): Change {
  // `gi` repite como `i`, desde el cursor: no vuelve a la marca.
  if (p.action === 'gi') return { reg: p.reg, count: p.count, keys: ['i'] };
  if (!p.op || p.opCount == null) return { reg: p.reg, count: p.count, keys: [...p.body] };
  let j = p.op.length;
  const keys = p.body.slice(0, j);
  // Una cifra es de la cuenta si no es un `0` que la empieza: en `dv0` y `d<C-v>0`, el `0` es el movimiento.
  const counts = (k: string, prev: string) => isDigit(k) && (k !== '0' || isDigit(prev));
  for (; j < p.body.length && (counts(p.body[j], p.body[j - 1]) || (p.force && FORCE_KEYS.has(p.body[j]))); j++) {
    if (!isDigit(p.body[j])) keys.push(p.body[j]);
  }
  keys.push(...p.body.slice(j));
  return { reg: p.reg, count: Math.min(MAX_COUNT, (p.count ?? 1) * p.opCount), keys };
}

function cmpPos(a: Pos, b: Pos): number {
  return a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1];
}

/** Las teclas de insertar que no olvidan la columna que buscan ↑ y ↓. */
const KEEP_WANT = new Set(['Up', 'Down', 'Left', 'Right', 'C-o']);

const INSERT_ARROWS = new Set(['Left', 'Right', 'Up', 'Down']);

function sameLines(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((l, i) => l === b[i]);
}

/** Cuántas líneas recuerda cada historial de la línea de comandos ('history' de Vim). */
const HISTORY_MAX = 50;
/** Hasta dónde crece la línea de comandos: de ahí en adelante no entra más. */
const MAX_CMDLINE = 10_000;

/** Dónde empieza lo que borra `<C-w>` al final de `s`: los blancos y la palabra (o los signos) de antes. */
function wordBefore(s: string): number {
  let p = s.length;
  while (p > 0 && /\s/.test(s[p - 1])) p -= 1;
  const cls = p > 0 ? charClass(charAt(s, p - widthBefore(s, p)) ?? '', false) : 0;
  while (p > 0 && !/\s/.test(s[p - 1]) && charClass(charAt(s, p - widthBefore(s, p)) ?? '', false) === cls) p -= widthBefore(s, p);
  return p;
}

/** Una búsqueda del historial (`?a/b`, o el patrón de `*` o de un `:s`) escrita con otro signo (`/a\/b`), como `getcmdline` de Vim. */
function withDelimiter(entry: string, kind: string): string {
  const [old, body] = [entry[0], entry.slice(1)];
  if (old === kind) return body;
  return body.replace(/[/?]/g, (ch, i: number) => (body[i - 1] === '\\' ? ch : ch === old ? kind : ch === kind ? `\\${ch}` : ch));
}

/** Una pregunta de `:` a medio responder. */
interface Question {
  /** Las teclas que la responden. */
  keys: string[];
  /** Lo que hace una respuesta: vuelve a preguntar (`'otra'`), termina con un paso y lo que seguía al `|`, o corta (null). */
  answer: (key: string) => 'otra' | (() => void) | null;
  /** Muestra la pregunta, y la quita antes de cada respuesta: lo que solo se muestra no queda en un paso de deshacer. */
  show?: () => void;
  unshow?: () => void;
  /** Lo que seguía al `|`. */
  rest?: string | null;
}

/**
 * Lo que se lleva leído del carácter que sigue a `<C-v>` o `<C-q>` (`get_literal` de Vim): una cuenta en decimal, o en
 * hexadecimal tras `x` o `u`, o en octal tras `o`, con cuántas cifras lleva.
 */
type Literal = { hex: boolean; octal: boolean; unicode: '' | 'u' | 'U'; code: number; digits: number };

function newLiteral(): Literal {
  return { hex: false, octal: false, unicode: '', code: 0, digits: 0 };
}

/**
 * Una tecla tras `<C-v>`, como `get_literal` de Vim: hasta tres cifras en decimal (con tope 255), dos en hexadecimal
 * tras `x`, tres en octal tras `o`, y cuatro u ocho tras `u` o `U` (Unicode). Sin cifras, la tecla entra tal cual: Esc
 * como `^[`, Enter como `^M`, y las que no tienen código, como `<Left>`, con su nombre. Devuelve null mientras espera
 * más cifras; si no, el texto (`\0` es el carácter 0; uno fuera de Unicode no escribe nada) y si la tecla cortó la
 * cuenta, que entonces hace lo suyo después.
 */
function literalStep(s: Literal, key: string): { text: string; cut: boolean } | null {
  const ch = isCharKey(key) ? key : '';
  let cut = false;
  // Como en Vim, la letra que cambia la base vale en cualquier momento: `<C-v>1x4` es 0x14.
  const base = s.hex || s.unicode ? 16 : s.octal ? 8 : 10;
  if (ch === 'x' || ch === 'X') s.hex = true;
  else if (ch === 'o' || ch === 'O') s.octal = true;
  else if (ch === 'u' || ch === 'U') s.unicode = ch;
  else {
    const digit = /^[0-9a-f]$/i.test(ch) ? parseInt(ch, 16) : 99;
    if (digit >= base) cut = true;
    else {
      s.code = s.code * base + digit;
      s.digits += 1;
    }
  }
  if (!cut) {
    if (s.code > 255 && !s.unicode) s.code = 255;
    const most = s.hex ? 2 : s.unicode === 'u' ? 4 : s.unicode === 'U' ? 8 : 3;
    if (s.digits < most) return null;
  }
  // Sin cifras, Vim escribe la tecla que cortó, aunque antes viniera una `x`, una `o` o una `u`.
  if (s.digits === 0) {
    return { text: isCharKey(key) || !/^(BS|Del|Left|Right|Up|Down)$/.test(key) ? keysToText([key]) : `<${key}>`, cut: false };
  }
  return { text: s.code > 0x10ffff ? '' : s.code === 0 ? '\0' : String.fromCodePoint(s.code), cut };
}

/**
 * El carácter de `r<C-v>` o `r<C-q>` desde `keys[from]` (`nv_replace` de Vim, con `get_literal`): `r<C-v>065` y
 * `r<C-v>x41` ponen una `A`, `r<C-v><Esc>` un `^[` y `r<C-v><CR>` un `^M` que no parte la línea. El carácter 0 y el
 * salto de línea (`r<C-v><C-j>`, `r<C-v>010`) son un NUL, como al insertar. Una tecla sin código (`<Left>`) o un número
 * fuera de Unicode no son un carácter que poner. `next` es donde termina lo del `r`: la tecla que cortó la cuenta queda
 * fuera.
 */
function literalArg(keys: string[], from: number): { ch: string; next: number } | 'incomplete' | 'invalid' {
  const lit = newLiteral();
  for (let j = from; j < keys.length; j++) {
    const got = literalStep(lit, keys[j]);
    if (!got) continue;
    const ch = got.text === '\n' ? '\0' : got.text;
    if ([...ch].length !== 1) return 'invalid';
    return { ch, next: got.cut ? j : j + 1 };
  }
  return 'incomplete';
}

/** Un `r` cuyo carácter se escribió con `<C-v>` o `<C-q>` (`r<C-v>065`). */
function literalReplace(p: Parsed | 'incomplete' | 'invalid'): boolean {
  return typeof p === 'object' && p.action === 'r' && (p.body[1] === 'C-v' || p.body[1] === 'C-q');
}

/**
 * Cómo se anota para repetirlo un carácter escrito con `<C-v>`: `<C-v>` y el carácter, o su código en decimal si es una
 * cifra (`<C-v>048`, como `AppendToRedobuffLit` de Vim), para que al repetirlo no empiece otra cuenta. Con `raw`, la tecla sola (tras una flecha; ver `insertLiteralKey`), salvo el carácter 0.
 */
function literalKeys(ch: string, raw: boolean): string[] {
  if (raw && ch !== '\0') return ch < ' ' ? textToKeys(ch) : [ch];
  // Las letras que cambian la base no: Vim tampoco, y al repetir `ia<C-v>x78b` la `x` empieza una cuenta (`^K`).
  if (!/^[0-9]$/.test(ch) && ch !== '\0') return ['C-v', ch];
  return ['C-v', ...String(ch.codePointAt(0)).padStart(3, '0')];
}

/** Las teclas que cancelan un `r` en visual y dejan la selección, como `<Esc>`: no son un carácter (#207). */
const KEEP_ON_REPLACE = new Set(['BS', 'Del', 'Left', 'Right', 'Up', 'Down']);

/**
 * El carácter que pone `r` en visual con una tecla: ella misma si es un carácter, un tab con `<Tab>` o `<C-i>` y, si
 * `cr`, un `\r` con `<CR>` (por caracteres y por líneas no parte la línea, como `nv_replace` de Vim en visual).
 */
function replaceChar(key: string, cr: boolean): string {
  if (key === 'Tab' || key === 'C-i') return '\t';
  if (cr && key === 'CR') return '\r';
  return key;
}

/**
 * La fila donde `<C-r>` deja el cursor después de rehacer estas entradas, como `u_undoredo` de Vim, que las rehace de la
 * primera a la última: una entrada más arriba que la fila ya elegida decide otra vez. Si el cursor de antes (`at`) cae en
 * ella o justo al lado, vuelve ahí; si no, va a su primera línea que cambia, y una que no cambia ninguna (borra líneas, o
 * pone las mismas) no decide, salvo que sea la última y nadie haya decidido. Al final, la fila queda en el texto (`last`
 * es la última) y, si cae justo debajo del cursor de antes, vuelve a la de él. `null` si ninguna decidió.
 */
function redoEntriesRow(entries: { top: number; size: number; same: number }[], at: number, last: number): number | null {
  let chosen = Infinity;
  entries.forEach((e, k) => {
    if (e.top >= chosen) return;
    if (at >= e.top - 1 && at <= e.top + e.size) chosen = at;
    else if (e.same < e.size) chosen = e.top + e.same;
    else if (chosen === Infinity && k === entries.length - 1) chosen = e.top;
  });
  if (chosen === Infinity) return null;
  // Pasada la última línea, Vim la trae a la última antes de mirar si cayó a una fila del cursor de antes.
  const row = Math.min(chosen, last);
  return row === at + 1 && row > 0 ? at : row;
}

/**
 * Dónde deja el cursor `u` después de deshacer estas entradas, como `u_undoredo` de Vim, que las deshace de la última a la
 * primera, con la misma regla que `redoEntriesRow` y el tamaño que vuelve (`old`): `lines` es el texto ya deshecho y `at`
 * el cursor de antes del cambio. La fila sale como en `redoEntriesRow` (pasada la última línea, la última; justo debajo
 * de la de `at`, la de `at`); en la fila de `at`, con su columna, y en otra, en el primer carácter que no es blanco
 * (`2G:$m0|co$<CR>u` sobre «e», «  c», «», «», «b», «  c» deja [5,2]). `null` si a alguna entrada le falta `old` o ninguna decidió. `6G:.m0|+1m-1<CR>u` sobre «ab cd», «ef», «», «a»,
 * «ef», «  c» deja [2,0].
 */
function undoEntriesCursor(entries: SavedEntry[], at: Pos, lines: string[]): Pos | null {
  const back: { top: number; size: number; same: number }[] = [];
  for (let k = entries.length - 1; k >= 0; k--) {
    const e = entries[k];
    if (e.old === undefined) return null;
    back.push({ top: e.top, size: e.old, same: e.same });
  }
  const row = redoEntriesRow(back, at[0], lines.length - 1);
  if (row === null) return null;
  return [row, row === at[0] ? at[1] : firstNonBlank(lines[row])];
}

export class Vim {
  lines: string[];
  row = 0;
  col = 0;
  mode: Mode = 'normal';
  /** Lo que se está escribiendo en la línea de comandos, con su prefijo (`:`, `/` o `?`). */
  cmdline = '';
  /** Dónde se escribe en `cmdline`: el índice del carácter bajo su cursor (1 es justo después del `:`). */
  cmdlineAt = 1;
  /** Un aviso para mostrar abajo, como hace Vim ("Patrón no encontrado", "grabando @a"…). */
  message = '';
  /** Teclas que recibió `feed` (las que tipeó la persona). */
  keyCount = 0;
  /**
   * Esas mismas teclas, en orden: el resultado de un reto las compara con su `solution`. Crecen sin tope en el Dojo
   * libre o el laberinto, pero es una cadena corta por tecla tipeada a mano y solo la lee VimChallenge.
   */
  typed: string[] = [];
  registers: Record<string, Register> = {};

  private pending: string[] = [];
  /**
   * La columna de la pantalla que buscan `j` y `k` (`w_curswant` de Vim). Fijarla con un valor (`$`, `9|`, un `j`
   * que la conserva) la deja resuelta; `wantHere` la toma del cursor y la deja por recalcular, como `w_set_curswant`.
   */
  private wantCol = 0;
  /**
   * Como `w_set_curswant` de Vim: la columna deseada se recalcula donde esté el cursor cuando haga falta. Solo se nota
   * cuando un comando mueve el cursor sin tocarla (`ex_normal` y `:g` lo llevan a la columna 0 de cada línea): si está
   * resuelta, se conserva (tras `/o` en «uno», `:2norm j` llega a la columna 2); si no, se toma de ahí (`:%norm gnd`
   * borra y sigue: lo que venga después parte de la columna 0). Abrir la línea de `:` y terminar un `:normal` la
   * resuelven.
   */
  private wantPending = true;

  private get want(): number {
    return this.wantCol;
  }

  private set want(col: number) {
    this.wantCol = col;
    this.wantPending = false;
  }

  /** La columna deseada pasa a ser la del cursor, por recalcular (`w_set_curswant = TRUE`). */
  private wantHere(): void {
    this.wantCol = this.screenCol();
    this.wantPending = true;
  }

  /** Lleva el cursor a la columna 0 de `row` sin pedir la columna deseada, como `ex_normal` y `global_exe` de Vim. */
  private toLineStart(row: number): void {
    this.setCursor([row, 0], !this.wantPending);
  }
  /** La columna que buscan ↑ y ↓ mientras se escribe, desde la primera hasta que llega otra tecla. */
  private insertWant: number | null = null;
  private undoStack: Snapshot[] = [];
  /** Lo hizo `forcedBlock`: el bloque ya guardó su paso de deshacer, y `changed` dice si dejó algo que `.` repite. */
  private forcedBlockDone: { changed: boolean } | null = null;
  /** Los `:put .` de la línea de comandos que corre: cada uno, si escribe antes del cursor. */
  private stuffedPuts: boolean[] = [];
  /** Cuántos `:g` corren (un `:normal` de adentro vuelve a 0): lo que deja `:put .` espera a que terminen. */
  private globalDepth = 0;
  /** La última línea que cambió, como estaba antes, y dónde estaba el cursor: lo que devuelve `U`. */
  private kept: { row: number; text: string; col: number } | null = null;
  /** El cambio que se anota no guarda su línea para `U`: viene de `:s`, o borró líneas (como en Vim). */
  private unkept = false;
  // Cuántos pasos sacó el tope de 500 por el fondo de la pila: con él, una altura de la pila sigue siendo la misma
  // aunque la pila se corra.
  private undoShifted = 0;
  // La altura de la pila (contando lo corrido) tras el último `u` o `<C-r>` de la macro que corre, o null si no hubo:
  // como en Vim, cada uno corta el paso, y al terminar se juntan en uno solo los pasos anotados después.
  private macroCut: number | null = null;
  // Cuántos `:normal` o `:g` están juntando sus pasos: un `u` o `<C-r>` adentro también los corta.
  private grouping = 0;
  // La altura de la pila (contando lo corrido) desde la que se juntan los pasos de lo que corre ahora (la macro o el
  // `:normal` de más afuera, o el último `u` o `<C-r>` adentro), o null fuera de ellos. Vim no corta el deshacer
  // mientras corre un registro: un `u` adentro deshace de una vez todo lo cambiado desde aquí.
  private syncAt: number | null = null;
  private redoStack: RedoStep[] = [];
  private pendingUndo: Snapshot | null = null;
  /**
   * El cursor que guarda el paso de deshacer de la línea de comandos, si el comando lo movió antes de cambiar el texto
   * (como Vim antes de `u_save`): `:d` a la primera línea del rango, `:s` a la columna 0 de la primera que cambia.
   */
  private exUndoAt: Pos | null = null;
  /**
   * El cursor de antes de `:m` o `:t` (`uh_cursor` de Vim), que `<C-r>` usa aparte de `exUndoAt`. Los demás comandos de
   * `:` llevan el cursor a su rango antes de guardar (`:d`, `:j`, `:s`, `:>`), y ahí los dos son el mismo.
   */
  private exRedoAt: Pos | null = null;
  /**
   * La fila de `<C-r>` del primer `:m` de la línea de `:` en curso, con las líneas de antes y de después de mudarlas.
   * `runEx` la da al paso solo si ese `:m` es todo el cambio (ver `moveRedoRow`); `null` después de un segundo `:m`.
   */
  private exMove: MoveRedo | null | undefined = undefined;
  /**
   * La primera línea que guardó el cambio en curso para su paso de deshacer (`u_save` de Vim desde ahí): la del `J`, la
   * primera que borra o agrega un `dd`, `o`, `p`, `:d`, `:t` o un Enter, y la más alta que toca `:m`. Aunque quede igual
   * (unir, borrar o pegar líneas vacías o repetidas), `<C-r>` vuelve al cursor de antes del cambio si cae en ella, como
   * `u_undoredo`. Lo toma el próximo `pushUndo`; `feed` lo olvida si ningún paso lo tomó.
   */
  private savedFrom: { top: number | null; end: number | null; join: number | null; entries: SavedEntry[] | null } | null =
    null;
  /** Corre un `J`: sus `splice` no anotan entradas, porque la del `J` ya cubre las líneas que une. */
  private joining = false;
  /** Cuántos comandos corrió la línea de `:` en curso (`ex`), separados por `|`. */
  private exRan = 0;
  /**
   * Si la línea de `:` en curso corrió un `:g`: su cursor de antes (`uh_cursor`) es la línea donde corrió el primer
   * cambio, no el que guarda el paso, así que `u` no sigue sus entradas (ver `runEx`).
   */
  private exGlobal = false;
  /** La última sustitución, para `&`, `g&` y `:s` sin patrón. */
  private lastSub: { pattern: string; replacement: string; flags: string } | null = null;
  /** El reemplazo de la última sustitución, ya sin sus `~`: lo que vale un `~` en la que sigue. */
  private lastReplacement = '';
  private insertSession: InsertSession | null = null;
  /** En modo reemplazar, lo pisado desde donde empezó lo escrito: Backspace lo devuelve en orden inverso. */
  private overwritten: Overwritten[] = [];
  private replayingInsert = false;
  /**
   * La línea del cursor tiene la sangría que puso `autoindent` (al abrir una línea, con Enter o con `cc`) y todavía no
   * se escribió nada en ella. Como en Vim (`:h autoindent`), esa sangría se borra al salir con Esc o Enter o al irse a
   * otra línea. La dejan escribir algo (aunque después se borre), Supr (aunque no borre nada), mover el cursor dentro
   * de la línea, un Backspace que une líneas y uno que deja el cursor en la columna 0 o 1 (en insertar y en reemplazar,
   * como `ins_bs`); un Backspace más allá, no.
   */
  private autoIndented = false;
  /**
   * Dónde empezó lo que se escribe (`Insstart` de Vim) y hasta dónde borran `<C-u>` y `<C-w>` antes de seguir con lo de
   * antes (`Insstart_orig`). Al seguir escribiendo después de una flecha, lo escrito empieza en el cursor y el tope pasa
   * ahí, salvo que el cursor haya quedado a la derecha del tope y ya se hubiera escrito algo: entonces queda fijo.
   */
  private insStart: Pos = [0, 0];
  private insStop: Pos = [0, 0];
  private insStopFixed = false;
  /** Las teclas de la última inserción, que `<C-a>` vuelve a escribir. */
  private lastInserted: string[] = [];
  /** Si ya hubo una inserción, aunque no escribiera nada: antes de la primera, `<C-a>` al insertar falla (E29 de Vim). */
  private insertedOnce = false;
  /** La tecla anterior al escribir: `<C-d>` mira si fue `0` o `^`. */
  private insLast = '';
  /** La sangría que `^<C-d>` quitó, y que vuelve en la línea siguiente. */
  private heldIndent = 0;
  private arrowUsed = false;
  private insEdited = false;
  /**
   * Se tocó `<C-r>` en modo insertar: la tecla que sigue nombra el registro. Un segundo `<C-r>` (`<C-r><C-r>`, que en
   * Vim escribe el registro literal) también espera el nombre; aquí da lo mismo, porque los registros no traen teclas
   * de control fuera del salto de línea y el Tab, que se escriben igual.
   */
  private insertRegPending: 'none' | 'reg' | 'literal' = 'none';
  /** Teclas que un comando leyó de más y devolvió, como `vungetc` de Vim: la que cortó la cuenta de `r<C-v>65l`. */
  private ungot: string[] = [];
  /** La tecla que se procesa salió de `ungot`. */
  private fromUngot = false;
  private recordingChange: Change | null = null;
  /** Cuántos registros (`@`) se están ejecutando, uno dentro de otro: `:normal` no cuenta. */
  private executingReg = 0;
  private lastChange: Change | null = null;
  private lastFind: { cmd: string; ch: string } | null = null;
  private lastSearch: { pattern: string; forward: boolean; offset?: SearchOffset } | null = null;
  /**
   * El patrón de la última búsqueda propiamente tal (`RE_SEARCH` de Vim): lo ponen `/`, `?`, `*`, `#`, una dirección con
   * patrón y `:g`, pero no `:s`. Lo toman `:g\/` y `:g\?`. `lastSearch` es el último patrón usado, `:s` incluido.
   */
  private searchPattern: string | null = null;
  /** El patrón de la última sustitución (`RE_SUBST` de Vim): lo ponen `:s` y `:g`. Lo toma `:g\&`. */
  private substitutePattern: string | null = null;
  /** Lo que sigue al `;` de una búsqueda (`/uno/;/dos/`), mientras corre. */
  private searchTail: string | null = null;
  /** Si la última búsqueda dio la vuelta al texto. */
  private searchWrapped = false;
  private visualAnchor: Pos = [0, 0];
  /** El bloque que repite `.`: manda sobre el ancla y el cursor, que una línea corta no deja poner en su columna. */
  private repeatRect: BlockRect | null = null;
  /** La inserción en curso salió de `I` o `A` en un bloque: al salir, lo escrito en la primera línea va a las demás. */
  private blockIns: BlockInsert | null = null;
  /** Dónde empezaba, en su primera línea, el último bloque que tomó un operador (`setCursor` no pasa del final). */
  private blockAt = 0;
  private lastVisual: VisualMarks | null = null;
  /**
   * Cuánto tomó el último operador en visual, como `resel_VIsual_*` de Vim: una cuenta antes de `v`, `V` o `<C-v>`
   * (`3v`) vuelve a tomar eso desde el cursor, multiplicado. En una línea, `cols` es el ancho en la pantalla; en
   * varias, la columna final de la última; en un bloque, su ancho; `Infinity` tras `$`.
   */
  private resel: { mode: Mode; lines: number; cols: number } | null = null;
  /** La fila donde deshacer deja el cursor tras un `c` de varias líneas enteras (`2cc`, `Vjc`). */
  private changeBelow: number | null = null;
  /** La selección que guardó un bloque que pasa a trabajar por líneas (`J`, `S`): `gv` vuelve a ella. */
  private keepVisual: VisualMarks | null = null;
  /** El operador que espera su movimiento: `<BS>` mira cuál es. */
  private opName = '';
  /** `.` repite un operador visual: como en Vim (`redo_VIsual_busy`), no cambia la última selección. */
  private repeatingVisual = false;
  /** La última selección tal como estaba antes de que el cambio en curso la corriera (ver `pushUndo`). */
  private visualBeforeChange: VisualMarks | null | undefined = undefined;
  /** Lo que puso el último `p` o `P` (`'[` y `']` de Vim): `p` en visual deja que `gv` lo seleccione. */
  private putSpan: [Pos, Pos] | null = null;
  /** De dónde a dónde fue el operador que corre, para las marcas `[` y `]`. */
  private opSpan: [Pos, Pos] | null = null;
  private cmdlineReturn: Mode = 'normal';
  /** Lo escrito antes en `:` y en `/` o `?` (sin y con su signo), del más viejo al más nuevo, para `<Up>` y `<C-p>`. */
  private history: { ex: string[]; search: string[] } = { ex: [], search: [] };
  /** En qué línea del historial se está (el largo, en ninguna) y lo que había escrito antes de recorrerlo. */
  private historyAt = 0;
  private historyFrom: string | null = null;
  /** Si `<C-r>` espera el nombre de su registro en la línea de comandos (Vim muestra `"` en el cursor). */
  cmdlineRegPending = false;
  /** Tras `<C-v>` o `<C-q>` en la línea de comandos, lo que se lleva leído del carácter que viene (`Literal`). */
  private cmdlineLiteral: Literal | null = null;
  /** Lo mismo al insertar o reemplazar: `ia<C-v>x41` escribe `A` (`ins_ctrl_v` de Vim). */
  private insertLiteral: Literal | null = null;
  /** El operador que espera el patrón de su búsqueda (`d/patrón<CR>`), mientras se escribe en la línea de comandos. */
  private searchOp: Parsed | null = null;
  /** La cuenta de una búsqueda sin operador (`2/x<CR>` va a la segunda), mientras se escribe el patrón. */
  private searchCount = 1;
  /** Dónde quedó el cursor cuando `{n}aw` no encontró tantas palabras: Vim lo deja ahí. */
  private objectFailedAt: Pos | null = null;
  /** Dónde empieza lo que tomó el último operador: ahí deja el cursor deshacerlo, como en Vim. */
  private opStart: Pos | null = null;
  private macroRec: { reg: string; keys: string[] } | null = null;
  private lastMacro: string | null = null;
  /** Cuántos `<C-r>` de insertar están abiertos, uno dentro de otro. */
  private regDepth = 0;
  private depth = 0;
  /** Cuántas llamadas a `process` están corriendo: una tecla de una macro o de `:normal` corre dentro de otra. */
  private processDepth = 0;
  /**
   * `<C-o>` en insertar o reemplazar, como `restart_edit` de Vim: el comando de normal que sigue corre y después se
   * vuelve a escribir. `row` y `eol` son `o_lnum` e `ins_at_eol` (el cursor estaba después del final de la línea);
   * `depth` es el nivel de `process` en que llegó, para que una macro o un `:normal` de adentro no lo tomen.
   */
  private restartEdit: { kind: 'i' | 'R'; row: number; eol: boolean; depth: number; armed: boolean } | null = null;
  /**
   * Lo que repetía `.` antes de la inserción que cortó `<C-o>`: mientras corre su comando, `.` repite eso y no la
   * inserción a medias (`start_redo` con `old_redo` de Vim). `undefined` si se había usado una flecha (repite lo último).
   */
  private changeBeforeCtrlO: Change | null | undefined = undefined;
  /** La inserción que volvió tras `<C-o>`: lo primero que se escriba empieza lo que repite `.` (`"1i"` de Vim). */
  private restartedInsert = false;
  private budget = 0;
  /**
   * Un comando falló (en Vim, un pitido): un movimiento que no puede moverse, una búsqueda sin resultados.
   * Corta la macro que se esté reproduciendo y el resto de las teclas de `:normal` en esa línea.
   */
  private failed = false;
  /**
   * El último comando fue un `d` sobre nada: cuenta como cambio para `.`. `'undo'` si además deja un paso de deshacer
   * vacío (un movimiento exclusivo: `x` en una línea vacía, `dh` en la columna 0); `'redo'` si no (uno inclusivo sobre
   * una línea vacía, como `D` o `de`: `op_delete` sale antes de `u_save`). También `'undo'` tras un `<`, `>`, `gu`,
   * `gU`, `g~` o `g?` (`op_shift` y `op_tilde` guardan el deshacer antes de mirar si algo cambia) y tras un `3J` en la
   * última línea (`nv_join` recorta la cuenta a una línea y `do_join` guarda igual): el `u` siguiente deshace ese paso
   * vacío.
   */
  private emptyDelete: 'undo' | 'redo' | 'step' | null = null;
  /**
   * El buffer quedó sin líneas (`ML_EMPTY` de Vim): se borraron todas y la que se ve, vacía, no es de nadie. Ahí
   * `op_delete` sale antes de todo: `d`, `x`, `X`, `D`, `c` o `:d` no tocan registros ni dejan paso de deshacer, y `.`
   * los repite igual. Se apaga cuando algo cambia el texto (`ml_replace`, `ml_append`); deshacer y rehacer devuelven el
   * que guardó cada paso. Vale solo mientras el buffer es una línea vacía (`bufEmpty()`).
   */
  private emptyBuf = false;
  /** `emptyBuf` al empezar la tecla en curso: el de antes del cambio, para un paso de deshacer armado a mano. */
  private emptyAtKey = false;
  /** Un `c` en un registro que solo se lee (`":cw`) entró a insertar sin borrar: si es dentro de `.`, ahí se queda. */
  private refusedInsert = false;
  /**
   * La inserción en curso la empezó un `c`: al salir deja su paso de deshacer aunque no haya cambiado nada (`cl<Esc>`
   * en una línea vacía), como Vim, donde `op_change` guarda el deshacer antes de entrar a insertar.
   */
  private changeUndo = false;
  /** La inserción en curso cambió el texto alguna vez, aunque después lo haya devuelto a como estaba. */
  private insTyped = false;
  /** Las marcas de `m`, por su letra. Siguen a su línea cuando se agregan o se borran otras (`moveMarks`). */
  private marks: Record<string, Pos> = {};
  /** Donde se dejó de escribir la última vez (la marca `^` de Vim): ahí vuelve a escribir `gi`. */
  private insertMark: Pos | null = null;
  /**
   * De dónde fue el último salto (`G`, `gg`, una búsqueda, `%`, `{`, una marca): adonde vuelven `` y ''. Es `w_pcmark`
   * de Vim (null si su línea se borró), y `jumpBefore`, el de antes, por si el comando salta y termina donde empezó o borra
   * esa línea (`jumpChecked`).
   */
  private jump: Pos | null = [0, 0];
  private jumpBefore: Pos | null = null;
  /** La lista de saltos (`:jumps` de Vim), para `<C-o>` y `<C-i>`: de dónde salió cada uno, y en cuál se está parado. */
  private jumps: Pos[] = [[0, 0]];
  private jumpAt = 1;
  /** Dónde fue el último cambio (la marca `.`) y dónde empieza y termina lo último cambiado, puesto o copiado (`[` y `]`). */
  private lastEdit: Pos | null = null;
  /** `[` y `]`. `:delm` puede borrar una sola. */
  private span: [Pos | null, Pos | null] | null = null;
  /** La lista de cambios, para `g;` y `g,`: uno por paso de deshacer que caiga en otra línea, y en cuál se está parado. */
  private edits: Pos[] = [];
  private editAt = 0;
  private newEdit = true;
  /** Dentro de un `:g`: el salto se anotó una vez, antes de sus comandos. */
  private inGlobal = false;
  /**
   * La línea desde la que se cuentan las direcciones de `:` después de un `;` que cayó antes de la primera (`:-9;+2`):
   * Vim deja ahí el cursor mientras lee el rango, y lo devuelve a la primera línea al terminar.
   */
  private exRow: number | null = null;
  /** Un `:s` cambió algo dentro del `:g` que corre: al terminar, el cursor va al primer no blanco (`global_need_beginline`). */
  private globalBeginline = false;
  /** Lo que `:` preguntó (un rango al revés, `:s///c`): la tecla siguiente, también la de una macro, es la respuesta. */
  private question: Question | null = null;
  /** Un comando de `:` dio un error: un `:g` se corta ahí, como en Vim (`emsg` con `global_busy`). */
  private exFailed = false;
  /**
   * Un comando dio un mensaje de error (`emsg` de Vim), no solo un pitido: una búsqueda sin resultado, una marca que no
   * está, un registro vacío o un `:` que falla. Dentro de un `:g`, eso corta el `:g` también desde un `:normal`.
   */
  private errored = false;
  /** Lo que repite `@:`: la última línea de `:` que escribió el jugador, aunque haya fallado a mitad. */
  private lastCmdline: string[] | undefined;
  /** La línea de `:` que escribió el jugador y que está corriendo, mientras todavía no es la de `@:`. */
  private typedRunning: string[] | null = null;
  /** Si el comando de `:` solo hizo sonar la campana: corta la macro, pero no lo que sigue al `|`. */
  private beeped = false;
  /** Desde dónde se anota lo que cambia la línea de `:` que corre: su comienzo, o su último `:u` o `:red`. */
  private exStart: { before: Snapshot; depth: number; moved: boolean } = { before: { lines: [''], cursor: [0, 0], marks: {} }, depth: 0, moved: false };

  constructor(text: string, cursor: Pos = [0, 0]) {
    this.lines = text.split('\n');
    this.row = Math.min(Math.max(0, cursor[0]), this.lines.length - 1);
    this.col = cursor[1];
    this.clampCursor();
    this.wantHere();
  }

  // ── Estado público ──────────────────────────────────────────────────────────

  get text(): string {
    return this.lines.join('\n');
  }

  /** Tras `<C-o>`: el modo al que se vuelve cuando termine el comando de normal (Vim muestra `-- (insert) --`). */
  get restartMode(): 'insert' | 'replace' | null {
    if (!this.restartEdit) return null;
    return this.restartEdit.kind === 'R' ? 'replace' : 'insert';
  }

  get cursor(): Pos {
    return [this.row, this.col];
  }

  /** Las teclas de un comando a medio escribir (lo que Vim muestra con 'showcmd'). */
  get pendingKeys(): string[] {
    return [...this.pending];
  }

  /** Si `:` preguntó algo y espera la respuesta: el comando no terminó, y el texto puede mostrar un cambio a medias. */
  get asking(): boolean {
    return this.question !== null;
  }

  get recording(): string | null {
    return this.macroRec?.reg ?? null;
  }

  /**
   * La selección visual: inicio y fin incluidos. En un bloque (`Ctrl-v`), `block` trae sus columnas, y `start` y `end`
   * son sus esquinas de arriba a la izquierda y de abajo a la derecha.
   */
  get selection(): { start: Pos; end: Pos; linewise: boolean; block?: { left: number; right: number } } | null {
    if (this.mode === 'visual-block') {
      const { top, bottom, left, right } = this.blockRect();
      const at = (r: number, screen: number) => (screen === Infinity ? Infinity : this.colOrPast(r, screen));
      return { start: [top, at(top, left)], end: [bottom, at(bottom, right)], linewise: false, block: { left, right } };
    }
    if (this.mode !== 'visual' && this.mode !== 'visual-line') return null;
    const [a, b] = this.ordered(this.visualAnchor, this.cursor);
    return { start: a, end: b, linewise: this.mode === 'visual-line' };
  }

  /** Recibe una tecla tipeada (en la notación de `keys.ts`). */
  feed(key: string): void {
    this.keyCount += 1;
    this.typed.push(key);
    this.budget = 20000;
    this.failed = false;
    // Con una pregunta de `:`, la `q` es una respuesta: se graba y la grabación sigue, como en Vim.
    if (this.macroRec && !(this.mode === 'normal' && this.pending.length === 0 && key === 'q' && !this.question)) {
      this.macroRec.keys.push(key);
    }
    this.process(key);
    // Un cambio que no dejó paso (no cambió nada) no le pasa su primera línea guardada al siguiente.
    if (this.mode === 'normal' && !this.pendingUndo) this.savedFrom = null;
  }

  /** Recibe una secuencia en notación de Vim: `vim.type("ciwhola<Esc>")`. */
  type(notation: string): void {
    for (const k of parseKeys(notation)) this.feed(k);
  }

  // ── Despacho por modo ───────────────────────────────────────────────────────

  private process(key: string): void {
    // Una macro que se llama a sí misma con conteo crece sin fin: se corta en vez de colgar la página.
    if (--this.budget < 0) return;
    if (this.emptyBuf && !this.bufEmpty()) this.emptyBuf = false;
    const outerEmpty = this.emptyAtKey;
    this.emptyAtKey = this.emptyBuf;
    this.processDepth++;
    try {
      if (this.question) this.answer(key);
      else this.dispatch(key);
      this.jumpChecked();
      this.afterCtrlO();
    } finally {
      this.processDepth--;
      this.emptyAtKey = outerEmpty;
    }
    const back = this.ungot.splice(0);
    for (const k of back) {
      this.fromUngot = true;
      try {
        this.process(k);
      } finally {
        this.fromUngot = false;
      }
    }
  }

  /** El buffer es el vacío de Vim (`ML_EMPTY`): se borraron todas sus líneas y nada lo cambió después. */
  private bufEmpty(): boolean {
    return this.emptyBuf && this.oneBlankLine();
  }

  /** El buffer es una sola línea vacía (`BUFEMPTY()` de Vim), sea o no el vacío de `ML_EMPTY`. */
  private oneBlankLine(): boolean {
    return this.lines.length === 1 && this.lines[0] === '';
  }

  /**
   * Después de cada tecla del nivel en que llegó `<C-o>`: cuando el comando de normal terminó (también uno que falló,
   * un `<Esc>` o una selección que se cerró), se vuelve a escribir. Si el comando entró él mismo a insertar (`<C-o>a`),
   * ya no hay nada que volver a empezar, como en Vim.
   */
  private afterCtrlO(): void {
    const r = this.restartEdit;
    // Mientras espera una respuesta, el comando de `:` no terminó (`i<C-o>:4,2d<CR>y`).
    if (!r || this.processDepth !== r.depth || this.question) return;
    if (!r.armed) {
      r.armed = true;
      return;
    }
    if (this.inserting) this.restartEdit = null;
    // Borrar la única cifra de la cuenta (`i<C-o>2<Del>`) deja el comando sin empezar, pero todavía esperándolo.
    else if (this.mode === 'normal' && this.pending.length === 0 && !this.countErased) this.restartInsert();
  }

  private dispatch(key: string): void {
    switch (this.mode) {
      case 'insert':
      case 'replace': {
        const before = this.lines.slice();
        this.insertKey(key);
        if (this.inserting && !sameLines(before, this.lines)) this.insTyped = true;
        break;
      }
      case 'cmdline':
        this.cmdlineKey(key);
        break;
      case 'visual':
      case 'visual-line':
      case 'visual-block':
        this.visualKey(key);
        break;
      default:
        this.normalKey(key);
    }
  }

  /** Cierra la grabación de la macro y la guarda en su registro. Con `dropQ`, la última `q` grabada no es de la macro. */
  private stopRecording(dropQ: boolean): void {
    const { reg } = this.macroRec!;
    let { keys } = this.macroRec!;
    if (dropQ && keys.at(-1) === 'q') keys = keys.slice(0, -1);
    // Cerrada desde insertar con `<C-o>q`, el `<C-o>` tampoco es de la macro, como en `get_recorded` de Vim (con
    // `restart_edit` y un Ctrl-O al final). Con un prefijo (`<C-o>2q`), lo último es el prefijo y el `<C-o>` queda.
    if (this.restartEdit && keys.at(-1) === 'C-o') keys = keys.slice(0, -1);
    this.recordRegister(reg, keysToText(keys));
    this.macroRec = null;
    this.message = '';
  }

  /** Lo que espera en normal es solo una cuenta o un registro (`2`, `"b`, `2"b3`), sin un comando empezado. */
  private onlyPrefix(): boolean {
    return onlyPrefix(this.pending);
  }

  /** La última tecla de normal fue un `<Del>` que solo borró una cifra de la cuenta. */
  private countErased = false;

  private normalKey(typed: string): void {
    let key = typed;
    // `<Del>` borra la última cifra de la cuenta que se escribe (`23<Del>x` es `2x`, `d3<Del>w` es `dw`), como el bucle
    // de la cuenta de `normal_cmd` en Vim 9.1. Si no, sin un comando empezado, es `x` (`nv_abbrev`), con la cuenta pero
    // sin el registro: `"a<Del>` borra al registro sin nombre, y `.` lo repite igual.
    this.countErased = false;
    if (key === 'Del' && countTail(this.pending)) {
      this.pending.pop();
      this.countErased = true;
      return;
    }
    if (key === 'Del' && this.onlyPrefix()) {
      const p = parseNormal([...this.pending, 'x']) as Parsed;
      this.pending = p.count === null ? [] : [...String(p.count)];
      key = 'x';
    }
    if (this.pending.length === 0) this.message = '';
    // La `q` que no espera un registro (`normal_cmd_needs_more_chars` de Vim): grabando o mientras corre un registro, y
    // sin un operador delante, aunque traiga una cuenta o un registro (`2q`, `"bq`).
    if (key === 'q' && (this.macroRec || this.executingReg > 0) && this.onlyPrefix()) {
      const prefixed = this.pending.length > 0;
      this.pending = [];
      // Mientras corre un registro (`@`, no `:normal`), Vim no graba ni cierra (`reg_executing`): `qcxq` en `@b` no
      // abre nada y la `c` es un comando.
      if (this.executingReg > 0) return;
      // Con un prefijo, `feed` ya grabó esta `q`, y el prefijo queda en el registro (`qax"bq` guarda `x"b`). Una `q`
      // devuelta (la que cortó la cuenta de `qar<C-v>65q`) también se grabó al teclearla con el `r` a medias: no es de
      // la macro, como el `last_recorded_len` que quita `get_recorded` de Vim.
      this.stopRecording(this.fromUngot || prefixed);
      return;
    }
    // Cancelar un comando a medias (`d<Esc>`) no es un error: la macro sigue. Tras `r<C-v>`, Esc y Ctrl+c son el
    // carácter que se pone (`r<C-v><Esc>` deja un `^[`) o cortan su cuenta (`r<C-v>6<Esc>`).
    if (this.pending.length > 0 && (key === 'Esc' || key === 'C-c') && !literalReplace(parseNormal([...this.pending, key]))) {
      this.pending = [];
      return;
    }
    this.pending.push(key);
    if (this.pending.length > 40) {
      this.pending = [];
      return;
    }
    const p = parseNormal(this.pending);
    if (p === 'incomplete') return;
    this.pending = [];
    // Como en Vim, una tecla que no completa ningún comando corta la macro.
    if (p === 'invalid') return this.fail();
    this.execNormal(p);
    // Vim la devuelve a lo que falta por leer (`vungetc`): llega como otra tecla, también después de que un `<C-o>`
    // vuelva a insertar (`i<C-o>r<C-v>65l` escribe la `l`).
    if (p.rest) this.ungot.push(...p.rest);
  }

  private execNormal(p: Parsed): void {
    let before = this.snapshot();
    const selfManaged = p.action === 'u' || p.action === 'U' || p.action === 'C-r' || p.action === '.' || p.action === '@' || p.action === '&' || p.action === 'g&';
    // `".p` vuelve a escribir lo último que se escribió, como `stuff_inserted` de Vim: sus teclas se anotan solas.
    if ((PUTS.has(p.action ?? '') || INDENTED_PUTS.has(p.action ?? '')) && regName(p.reg) === '.') {
      const empty = this.lastInserted.length === 0;
      const after = p.action!.startsWith('g');
      this.putInserted(p.action !== 'p' && p.action !== 'gp' && p.action !== ']p', p.count ?? 1, after);
      // Sin nada escrito todavía, falla, pero Vim ya lo anotó (`prep_redo_cmd`, antes de `do_put`): `x".p.` no vuelve
      // a borrar, y el `.` falla igual. No deja paso de deshacer: `do_put` sale antes de su `u_save`. La `l` de `gp`
      // llega igual, después del error: mueve aunque corte la macro (`:norm ".gpx` mueve y no borra).
      if (empty) {
        this.lastChange = redoOf(p);
        if (after && this.lineLen(this.row) > 0) this.moveBy('l', undefined, null);
      }
      return;
    }

    this.opStart = null;
    this.emptyDelete = null;
    this.refusedInsert = false;
    this.unkept = false;
    // `0` y `^` (`nv_beginline` de Vim) olvidan que el cursor estaba al final antes de un `<C-o>`: en una línea de un
    // carácter, `A<C-o>0` vuelve a escribir antes de él.
    if (this.restartEdit && (p.motion === '0' || p.motion === '^' || p.motion === 'Home')) this.restartEdit.eol = false;
    if (p.op) this.execOperator(p);
    else if (p.action) this.execAction(p);
    else if (p.motion) this.moveBy(p.motion, p.arg, p.count);

    if (selfManaged) return;
    // Un operador forzado por bloque (`d<C-v>j`) ya dejó su paso de deshacer, como el bloque visual; `.` repite el
    // operador con su movimiento, como en Vim (`prep_redo`), no el mismo bloque.
    const forced = this.forcedBlockDone;
    if (forced) {
      this.forcedBlockDone = null;
      this.opStart = null;
      if (this.inserting) this.recordingChange = redoOf(p);
      else if (forced.changed && p.op !== 'y') this.lastChange = redoOf(p);
      return;
    }
    // Deshacer un operador deja el cursor donde empezaba lo que tomó (`db` o `d?x` lo dejan antes de donde estaba).
    if (this.opStart) before = { ...before, cursor: this.opStart };
    if (this.changeBelow !== null) before = { ...before, cursor: [this.changeBelow, before.cursor[1]] };
    this.changeBelow = null;
    this.opStart = null;
    const repeatable = (p.op !== undefined && p.op !== 'y') || (p.action !== undefined && REPEATABLE.has(p.action));
    if (this.inserting) {
      this.pendingUndo = before;
      this.recordingChange = repeatable ? redoOf(p) : null;
      return;
    }
    // Un `d` sobre nada no cambia el texto, pero Vim lo cuenta igual: `.` lo repite (`prep_redo`) y deja un paso de
    // deshacer vacío (`u_save_cursor` en `op_delete`), así que el `u` siguiente no deshace lo de antes.
    if (!sameLines(before.lines, this.lines) || before.empty !== this.bufEmpty() || this.emptyDelete === 'undo' || this.emptyDelete === 'step') {
      // Un cambio que dejó la línea igual (`guu` en minúsculas) también la guarda; un `p` que no pegó nada no guarda
      // ninguna (`u_save` de cero líneas), y `U` sigue con la de antes.
      // Un `dd` que solo vació el buffer ya olvidó la línea (`deleteLines`): no se guarda otra vez.
      if (sameLines(before.lines, this.lines) && before.empty === this.bufEmpty() && this.emptyDelete !== 'step') this.keepLine(before.cursor[0], this.lines[before.cursor[0]], before.cursor);
      this.pushUndo(before);
      if (repeatable) this.lastChange = redoOf(p);
    } else if (this.emptyDelete === 'redo' && repeatable) this.lastChange = redoOf(p);
  }

  // ── Marcas ──────────────────────────────────────────────────────────────────

  /** Anota de dónde sale un salto, como `setpcmark` de Vim. */
  private setJump(from: Pos = this.cursor): void {
    if (this.inGlobal) return;
    this.jumpBefore = this.jump;
    this.jump = from;
    this.jumps.push(from);
    if (this.jumps.length > MAX_JUMPS) this.jumps.shift();
    this.jumpAt = this.jumps.length;
  }

  /** Anota dónde cambió el texto, como `changed_common` de Vim. */
  private noteEdit(pos: Pos): void {
    this.lastEdit = pos;
    const last = this.edits[this.edits.length - 1];
    if (!last || (this.newEdit && (last[0] !== pos[0] || Math.abs(last[1] - pos[1]) > 79))) {
      this.newEdit = false;
      this.edits.push(pos);
      if (this.edits.length > MAX_JUMPS) this.edits.shift();
    } else this.edits[this.edits.length - 1] = pos;
    this.editAt = this.edits.length;
  }

  /** Anota lo último cambiado, de `from` a `to`; el cambio fue en `edit`. */
  private noteChange(from: Pos, to: Pos, edit: Pos = from): void {
    this.span = [from, to];
    this.noteEdit(edit);
  }

  /** `g;` (con `by` negativo) y `g,`: camina por la lista de cambios, como `movechangelist` de Vim. */
  private walkEdits(by: number): void {
    const at = Math.min(this.edits.length - 1, Math.max(0, this.editAt + by));
    if (this.edits.length === 0 || at === this.editAt) {
      this.message = this.edits.length === 0 ? 'Todavía no hay cambios' : by < 0 ? 'Ya estás en el primer cambio' : 'Ya estás en el último cambio';
      this.fail();
      return;
    }
    this.editAt = at;
    this.goTo(this.edits[at]);
  }

  /** Lleva el cursor a una marca de una lista, sin pasarse del final de su línea. */
  private goTo([row, col]: Pos): void {
    if (row > this.last) return this.fail();
    this.setCursor([row, Math.min(col, charStart(this.lines[row], Math.max(0, this.lineLen(row) - 1)))]);
  }

  /** `<C-o>` (con `by` negativo) y `<C-i>`: camina por la lista de saltos, como `movemark` de Vim. */
  private walkJumps(by: number): void {
    // De cada línea queda solo la última vez que se saltó desde ella.
    const kept: Pos[] = [];
    let at = this.jumpAt;
    this.jumps.forEach((p, i) => {
      if (this.jumpAt === i) at = kept.length;
      if (!this.jumps.slice(i + 1).some((q) => q[0] === p[0])) kept.push(p);
    });
    this.jumpAt = this.jumpAt >= this.jumps.length ? kept.length : at;
    this.jumps = kept;
    if (this.jumpAt + by < 0 || this.jumpAt + by >= kept.length) return this.fail();
    // El primer `<C-o>` después de un salto anota dónde estaba, para poder volver con `<C-i>`.
    if (this.jumpAt === kept.length) {
      this.setJump();
      this.jumpAt--;
      if (this.jumpAt + by < 0) return this.fail();
    }
    this.jumpAt += by;
    this.goTo(this.jumps[this.jumpAt]);
  }

  /** Un salto que terminó donde empezó, o cuya línea se borró, no cuenta: queda el de antes (`checkpcmark` de Vim). */
  private jumpChecked(): void {
    if (this.jumpBefore && (!this.jump || cmpPos(this.jump, this.cursor) === 0)) this.jump = this.jumpBefore;
    this.jumpBefore = null;
  }

  /** Dónde está una marca: una letra, `'` o el acento grave (el último salto), o `<` y `>` (la última selección). */
  private markPos(name: string): Pos | null {
    if (name === "'" || name === '`') return this.jump;
    if (name === '^') return this.insertMark;
    if (name === '.') return this.lastEdit;
    if (name === '[' || name === ']') return this.span && this.span[name === '[' ? 0 : 1];
    const v = this.lastVisual;
    if ((name === '<' || name === '>') && v && (v.noStart || v.noEnd)) {
      // Como `getmark` de Vim: sin una de las puntas, las dos marcas son la que queda.
      const start = v.noStart ? null : v.start;
      const end = v.noEnd ? null : v.end;
      const p = start ?? end;
      if (!p) return null;
      if (v.mode !== 'visual-line') return p;
      return name === '<' ? [p[0], 0] : [p[0], Infinity];
    }
    if ((name === '<' || name === '>') && v) {
      const [first, last] = this.ordered(v.start, v.end);
      if (v.mode !== 'visual-line') return name === '<' ? first : last;
      return name === '<' ? [first[0], 0] : [last[0], Infinity];
    }
    return Object.hasOwn(this.marks, name) ? this.marks[name] : null;
  }

  /**
   * Mueve las marcas con `to`, que da `null` si su línea se borró: ahí la marca se pierde. Un salto de la lista no se
   * pierde: pasa a la primera línea borrada, `at` (`one_adjust_nodel` de Vim).
   */
  private moveMarks(to: (p: Pos) => Pos | null, at = 0): void {
    this.jumps = this.jumps.map((p) => to(p) ?? [at, p[1]]);
    const moved: Record<string, Pos> = {};
    for (const [name, p] of Object.entries(this.marks)) {
      const q = to(p);
      if (q) moved[name] = q;
      // Una marca con mayúscula no se borra con su línea: queda en la que ocupa su lugar (también en Vim).
      else if (/[A-Z]/.test(name)) moved[name] = [Math.min(at, this.last), p[1]];
    }
    this.marks = moved;
    this.edits = this.edits.map((p) => to(p) ?? [at, p[1]]);
    this.lastEdit = this.lastEdit && to(this.lastEdit);
    if (this.span) {
      const [a, b] = this.span.map((p) => p && to(p));
      // Una punta que ya no estaba (`:delm [`) sigue sin estar; si la línea de la otra se borró, se pierden las dos.
      this.span = (a || !this.span[0]) && (b || !this.span[1]) ? [a, b] : null;
    }
    this.jump = this.jump && to(this.jump);
    this.insertMark = this.insertMark && to(this.insertMark);
    this.jumpBefore = this.jumpBefore && to(this.jumpBefore);
  }

  /**
   * `splice` de las líneas, con las marcas detrás (`mark_adjust` de Vim): las primeras que reemplaza conservan las suyas,
   * las que borra las pierden y las de más abajo se corren.
   */
  private splice(at: number, del: number, ...items: string[]): void {
    let same = 0;
    while (same < del && same < items.length && this.lines[at + same] === items[same]) same++;
    // Las líneas que borra un `J` no guardan aparte: `do_join` las quita con `del_lines(…, FALSE)`, dentro de su entrada.
    if (!this.joining) this.noteSaved(at, items.length, false, same, true, { del, first: items[0] });
    this.lines.splice(at, del, ...items);
    const kept = at + Math.min(del, items.length);
    this.moveMarks(([r, c]) => (r < kept ? [r, c] : r < at + del ? null : [r + items.length - del, c]), kept);
  }

  /**
   * Anota que el cambio en curso guardó desde la fila `row` (`u_save` de Vim) y que ahí quedaron `size` líneas: queda la
   * más alta, y lo guardado llega hasta la última que alcanzó alguna. Con `range` en `false` solo suma la entrada, sin
   * correr ese rango: las de un `:m` que no lo anotaba (`moveLines`).
   */
  private noteSaved(
    row: number,
    size: number,
    join = false,
    same?: number,
    range = true,
    spliced?: { del: number; first: string | undefined },
    old?: number,
  ): void {
    const s = this.savedFrom;
    const j = s?.join ?? null;
    // Las entradas en orden, de `splice`, de un `J` y de un `:m`: lo que guarda sin decir `same` las invalida.
    const prev = s ? s.entries : [];
    const merged = prev && spliced ? this.mergeSaved(prev, row, size, spliced.del, spliced.first) : null;
    const entry: SavedEntry = { top: row, size, same: same ?? 0 };
    if (old !== undefined) entry.old = old;
    if (spliced) Object.assign(entry, { old: spliced.del, count: this.lines.length, orig: this.lines[row] });
    const entries = merged
      ? merged
      : prev && same !== undefined && prev.length < MAX_ENTRIES
        ? [...prev, entry]
        : null;
    const top = s?.top ?? null;
    const end = s?.end ?? null;
    this.savedFrom = {
      top: range ? Math.min(top ?? row, row) : top,
      end: range ? Math.max(end ?? row + size, row + size) : end,
      join: join ? Math.min(j ?? row, row) : j,
      entries,
    };
  }

  /**
   * Las entradas, si la que guarda una línea en `row` se junta con una anterior, o `null`. Como `u_savecommon` de Vim: una
   * entrada de una línea no se guarda otra vez si una de las últimas diez ya guardó esa misma línea, y desde ella no
   * cambió el número de líneas (la última, desde que se guardó: `ue_lcount`). La anterior pasa al final y queda del tamaño
   * que deja este cambio. `:3s/./Q/|.d` deja una sola entrada, que borra.
   */
  private mergeSaved(entries: SavedEntry[], row: number, size: number, del: number, first: string | undefined): SavedEntry[] | null {
    if (del !== 1) return null;
    for (let k = entries.length - 1; k >= 0 && k >= entries.length - 10; k--) {
      const e = entries[k];
      if (e.old === undefined || e.count === undefined) return null;
      if (k === entries.length - 1 ? e.count !== this.lines.length : e.old !== e.size) return null;
      if (e.old > 1 && row >= e.top && row + 1 <= e.top + e.old) return null;
      if (e.old !== 1 || e.top !== row) continue;
      // Vim la pasa a ser la última (las que salta no cambian el número de líneas ni la incluyen) y le da el tamaño que
      // deja este cambio. Su línea cambió si la de ahora no es la que guardó. Si borró, su `ue_lcount` queda el de antes
      // (`newbot`), y otra no se junta con ella.
      const merged: SavedEntry = {
        ...e,
        size,
        same: size > 0 && first === e.orig ? 1 : 0,
        count: size === 0 ? e.count : this.lines.length,
      };
      return [...entries.slice(0, k), ...entries.slice(k + 1), merged];
    }
    return null;
  }

  /**
   * Las marcas de la fila `row + 1`, que se une a `row`: pasan a ella, corridas `by`. Con `J`, que quita `cut` blancos y
   * pone `sep`, una que estaba en esos blancos queda antes de `sep` (`mark_col_adjust` de Vim).
   */
  private joinMarks(row: number, by: number, cut = 0, sep = 0): void {
    this.moveMarks(([r, c]) => (r === row + 1 ? [row, c < cut ? by - sep : by + c - cut] : [r, c]));
  }

  /** Lo mismo que `joinMarks`, para lo que `gv` vuelve a seleccionar; las filas de más abajo suben una. */
  private joinVisual(row: number, by: number, cut: number, sep: number): void {
    const v = this.lastVisual;
    if (!v) return;
    if (this.visualBeforeChange === undefined) this.visualBeforeChange = v;
    const move = ([r, c]: Pos): Pos =>
      r === row + 1 ? [row, c < cut ? by - sep : by + c - cut] : r > row + 1 ? [r - 1, c] : [r, c];
    this.lastVisual = { ...v, start: move(v.start), end: move(v.end) };
  }

  /** Las marcas después de deshacer o rehacer: siguen a sus líneas y vuelven las que guardó el paso (`u_undoredo`). */
  private restoreMarks(before: string[], saved: Record<string, Pos> | undefined): void {
    const after = this.lines;
    let top = 0;
    while (top < before.length && top < after.length && before[top] === after[top]) top++;
    let end = before.length;
    const grown = after.length - before.length;
    while (end > top && end + grown > top && before[end - 1] === after[end - 1 + grown]) end--;
    const span: [Pos, Pos] = [[Math.min(top, after.length - 1), 0], [Math.min(after.length - 1, Math.max(top, end + grown - 1)), 0]];
    if (grown !== 0) this.moveMarks(([r, c]) => (r < top ? [r, c] : r < end ? null : [r + grown, c]), top);
    // Las de mayúscula siguen a su línea, pero deshacer no las devuelve a donde estaban.
    const lower = Object.entries(saved ?? {}).filter(([name]) => !/[A-Z]/.test(name));
    this.marks = { ...this.marks, ...Object.fromEntries(lower) };
    this.noteChange(...span);
  }

  // ── Cursor y movimientos ────────────────────────────────────────────────────

  private get last(): number {
    return this.lines.length - 1;
  }

  private lineLen(r: number = this.row): number {
    return this.lines[r].length;
  }

  /**
   * En visual por caracteres o por bloque, el cursor puede quedar sobre el salto de línea, como en Vim: `lll<C-v>l` en
   * «abcd» llega a la columna 4, y `5l<C-v>j` sobre «ab» queda en la 2.
   */
  private get byChars(): boolean {
    return this.mode === 'visual' || this.mode === 'visual-line' || this.mode === 'visual-block';
  }

  /** Escribiendo: en modo insertar o reemplazar (los dos son una inserción para deshacer, `.` y la cuenta). */
  private get inserting(): boolean {
    return this.mode === 'insert' || this.mode === 'replace';
  }

  private clampCursor(insert = this.inserting): void {
    this.row = Math.min(Math.max(0, this.row), this.last);
    // En visual por caracteres el cursor puede quedar sobre el salto de línea, como en Vim (con 'selection'
    // inclusive): la selección lo incluye y `d` une la línea con la siguiente.
    // Mientras corre el comando de un `<C-o>`, también: Vim lo deja después del final (`check_cursor_col` con
    // `restart_edit`), y ahí vuelve a escribir (`A<C-o>x` sigue escribiendo al final).
    const max = insert || this.byChars || this.restartEdit ? this.lineLen() : Math.max(0, this.lineLen() - 1);
    // Nunca entre las dos mitades de un emoji (las columnas van en UTF-16): Vim deja el cursor en su principio, también
    // cuando `$`, `j` o lo pegado lo dejarían en la segunda mitad (#207).
    // Tampoco sobre una marca combinante: va con el carácter de antes (`$` en `abc ❤️` queda sobre el ❤).
    this.col = clusterStart(this.lines[this.row], charStart(this.lines[this.row], Math.min(Math.max(0, this.col), max)));
  }

  /**
   * La columna del cursor llevada a la fila `r`, como la lleva Vim: en bytes, no en caracteres (con una ñ antes, cae en
   * otra letra).
   */
  private byteColIn(r: number): number {
    return colAtByte(this.lines[r] ?? '', byteLen(this.lines[this.row].slice(0, this.col)));
  }

  private setCursor([r, c]: Pos, keepWant = false): void {
    this.row = r;
    this.col = c;
    this.clampCursor();
    if (!keepWant) this.wantHere();
  }

  /**
   * La columna de la pantalla donde se ve el cursor (`w_virtcol` de Vim): es la que `j` y `k` buscan en otra línea. Sobre
   * un tab, el cursor se ve en su última columna; al escribir, o en visual con el cursor antes del ancla, en la primera.
   */
  private screenCol(): number {
    const end = !this.inserting && !(this.byChars && cmpPos(this.cursor, this.visualAnchor) <= 0);
    const line = this.lines[this.row];
    return screenAt(line, this.col, end && line[this.col] === '\t');
  }

  /** El carácter que se ve en la columna `screen` de la fila `r`; pasado el final, cuántas columnas más allá. */
  private colOrPast(r: number, screen: number): number {
    const line = this.lines[r];
    return colAtScreen(line, screen) + Math.max(0, screen - screenAt(line, line.length));
  }

  private colFor(r: number): number {
    const len = this.lineLen(r);
    return Math.min(colAtScreen(this.lines[r], this.want), this.byChars ? len : Math.max(0, len - 1));
  }

  private fnb(r: number = this.row): number {
    return firstNonBlank(this.lines[r]);
  }

  private fail(): void {
    this.failed = true;
  }

  private beep(): void {
    this.beeped = true;
    this.fail();
  }

  private moveBy(motion: string, arg: string | undefined, count: number | null): void {
    const res = this.evalMotion(motion, arg, count, false);
    if (!res) {
      // Vim deja la columna deseada en el final aunque `2$` falle en la última línea.
      if (motion === '$' || motion === 'g_') this.want = Infinity;
      else if (WANT_ON_FAIL.has(motion)) this.wantHere();
      this.fail();
      return;
    }
    const vertical = VERTICAL.has(motion);
    this.setCursor(res.pos, vertical);
    if (motion === '$' || (motion === 'g$' && (count ?? 1) > 1)) this.want = Infinity;
    // `<C-o>g$` pasa del último carácter: lo que se escriba va al final de la línea.
    else if (motion === 'g$' && this.restartEdit) this.want = this.screenCol() + 1;
    // `9|` en una línea corta recuerda la columna 9 para `j` y `k`.
    if (motion === '|') this.want = (count ?? 1) - 1;
    if (res.fail) this.fail();
  }

  /** `<BS>`, como `nv_left` de Vim con `whichwrap=b,s`: desde la columna 0 pasa al final de la línea de arriba. */
  private backAcrossLines(n: number, forOp: boolean): MotionResult | null {
    let [r, c] = this.cursor;
    let wrapped = false;
    for (let i = 0; i < n; i++) {
      if (c > 0) c -= widthBefore(this.lines[r], c);
      else if (r === 0) {
        if (i === 0) return null;
        break;
      } else {
        r--;
        // `d<BS>` y `c<BS>` se llevan el salto de línea, no el último carácter; en visual, el cursor queda sobre el salto.
        const len = this.lineLen(r);
        // Tras `<C-o>` también: lo que se escriba va al final de esa línea.
        const takesBreak = forOp && (this.opName === 'd' || this.opName === 'c');
        c = takesBreak || this.byChars || this.restartEdit ? len : charStart(this.lines[r], Math.max(0, len - 1));
        wrapped = takesBreak && len > 0;
      }
    }
    // De la columna 0 a la columna 0 son líneas enteras: así las guarda el registro.
    return { pos: [r, c], type: 'exclusive', exact: wrapped && (c > 0 || this.opName === 'c') };
  }

  /**
   * El espacio, como `nv_right` de Vim con `whichwrap=b,s`: desde el último carácter pasa a la línea de abajo. Con un
   * operador, el salto de línea cuenta como un carácter más (`d2<Space>` desde el último no lo toma, `d3<Space>` sí).
   */
  private forwardAcrossLines(n: number, forOp: boolean): MotionResult | null {
    let [r, c] = this.cursor;
    let inclusive = false;
    for (let i = 0; i < n; i++) {
      const line = this.lines[r];
      const next = afterCluster(line, c);
      if (this.byChars ? c < line.length : next < line.length) c = next;
      else if (r === this.last) {
        if (forOp && line !== '') inclusive = true;
        else if (i === 0) return null;
        break;
      } else if (forOp && !inclusive && c < line.length) inclusive = true;
      else {
        r++;
        c = 0;
        inclusive = false;
      }
    }
    return { pos: [r, c], type: inclusive ? 'inclusive' : 'exclusive' };
  }

  private evalMotion(motion: string, arg: string | undefined, count: number | null, forOp: boolean): MotionResult | null {
    const n = count ?? 1;
    const r = this.row;
    const c = this.col;
    const L = this.lines;
    switch (motion) {
      // `h` y `l` cuentan caracteres, no unidades UTF-16: un emoji se cruza de un paso, y `x`, `X`, `s`, `cl` y `yl` lo
      // toman entero (#207).
      case 'h':
      case 'Left':
        if (c === 0) return null;
        return { pos: [r, charsBefore(L[r], c, n)], type: 'exclusive' };
      case 'l':
      case 'Right': {
        const max = forOp || this.byChars ? this.lineLen() : clusterStart(L[r], charStart(L[r], Math.max(0, this.lineLen() - 1)));
        if (c >= max) return null;
        return { pos: [r, Math.min(max, charsAfter(L[r], c, n))], type: 'exclusive' };
      }
      case 'BS':
        return this.backAcrossLines(n, forOp);
      case ' ':
        return this.forwardAcrossLines(n, forOp);
      case 'j':
      case 'Down':
      case 'C-j':
      case '+':
      case 'CR': {
        if (r >= this.last) return null;
        const nr = Math.min(this.last, r + n);
        const col = motion === 'j' || motion === 'Down' || motion === 'C-j' ? this.colFor(nr) : this.fnb(nr);
        return { pos: [nr, col], type: 'linewise' };
      }
      case 'k':
      case 'Up':
      case '-': {
        if (r <= 0) return null;
        const nr = Math.max(0, r - n);
        const col = motion === '-' ? this.fnb(nr) : this.colFor(nr);
        return { pos: [nr, col], type: 'linewise' };
      }
      case 'w':
      case 'W': {
        // Como `fwd_word` de Vim: una vuelta que empieza en el último carácter del texto (con las marcas que lo siguen,
        // como el FE0F de ❤️) o en la última línea vacía falla, y sin operador el pitido corta la macro; el cursor queda
        // donde llegó. Una vuelta que se sale del texto a mitad de camino termina bien y no deja correr las que faltan:
        // `3W` desde la penúltima palabra no falla.
        const last = L[this.last];
        let p: Pos = [r, c];
        let ranOff = false;
        for (let i = 0; i < n; i++) {
          if (i > 0 && p[0] === this.last && last !== '' && p[1] >= last.length) break;
          ranOff = p[0] === this.last && afterCluster(last, p[1]) >= last.length;
          // Fuera de visual, el cursor vuelve al principio del último carácter (no a su FE0F), como `adjust_cursor`.
          if (ranOff) {
            p = forOp || this.byChars ? wordForward(L, p, motion === 'W') : [p[0], clusterStart(last, p[1])];
            break;
          }
          p = wordForward(L, p, motion === 'W');
        }
        if (cmpPos(p, [r, c]) === 0) return null;
        return { pos: p, type: 'exclusive', fail: ranOff && !forOp };
      }
      case 'b':
      case 'B': {
        let p: Pos = [r, c];
        for (let i = 0; i < n; i++) p = wordBackward(L, p, motion === 'B');
        if (cmpPos(p, [r, c]) === 0) return null;
        return { pos: p, type: 'exclusive' };
      }
      case 'e':
      case 'E': {
        let p: Pos = [r, c];
        for (let i = 0; i < n; i++) p = wordEnd(L, p, motion === 'E');
        // Sin más palabras, `wordEnd` llega al salto de línea final: `e` va al último carácter del buffer, o queda en
        // el salto de línea en visual, como Vim. Sin operador falla igual (corta la macro), aunque se haya movido;
        // con un operador no falla, y desde el último carácter toma ese.
        const ranOff = p[1] >= L[p[0]].length;
        if (forOp || !this.byChars) p = onChar(L, p);
        if (cmpPos(p, [r, c]) === 0 && !forOp) return null;
        return { pos: p, type: 'inclusive', fail: ranOff && !forOp };
      }
      case 'ge':
      case 'gE': {
        // Como `bckend_word` de Vim: llegar al principio del buffer buscando termina ahí, en [0, 0], sin fallar; una
        // vuelta que empieza en [0, 0] (porque ahí terminaba una palabra) falla. Si ya se había movido, el cursor queda
        // ahí y falla igual: corta la macro y cancela el operador.
        let p: Pos = [r, c];
        let stuck = false;
        for (let i = 0; i < n; i++) {
          if (cmpPos(p, [0, 0]) === 0) {
            stuck = true;
            break;
          }
          const q = wordEndBackward(L, p, motion === 'gE');
          if (q === null) {
            p = [0, 0];
            break;
          }
          p = q;
        }
        if (cmpPos(p, [r, c]) === 0) return null;
        return { pos: p, type: 'inclusive', fail: stuck };
      }
      case '0':
        return { pos: [r, 0], type: 'exclusive' };
      case '^':
        return { pos: [r, this.fnb()], type: 'exclusive' };
      case '$': {
        // Con cuenta, baja `n - 1` líneas: en la última no hay adónde, y Vim falla (`2$`).
        if (n > 1 && r >= this.last) return null;
        const nr = Math.min(this.last, r + n - 1);
        return { pos: [nr, charStart(L[nr], Math.max(0, this.lineLen(nr) - 1))], type: 'inclusive' };
      }
      case '|': {
        // La columna que se ve: un tab llega hasta el próximo múltiplo de 8 y un emoji ocupa dos.
        const max = this.byChars ? this.lineLen() : Math.max(0, this.lineLen() - 1);
        return { pos: [r, Math.min(max, colAtScreen(L[r], n - 1))], type: 'exclusive' };
      }
      case 'g_': {
        if (n > 1 && r >= this.last) return null;
        const nr = Math.min(this.last, r + n - 1);
        const m = /\S\s*$/.exec(L[nr]);
        return { pos: [nr, m ? charStart(L[nr], m.index) : 0], type: 'inclusive' };
      }
      // Las líneas de la pantalla: aquí ninguna se dobla, así que `gj` llega a lo mismo que `j`, pero por caracteres.
      case 'gj':
      case 'gDown':
      case 'gk':
      case 'gUp': {
        const to = motion === 'gj' || motion === 'gDown' ? r + n : r - n;
        const nr = Math.min(this.last, Math.max(0, to));
        // Si la cuenta se pasa, el cursor llega hasta donde hay, pero falla (`nv_screengo`): cancela el operador.
        return { pos: [nr, this.colFor(nr)], type: this.want === Infinity ? 'inclusive' : 'exclusive', fail: nr !== to };
      }
      case 'go': {
        // El byte `n` del buffer: cada letra acentuada cuenta dos, un emoji cuatro, y el salto de línea uno.
        let left = n - 1;
        let row = 0;
        while (row < this.last && left > byteLen(L[row])) left -= byteLen(L[row++]) + 1;
        let col = 0;
        for (const ch of L[row]) {
          left -= byteLen(ch);
          if (left < 0) break;
          col += ch.length;
        }
        this.setJump();
        return { pos: [row, this.byChars ? col : Math.min(col, charStart(L[row], Math.max(0, this.lineLen(row) - 1)))], type: 'exclusive' };
      }
      case 'gM': {
        // La mitad del texto de la línea, o el porcentaje que diga la cuenta, en columnas de la pantalla.
        const width = screenAt(L[r], this.lineLen());
        const max = this.byChars ? this.lineLen() : Math.max(0, this.lineLen() - 1);
        const at = Math.floor(count !== null && count <= 100 ? (width * count) / 100 : width / 2);
        return { pos: [r, Math.min(max, colAtScreen(L[r], at))], type: 'exclusive' };
      }
      case 'g0':
        return { pos: [r, 0], type: 'exclusive' };
      case 'g^':
        return { pos: [r, this.fnb()], type: 'exclusive' };
      case 'g$': {
        const nr = Math.min(this.last, r + n - 1);
        const end = this.byChars ? this.lineLen(nr) : charStart(L[nr], Math.max(0, this.lineLen(nr) - 1));
        return { pos: [nr, end], type: 'inclusive', fail: nr !== r + n - 1 };
      }
      case '_': {
        if (n > 1 && r >= this.last) return null;
        const nr = Math.min(this.last, r + n - 1);
        return { pos: [nr, this.fnb(nr)], type: 'linewise' };
      }
      case 'G': {
        this.setJump();
        const nr = count === null ? this.last : Math.min(this.last, Math.max(0, count - 1));
        return { pos: [nr, this.fnb(nr)], type: 'linewise' };
      }
      case 'gg': {
        this.setJump();
        const nr = count === null ? 0 : Math.min(this.last, Math.max(0, count - 1));
        return { pos: [nr, this.fnb(nr)], type: 'linewise' };
      }
      // La primera, la del medio y la última línea de la pantalla, que aquí es el texto entero. `M` no mira la cuenta.
      case 'H':
      case 'M':
      case 'L': {
        this.setJump();
        const nr = motion === 'M' ? Math.floor(this.last / 2) : motion === 'H' ? Math.min(this.last, n - 1) : Math.max(0, this.last - n + 1);
        return { pos: [nr, this.fnb(nr)], type: 'linewise' };
      }
      case 'f':
      case 'F':
      case 't':
      case 'T': {
        if (arg === undefined) return null;
        this.lastFind = { cmd: motion, ch: arg };
        return this.findChar(motion, arg, n, false);
      }
      case ';':
      case ',': {
        if (!this.lastFind) return null;
        const flip: Record<string, string> = { f: 'F', F: 'f', t: 'T', T: 't' };
        const cmd = motion === ';' ? this.lastFind.cmd : flip[this.lastFind.cmd];
        return this.findChar(cmd, this.lastFind.ch, n, true);
      }
      case '%': {
        // Con cuenta es otro movimiento (`nv_percent` de Vim): `50%` va a esa parte del archivo, por líneas.
        if (count !== null) {
          if (count > 100) return null;
          this.setJump();
          const nr = Math.min(this.last, Math.floor((count * L.length + 99) / 100) - 1);
          return { pos: [nr, this.fnb(nr)], type: 'linewise' };
        }
        const line = L[r];
        let i = c;
        while (i < line.length && !'()[]{}'.includes(line[i])) i++;
        if (i >= line.length) return null;
        const m = matchBracket(L, [r, i]);
        if (!m) return null;
        this.setJump();
        return { pos: m, type: 'inclusive' };
      }
      // Como `nv_bracket_block` de Vim: cada paso busca desde donde dejó el anterior, y si se acaban antes de la cuenta
      // vale el último que encontró. Solo falla si no hay ninguno. Es exclusivo: `d])` no borra el `)`.
      case '[(':
      case '[{':
      case '])':
      case ']}': {
        const [open, close] = motion[1] === '(' || motion[1] === ')' ? ['(', ')'] : ['{', '}'];
        let found: Pos | null = null;
        for (let i = 0; i < n; i++) {
          const q = unmatchedBracket(L, found ?? [r, c], open, close, motion[0] === '[');
          if (!q) break;
          found = q;
        }
        if (!found) return null;
        this.setJump();
        return { pos: found, type: 'exclusive' };
      }
      // Como `findpar` de Vim con `{` o `}`: `]]` y `[[` van a la próxima línea que empieza con `{`, y `][` y `[]` a la que
      // empieza con `}` (o con un salto de página o una macro de nroff de 'sections'). Si un paso llega al borde y todavía
      // queda cuenta, falla; si no, el último se queda en el borde. Sin operador (también en visual) el cursor va al
      // primer carácter que no es blanco; con uno es exclusivo y queda en la columna 0, salvo si `]]` llega a la
      // última línea, donde incluye su último carácter. `d]]` también para debajo de un `}` («imitate strange
      // Vi behaviour» en `nv_brackets`).
      case '[[':
      case ']]':
      case '[]':
      case '][': {
        const forward = motion[0] === ']';
        const what = motion[0] === motion[1] ? '{' : '}';
        const both = forOp && forward && what === '{';
        let row = r;
        for (let left = n; left > 0; left--) {
          for (let first = true; ; first = false) {
            if (!first && sectionStart(L[row], what, both)) break;
            const next = forward ? row + 1 : row - 1;
            if (next < 0 || next > this.last) {
              if (left > 1) return null;
              break;
            }
            row = next;
          }
        }
        this.setJump();
        if (!forOp) return { pos: [row, this.fnb(row)], type: 'exclusive' };
        // Debajo del `}`, que puede ser la última línea: Vim deja el cursor fuera del texto y lo vuelve a la columna 0
        // de la última, sin incluirla.
        if (both && L[row][0] === '}') {
          if (row === this.last) return { pos: [row, 0], type: 'exclusive' };
          row++;
        }
        if (row === this.last && what === '{' && forward && this.lineLen(row) > 0) {
          return { pos: [row, charStart(L[row], this.lineLen(row) - 1)], type: 'inclusive' };
        }
        return { pos: [row, 0], type: 'exclusive' };
      }
      // Como `findpar` de Vim: si un paso llega al borde del archivo y todavía queda cuenta, el movimiento falla
      // (`4}` con tres párrafos no se mueve, y `d4}` no borra nada). Solo el último paso puede quedarse en el borde.
      case '}': {
        let p: Pos = [r, c];
        for (let i = 0; i < n; i++) {
          const next = this.paragraphForward(p[0]);
          if (next === null && i < n - 1) return null;
          // Sin otro párrafo, `}` llega al final del buffer: con un operador, hasta el salto de línea; si no, al último
          // carácter, también en visual (`v}`, `V}` y `<C-v>}` no quedan sobre el salto, como en Vim).
          const end = this.lineLen(this.last);
          p = next === null ? [this.last, forOp ? end : Math.max(0, end - 1)] : [next, 0];
        }
        this.setJump();
        return { pos: p, type: 'exclusive' };
      }
      case '(':
      case ')': {
        const p = sentenceMotion(L, [r, c], motion === ')', n);
        if (!p) return null;
        this.setJump();
        return { pos: p, type: 'exclusive' };
      }
      case '{': {
        let p: Pos = [r, c];
        for (let i = 0; i < n; i++) {
          const next = this.paragraphBackward(p[0]);
          if (next === null && i < n - 1) return null;
          p = [next ?? 0, 0];
        }
        this.setJump();
        return { pos: p, type: 'exclusive' };
      }
      case '/':
      case '?': {
        if (arg === undefined) return null;
        return this.repeatSearch(motion === '/', n);
      }
      case 'n':
      case 'N': {
        // Sin una búsqueda anterior es E35.
        if (!this.lastSearch) {
          this.errored = true;
          return null;
        }
        const ahead = motion === 'n' ? this.lastSearch.forward : !this.lastSearch.forward;
        // Repetir la búsqueda deja su patrón como el de la última búsqueda (`RE_SEARCH`), también si era el de un `:s`.
        this.searchPattern = this.lastSearch.pattern;
        this.searchWrapped = false;
        const to = this.repeatSearch(ahead, n);
        // Con un desplazamiento que topa con el borde del texto se quedaría en el lugar: `nv_next` busca una más allá,
        // salvo con uno de líneas.
        return to && to.type !== 'linewise' && !this.searchWrapped && cmpPos(to.pos, this.cursor) === 0 ? this.repeatSearch(ahead, n + 1) : to;
      }
      case '*':
      case '#':
      case 'g*':
      case 'g#': {
        // Como `nv_ident` de Vim: busca la palabra bajo el cursor o la siguiente de la línea y, si no hay, la puntuación.
        // `*` y `#` la buscan entera (`\<` y `\>`), salvo la puntuación. `g*` y `g#`, también dentro de otra palabra.
        const ident = identUnderCursor(L[r], c);
        // Sin nada que buscar es E348.
        if (!ident) {
          this.errored = true;
          return null;
        }
        const whole = ident.keyword && motion.length === 1;
        const forward = motion.endsWith('*');
        const pattern = `${whole ? '\\<' : ''}${escapeVimLiteral(L[r].slice(ident.start, ident.end))}${whole ? '\\>' : ''}`;
        this.lastSearch = { pattern, forward };
        this.searchPattern = pattern;
        this.remember('\0' + pattern);
        this.setJump();
        const p = this.searchFrom(pattern, forward, n, [r, ident.start]);
        return p ? { pos: p, type: 'exclusive' } : null;
      }
      case '`':
      case "'": {
        const m = arg !== undefined ? this.markPos(arg) : null;
        // Una marca que no está (E20) o que quedó después de la última línea (E19).
        if (!m || m[0] > this.last) {
          this.errored = true;
          return null;
        }
        this.setJump();
        if (motion === "'") return { pos: [m[0], this.fnb(m[0])], type: 'linewise' };
        // Una marca que quedó después del final (se acortó la línea) cae en el último carácter (`check_cursor` de Vim);
        // en visual puede quedar sobre el salto de línea.
        const len = this.lineLen(m[0]);
        const past = m[1] >= len && !this.mode.startsWith('visual');
        return { pos: [m[0], past ? charsBefore(this.lines[m[0]], len, 1) : Math.min(m[1], len)], type: 'exclusive' };
      }
    }
    return null;
  }

  private findChar(cmd: string, ch: string, n: number, repeat: boolean): MotionResult | null {
    const line = this.lines[this.row];
    let col = this.col;
    for (let i = 0; i < n; i++) {
      const again = i > 0 || repeat;
      // Los pasos son de caracteres: un emoji, buscado o saltado, cuenta uno (#207).
      const steps = (cmd === 't' || cmd === 'T') && again ? 2 : 1;
      if (cmd === 'f' || cmd === 't') {
        const idx = line.indexOf(ch, charsAfter(line, col, steps));
        if (idx < 0) return null;
        col = cmd === 't' ? charsBefore(line, idx, 1) : idx;
      } else {
        // Sin `steps` caracteres antes del cursor no hay dónde buscar (sin recorrer la línea desde el principio).
        if (col === 0 || (steps === 2 && charsBefore(line, col, 1) === 0)) return null;
        const idx = line.lastIndexOf(ch, charsBefore(line, col, steps));
        if (idx < 0) return null;
        col = cmd === 'T' ? idx + ch.length : idx;
      }
    }
    return { pos: [this.row, col], type: cmd === 'f' || cmd === 't' ? 'inclusive' : 'exclusive' };
  }

  /**
   * La línea en blanco que cierra el párrafo desde `r` hacia abajo, o `null` si se llega al final del archivo sin
   * pasar por una línea con texto y luego una en blanco (el borde, en `findpar` de Vim).
   */
  private paragraphForward(r: number): number | null {
    let i = r;
    while (i < this.last && this.lines[i] === '') i++;
    const passedText = this.lines[i] !== '';
    while (i < this.last && this.lines[i] !== '') i++;
    return passedText && this.lines[i] === '' && i !== r ? i : null;
  }

  /** Como `paragraphForward`, hacia arriba: la línea en blanco que abre el párrafo, o `null` en el borde. */
  private paragraphBackward(r: number): number | null {
    let i = r;
    while (i > 0 && this.lines[i] === '') i--;
    const passedText = this.lines[i] !== '';
    while (i > 0 && this.lines[i] !== '') i--;
    return passedText && this.lines[i] === '' && i !== r ? i : null;
  }

  /**
   * `gn` y `gN`: la próxima coincidencia de la última búsqueda, seleccionada (`current_search` de Vim). Con una
   * selección, la agranda; sin coincidencias, o sin búsqueda, falla y no mueve nada.
   */
  private matchSelection(forward: boolean, n: number, anchor: Pos | null): { anchor: Pos; cursor: Pos } | null {
    if (!this.lastSearch) {
      this.message = 'No hay una búsqueda anterior';
      return null;
    }
    const sel = currentSearch(this.lines, matchSpans(this.lines, this.lastSearch.pattern), this.cursor, anchor, forward, n);
    if (!sel) this.message = `Patrón no encontrado: ${this.lastSearch.pattern}`;
    return sel;
  }

  /**
   * La coincidencia número `n` desde `from`, dando la vuelta al buffer. Con `ends` (el desplazamiento `e`), cuenta dónde
   * está la última letra de cada una (`searchit` de Vim con `SEARCH_END`), que para una vacía es la anterior a ella.
   */
  private searchFrom(pattern: string, forward: boolean, n: number, from: Pos = this.cursor, ends?: { key: Pos; pos: Pos }[]): Pos | null {
    const spans = matchSpans(this.lines, pattern);
    const matches = spans.map(({ r, s }): Pos => [r, s]);
    if (matches.length === 0) {
      this.message = `Patrón no encontrado: ${pattern}`;
      this.errored = true;
      this.fail();
      return null;
    }
    // Lo que se encuentra después de la última letra (`/$`) cuenta como en ella, donde queda el cursor: si no, `n` no saldría de ahí.
    const starts = matches.map(([r, c]): Pos => (c > 0 && c === this.lines[r].length ? [r, c - widthBefore(this.lines[r], c)] : [r, c]));
    let p = from;
    for (let i = 0; i < n; i++) {
      // Hacia atrás, desde la columna 0 no mira esa línea.
      const at = ends && (!forward || i === 0) ? ends.map(({ key }) => key) : forward ? starts : matches;
      const next = forward ? at.findIndex((m, j) => cmpPos(m, p) > 0 && spans[j].raw >= p[0]) : at.findLastIndex((m, j) => cmpPos(m, p) < 0 && (p[1] > 0 || spans[j].raw < p[0]));
      if (next < 0) this.searchWrapped = true;
      const k = next >= 0 ? next : forward ? 0 : matches.length - 1;
      p = ends ? ends[k].pos : matches[k];
    }
    return p;
  }

  /**
   * Lee lo que se escribió después de `/` o `?`: el patrón (vacío, el de la última búsqueda) y su desplazamiento, como
   * `do_search` de Vim. Sin escribir nada (`/<CR>`) queda también el desplazamiento de antes; `//<CR>` lo quita. Dice si
   * hay algo que buscar.
   */
  private readSearch(kind: string, body: string): boolean {
    const forward = kind === '/';
    this.searchTail = null;
    if (body === '') {
      if (this.lastSearch) {
        this.lastSearch = { ...this.lastSearch, forward };
        this.searchPattern = this.lastSearch.pattern;
      }
      return this.lastSearch !== null;
    }
    const read = readPattern(body, 0, kind);
    const pattern = read.pattern || this.lastSearch?.pattern;
    if (!pattern) return false;
    const [, where, sign, digits, tail] = /^([esb]?)([+-]?)(\d*)(.*)$/s.exec(body.slice(read.next))!;
    const by = (sign === '-' ? -1 : 1) * (digits ? Number(digits) : sign ? 1 : 0);
    this.lastSearch = { pattern, forward, offset: { line: !where && (sign !== '' || digits !== ''), end: where === 'e', by } };
    this.searchPattern = pattern;
    if (tail[0] === ';') this.searchTail = tail.slice(1);
    return true;
  }

  /** Corre la última búsqueda con su desplazamiento, y las que la siguen después de un `;`. Falla si no encuentra. */
  private repeatSearch(forward: boolean, n: number): MotionResult | null {
    let to = this.searchWithOffset(this.cursor, forward, n);
    let inclusive = to?.type === 'inclusive';
    while (to && this.searchTail !== null) {
      const tail: string = this.searchTail;
      if (!/^[/?]/.test(tail)) {
        this.message = 'Después de `;` va otra búsqueda, con / o ?';
        this.fail();
        to = null;
        break;
      }
      this.readSearch(tail[0], tail.slice(1));
      // `n` sigue en la dirección de la primera.
      this.lastSearch!.forward = forward;
      to = this.searchWithOffset(to.pos, tail[0] === '/', n);
      // Un `e` en cualquiera de ellas incluye la última letra para el operador.
      inclusive ||= to?.type === 'inclusive';
    }
    this.searchTail = null;
    if (!to) return null;
    this.setJump();
    if (inclusive && to.type === 'exclusive') to = { ...to, type: 'inclusive' };
    // Después de la última letra (`/$`) solo se queda en Visual, que ahí toma el salto de línea, o tras `<C-o>`: `d/$` deja la última.
    const [r, c] = to.pos;
    const line = this.lines[r];
    return c > 0 && c >= line.length && !this.restartEdit && !this.mode.startsWith('visual') ? { ...to, pos: [r, line.length - widthBefore(line, line.length)] } : to;
  }

  /**
   * Una búsqueda con su desplazamiento: `e` cuenta desde el final de lo encontrado (e incluye esa letra en un operador),
   * `s` o `b` desde el principio, y un número solo son líneas, que un operador toma enteras.
   */
  private searchWithOffset(from: Pos, forward: boolean, n: number): MotionResult | null {
    const { pattern, offset } = this.lastSearch!;
    if (!offset) {
      const pos = this.searchFrom(pattern, forward, n, from);
      return pos && { pos, type: 'exclusive' };
    }
    const { line, end, by } = offset;
    const ends = matchSpans(this.lines, pattern).map((m) => {
      const key: Pos = [m.er, m.e > 0 ? m.e - widthBefore(this.lines[m.er], m.e) : -1];
      return { key, pos: lastOf(this.lines, m) };
    });
    let start = from;
    // Vim descuenta el desplazamiento antes de buscar, para que `n` no se quede en la misma coincidencia.
    if (!line && by !== 0) {
      const back = this.charsAway(from, -by);
      start = back.whole ? back.pos : by > 0 ? [-1, 0] : [this.lines.length, 0];
    }
    const found = this.searchFrom(pattern, forward, n, start, end ? ends : undefined);
    if (!found) return null;
    if (line) return { pos: [Math.min(this.last, Math.max(0, found[0] + by)), 0], type: 'linewise' };
    return { pos: this.charsAway(found, by).pos, type: end ? 'inclusive' : 'exclusive' };
  }

  /** `n` caracteres más allá (o más acá), pasando de una línea a otra, y si alcanzó el texto (`incl` y `decl` de Vim). */
  private charsAway(from: Pos, n: number): { pos: Pos; whole: boolean } {
    let [r, c] = from;
    for (let i = Math.abs(n); i > 0; i--) {
      const line = this.lines[r];
      if (n > 0) {
        if (afterCluster(line, c) < line.length) c = afterCluster(line, c);
        else if (r < this.last) [r, c] = [r + 1, 0];
        // Al final del texto queda después de la última letra: ahí parte lo que siga a un `;`.
        else return { pos: [r, line.length], whole: false };
      } else if (c > 0) c -= widthBefore(line, c);
      else if (r > 0) {
        r -= 1;
        const prev = this.lines[r];
        c = Math.max(0, prev.length - (prev ? widthBefore(prev, prev.length) : 0));
      } else return { pos: [r, c], whole: false };
    }
    return { pos: [r, c], whole: true };
  }

  // ── Operadores ──────────────────────────────────────────────────────────────

  private execOperator(p: Parsed): void {
    if ((p.motion === '/' || p.motion === '?') && p.arg === undefined) {
      this.searchOp = p;
      this.openCmdline(p.motion, 'normal');
      return;
    }
    const op = p.op!;
    if (op === '=') {
      this.message = REINDENT_PENDING;
      this.fail();
      return;
    }
    const total = p.count === null && p.opCount === null ? null : (p.count ?? 1) * (p.opCount ?? 1);
    let range: OpRange | null = null;
    if (p.double) {
      // Como `cursor_down` de Vim: con una cuenta de más de 1 en la última línea falla sin tocar nada (#197); desde
      // otra línea, la cuenta que se pasa del final llega hasta el final.
      range = this.countLines(total ?? 1);
    } else if (p.textObj) {
      this.objectFailedAt = null;
      range = this.textObject(p.textObj.around, p.textObj.ch, total ?? 1);
      if (!range && this.objectFailedAt) this.setCursor(this.objectFailedAt);
    } else if (p.motion) {
      range = this.motionRange(op, p.motion, p.arg, total);
    }
    if (!range) {
      this.fail();
      return;
    }
    // Un movimiento que no se movió (`d<C-v>0` en la columna 0) no borra nada, como sin `<C-v>`: Vim (`oap->empty`) no
    // lo vuelve bloque para `d` ni para `c`, que entra a insertar sin borrar.
    const empty = range.type === 'exclusive' && cmpPos(range.start, range.end) === 0 && !p.double && !p.textObj;
    if (p.force === 'C-v' && !range.visual) {
      if (!(empty && (op === 'd' || op === 'c'))) return this.forcedBlock(p, op, range);
      // Aunque no borre nada, el bloque de un carácter queda como la última selección, para `gv`.
      if (!this.repeatingVisual && !this.keepVisual) this.lastVisual = { start: this.cursor, end: this.cursor, mode: 'visual-block', want: this.want };
    }
    // La coincidencia de `gn` es una selección visual: una `v` o una `V` forzada no la cambia, como en Vim.
    if (p.force && p.force !== 'C-v' && !range.visual) range = { ...this.forced(range, p.force, p.double === true, /["'`]/.test(p.textObj?.ch ?? '')), forced: true };
    // Como `oap->start` de Vim: lo primero entre el cursor y donde lo deja el movimiento. Los dobles (`dd`, `>>`…)
    // lo dejan en el primer carácter no blanco de su última línea.
    const after: Pos = p.double ? [range.end[0], this.fnb(range.end[0])] : range.end;
    const from: Pos = p.double ? this.cursor : range.start;
    const opStart = cmpPos(from, after) <= 0 ? from : after;
    this.opStart = opStart;
    if (WRITES_REGISTER.has(op) && readOnlyReg(p.reg) && !emptyRange(range)) {
      return this.refuseOperator(op, p.reg, op === 'y' && (p.double || p.motion === '_') ? this.cursor : opStart);
    }
    if (p.motion && REG_ONE_MOTIONS.has(p.motion)) range.regOne = true;
    this.applyOperator(op, range, p.reg);
    // `y` y los de mayúsculas dejan el cursor donde empezó el rango: `y'a` y `ygg`, donde llegó el movimiento si es
    // antes; `guu`, en el primer no blanco de la línea o, con un conteo, donde estaba. `y_` y `yy` no lo mueven.
    if (op === 'y' && !p.double && p.motion !== '_') this.setCursor(opStart);
    else if (op === 'y' && p.force === 'v') this.setCursor(from);
    if (op === 'gu' || op === 'gU' || op === 'g~' || op === 'g?') this.setCursor(opStart);
  }

  /**
   * Un operador con `<C-v>` (o `<C-q>`) antes del movimiento (`o_CTRL-V`), como `do_pending_operator` de Vim: el
   * movimiento se hace y el operador toma el bloque visual que va de donde estaba el cursor (el principio del objeto,
   * con un objeto de texto) a donde quedó, incluido. Así `d<C-v>j` borra una columna de dos líneas. Tras `$`, el bloque
   * llega al final de cada línea, y tras `g_` también (Vim deja la columna deseada en `MAXCOL`). Como el bloque visual, cambia `gv`, `'<` y `'>`; pero `.` repite el operador con el
   * movimiento desde el cursor, no el mismo bloque.
   */
  private forcedBlock(p: Parsed, op: string, range: OpRange): void {
    let anchor: Pos = this.cursor;
    let target: Pos = range.end;
    let keepWant = p.motion !== undefined && VERTICAL.has(p.motion);
    if (p.double || p.motion === '_') {
      // `nv_lineop` (`dd`, `d_`): baja las líneas de la cuenta; `y` llega a la columna deseada de la pantalla
      // (`coladvance`), los demás van al primer no blanco.
      const row = range.end[0];
      target = op === 'y' ? [row, colAtScreen(this.lines[row], this.want)] : [row, this.fnb(row)];
      keepWant = op === 'y';
    } else if (p.textObj) {
      anchor = range.start;
      // `a"` y `2i"` dejan el cursor en lo que sigue, salvo al final de la línea (`current_quote` los hace exclusivos).
      const [r, c] = range.end;
      if (/["'`]/.test(p.textObj.ch) && range.type !== 'exclusive' && c + 1 < this.lineLen(r)) target = [r, c + 1];
    }
    // Un movimiento que termina pasado el final (`}` en la última línea, `yW` en la última palabra) deja el cursor sobre
    // el último carácter, que el bloque toma.
    const len = this.lineLen(target[0]);
    if (len > 0 && target[1] >= len) target = [target[0], charStart(this.lines[target[0]], len - 1)];
    this.mode = 'visual-block';
    this.visualAnchor = anchor;
    this.row = target[0];
    this.col = target[1];
    if (!keepWant) this.want = p.motion === '$' || p.motion === 'g_' ? Infinity : this.screenCol();
    const prev = this.lastChange;
    if (op === '>' || op === '<') this.blockShift(op, 1);
    else this.blockOperator(BLOCK_OPS[op] ?? op, p.reg);
    // El bloque ya dejó su paso de deshacer; `execNormal` solo cambia lo que repite `.`.
    this.forcedBlockDone = { changed: this.lastChange !== prev };
  }

  /** El rango de un movimiento con `v` o `V` antes (`o_v`, `o_V`). */
  private forced(range: OpRange, force: 'v' | 'V', double: boolean, quotes: boolean): OpRange {
    if (force === 'V') return { ...range, type: 'linewise' };
    if (double) {
      const end: Pos = [range.end[0], this.fnb(range.end[0])];
      return { start: this.cursor, end, type: 'exclusive' };
    }
    if (range.type !== 'exclusive') {
      const [r, c] = range.end;
      // `a"` es exclusivo hasta lo que sigue, salvo al final de la línea.
      if (quotes && c + 1 < this.lineLen(r)) return { ...range, end: [r, c + 1] };
      return { ...range, type: 'exclusive', exact: false };
    }
    // Uno que llegó al final de la línea (`dw` en la última palabra, `dl` en el último carácter) ya era inclusivo hasta
    // su último carácter (`adjust_cursor` de Vim), así que pasa a ser exclusivo.
    const [r, c] = range.end;
    const len = this.lineLen(r);
    if (len > 0 && c >= len) return { ...range, end: [r, charStart(this.lines[r], len - 1)], exact: false };
    return { ...range, type: 'inclusive' };
  }

  /** Las `n` líneas desde el cursor para un doble (`dd`, `cc`, `S`, `Y`…), o `null` si Vim falla: una cuenta de más de 1
   *  en la última línea (`cursor_down`). Desde otra línea, la cuenta que se pasa del final llega hasta el final. */
  private countLines(n: number): OpRange | null {
    if (n > 1 && this.row === this.last) return null;
    return { start: [this.row, 0], end: [Math.min(this.last, this.row + n - 1), 0], type: 'linewise' };
  }

  private motionRange(op: string, motion: string, arg: string | undefined, count: number | null): OpRange | null {
    const start: Pos = [this.row, this.col];
    // `dgn`, `cgn`: el operador toma la coincidencia como una selección visual, y `.` vuelve a buscar la siguiente.
    if (motion === 'gn' || motion === 'gN') {
      const sel = this.matchSelection(motion === 'gn', count ?? 1, null);
      if (!sel) return null;
      // Como en Vim, la coincidencia queda como la última selección: `gv` la vuelve a tomar.
      this.lastVisual = { start: sel.anchor, end: sel.cursor, mode: 'visual', want: this.want };
      const [a, b] = this.ordered(sel.anchor, sel.cursor);
      return { start: a, end: b, type: 'inclusive', exact: true, visual: true, match: true };
    }
    const big = motion === 'W';
    // `cw` sobre una palabra cambia hasta el final de la palabra, sin el blanco que sigue (como `ce`).
    if (op === 'c' && (motion === 'w' || motion === 'W') && classAtCol(this.lines[this.row], this.col, big) !== 0) {
      let p = wordEnd(this.lines, start, big, true);
      for (let i = 1; i < (count ?? 1); i++) p = wordEnd(this.lines, p, big);
      return { start, end: onChar(this.lines, p), type: 'inclusive' };
    }
    this.opName = op;
    const res = this.evalMotion(motion, arg, count, true);
    // `h` en la columna 0, `l` en una línea vacía y `w` al final del buffer no cancelan ningún operador: Vim (`nv_left`,
    // `nv_right`, `nv_wordcmd`) solo pita, o ni eso, y el operador corre sobre un rango vacío. `cw` en la última línea
    // vacía entra a insertar, `dh` no corta la macro, `yw` deja el registro vacío, `guh` deja su paso de deshacer y
    // `<h` corre la línea (#201).
    if (!res && EMPTY_OK.has(motion)) return { start, end: start, type: 'exclusive' };
    // `d2$` y `d2g_` que fallan en la última línea dejan igual la columna deseada en el final.
    if (!res && (motion === '$' || motion === 'g_')) this.want = Infinity;
    else if (!res && WANT_ON_FAIL.has(motion)) this.wantHere();
    if (!res) return null;
    // Un movimiento que se movió pero falló (`3ge` que llega a [0, 0] antes de tiempo) deja el cursor donde llegó y
    // cancela el operador, como `clearopbeep` en Vim.
    if (res.fail) {
      this.setCursor(res.pos, VERTICAL.has(motion));
      if (motion === 'g$') this.want = Infinity;
      return null;
    }
    // Con un operador, el último salto de `w` no pasa a la línea siguiente (`fwd_word` de Vim con `eol`): `dw` sobre la
    // última palabra de una línea no se lleva el salto de línea, y `d2w` sí cruza con el primero. Desde una línea
    // vacía, el salto termina al principio de la siguiente, y el ajuste de los exclusivos borra la línea entera.
    if ((motion === 'w' || motion === 'W') && res.pos[0] > start[0]) {
      const n = count ?? 1;
      const prev = n > 1 ? this.evalMotion(motion, arg, n - 1, true)?.pos : start;
      if (prev && res.pos[0] > prev[0]) {
        const er = prev[0];
        if (this.lineLen(er) === 0) return { start, end: [er + 1, 0], type: 'exclusive' };
        return { start, end: [er, this.lineLen(er)], type: 'exclusive', exact: true };
      }
    }
    return { start, end: res.pos, type: res.type, ...(res.exact ? { exact: true } : {}) };
  }

  /** El rango de un objeto de texto; con cuenta, como Vim: más palabras, más párrafos, el paréntesis de afuera. */
  private textObject(around: boolean, ch: string, count = 1): OpRange | null {
    const L = this.lines;
    const r = this.row;
    if (ch === 'w' || ch === 'W') {
      const obj = wordObjectCount(L, [r, this.col], ch === 'W', around, count);
      if ('failedAt' in obj) {
        this.objectFailedAt = obj.failedAt;
        return null;
      }
      // Si termina pasado un salto de línea, se ajusta como un movimiento exclusivo (`exact` falso).
      return { start: obj.start, end: obj.end, type: obj.inclusive ? 'inclusive' : 'exclusive', exact: obj.inclusive };
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      const q = quotePair(L[r], this.col, ch);
      if (!q) return null;
      const [s, e] = q;
      // `2i"`: con las comillas, pero sin los blancos de `a"`.
      if (!around && count >= 2) return { start: [r, s], end: [r, e], type: 'inclusive', exact: true };
      if (!around) return { start: [r, s + 1], end: [r, e], type: 'exclusive', exact: true };
      let a = s;
      let b = e;
      const line = L[r];
      if (b + 1 < line.length && /\s/.test(line[b + 1])) {
        while (b + 1 < line.length && /\s/.test(line[b + 1])) b++;
      } else {
        while (a > 0 && /\s/.test(line[a - 1])) a--;
      }
      return { start: [r, a], end: [r, b], type: 'inclusive', exact: true };
    }
    if (ch === 'p') return this.paragraphObject(around, count);
    if (ch === 't') {
      this.setJump();
      const tag = tagBlock(L, null, [r, this.col], around, count);
      if (!tag) return null;
      const { start, end } = tag;
      // Nada entre las etiquetas: un rango vacío. Y si lo de adentro termina en un salto de línea, también se lo lleva.
      if (cmpPos(end, start) < 0) return { start, end: start, type: 'exclusive', exact: true };
      if (end[1] >= this.lineLen(end[0]) && end[0] < this.last) return { start, end: [end[0] + 1, 0], type: 'exclusive', exact: true };
      return { start, end, type: 'inclusive', exact: true };
    }
    if (ch === 's') {
      const span = sentenceObject(L, null, [r, this.col], around, count);
      for (const p of span.jumps) this.setJump(p);
      const end = afterSentence(L, span.cursor);
      // Toma también el salto de línea que sigue, si lo hay, y se ajusta como un movimiento exclusivo.
      return end ? { start: span.anchor, end, type: 'exclusive' } : { start: span.anchor, end: span.cursor, type: 'inclusive' };
    }
    const pair = bracketPair(ch);
    if (!pair) return null;
    // Con una selección visual de más de un carácter, Vim (`current_block`) busca desde su extremo de arriba, sin
    // contar lo que está ahí.
    const sel = this.selection;
    const lo = sel && !sel.linewise && cmpPos(sel.start, sel.end) !== 0 ? sel.start : null;
    const from: Pos = lo ?? [r, Math.min(this.col, Math.max(0, this.lineLen() - 1))];
    const found = enclosingPair(L, from, pair[0], pair[1], count, lo !== null);
    if (!found) return null;
    const [open, close] = found;
    if (around) return { start: open, end: close, type: 'inclusive', exact: true };
    let inner = this.innerBlock(open, close);
    if (!sel || !lo) return inner;
    // Si lo de adentro no es más grande que la selección, Vim toma lo de adentro del par de afuera.
    const decl = (p: Pos): Pos => (p[1] > 0 ? [p[0], p[1] - 1] : p[0] > 0 ? [p[0] - 1, Math.max(0, this.lineLen(p[0] - 1) - 1)] : p);
    const e = inner.type === 'exclusive' ? decl(inner.end) : inner.end;
    if (cmpPos(inner.start, lo) >= 0 && cmpPos(sel.end, e) >= 0 && cmpPos(inner.start, inner.end) !== 0) {
      const p = decl(lo);
      // Solo hacia atrás (`findmatch`): si nada encierra, Vim falla y la selección queda como estaba.
      const outer = enclosingPair(L, p, pair[0], pair[1], 1, true, false);
      if (!outer) return null;
      inner = this.innerBlock(outer[0], outer[1]);
    }
    return inner;
  }

  /**
   * Lo de adentro de un par, como `current_block` de Vim: empieza después de la apertura (al principio de la línea
   * siguiente si la apertura la termina) y termina antes del cierre, sin la sangría que lo precede. Si el cierre
   * está al principio de su línea o detrás de pura sangría (`sol`), el rango es exclusivo hasta el comienzo de la
   * línea siguiente al último carácter y se ajusta como un movimiento exclusivo: `di(` deja `f(\n)` si el `)` está
   * solo, y `f(\n)` con lo que siga al `)` si no lo está. Sin nada adentro, el rango queda vacío en la apertura.
   */
  private innerBlock(open: Pos, close: Pos): OpRange {
    const L = this.lines;
    const len = (r: number) => L[r].length;
    // `incl`: un carácter más, saltando el fin de una línea que no está vacía.
    let start: Pos = [open[0], open[1] + 1];
    if (start[1] >= len(start[0]) && start[0] < this.last) start = [start[0] + 1, 0];
    // `decl`: un carácter menos, también desde el comienzo de una línea al último de la anterior. Verdadero solo si
    // no hay antes o si cayó en una línea vacía (el `!= 0` de Vim, que corta ahí la vuelta por la sangría).
    const decl = (p: Pos): [Pos, boolean] => {
      if (p[1] > 0) return [[p[0], p[1] - 1], false];
      if (p[0] === 0) return [p, true];
      const r = p[0] - 1;
      return [[r, Math.max(0, len(r) - 1)], len(r) === 0];
    };
    const indent = (r: number) => /^[ \t]*/.exec(L[r])![0].length;
    let sol = close[1] === 0;
    let [end] = decl(close);
    while (end[1] + 1 <= indent(end[0])) {
      sol = true;
      const [p, crossed] = decl(end);
      end = p;
      if (crossed) break;
    }
    if (sol) {
      // `incl` desde el fin: el rango llega al comienzo de la línea siguiente y el ajuste de los exclusivos decide.
      const next: Pos = end[1] + 1 < len(end[0]) ? [end[0], end[1] + 1] : end[0] < this.last ? [end[0] + 1, 0] : [end[0], len(end[0])];
      return { start, end: next, type: 'exclusive', close };
    }
    if (cmpPos(start, end) <= 0) return { start, end, type: 'inclusive', exact: true };
    return { start, end: start, type: 'exclusive', exact: true };
  }

  /** `ip` y `ap` con varias filas elegidas, como `current_par` de Vim: el cursor sigue hacia donde va, párrafo a párrafo. */
  private extendParagraph(around: boolean, count: number): void {
    const dir = this.row < this.visualAnchor[0] ? -1 : 1;
    const edge = dir < 0 ? 0 : this.last;
    const blank = (r: number) => /^\s*$/.test(this.lines[r]);
    let row = this.row;
    for (let i = 0; i < count; i++) {
      if (row === edge) {
        this.fail();
        break;
      }
      for (let part = 0; part < (around ? 2 : 1) && row !== edge; part++) {
        row += dir;
        while (row !== edge && blank(row + dir) === blank(row)) row += dir;
      }
    }
    this.setCursor([row, 0]);
  }

  /**
   * `ip` y `ap`, como `current_par` de Vim: con `ip` cuentan por uno cada párrafo y cada tramo de líneas en blanco;
   * con `ap`, cada párrafo con las líneas en blanco que lo siguen (si no hay, las de antes).
   */
  private paragraphObject(around: boolean, count: number): OpRange | null {
    const blank = (i: number) => this.lines[i].trim() === '';
    const last = this.last;
    let start = this.row;
    const whiteInFront = blank(start);
    while (start > 0 && (whiteInFront ? blank(start - 1) : !blank(start - 1))) start--;
    let end = start;
    while (end <= last && blank(end)) end++;
    end--;
    let i = count;
    if (!around && whiteInFront) i--;
    while (i-- > 0) {
      if (end === last) return null;
      const doWhite = !around && blank(end + 1);
      if (around || !doWhite) {
        end++;
        while (end < last && !blank(end + 1)) end++;
      }
      if (i === 0 && whiteInFront && around) break;
      if (around || doWhite) while (end < last && blank(end + 1)) end++;
    }
    if (!whiteInFront && !blank(end) && around) while (start > 0 && blank(start - 1)) start--;
    return { start: [start, 0], end: [end, 0], type: 'linewise', exact: true };
  }

  /** Aplica un operador sobre un rango y anota lo que cambió. Devuelve false si no hizo nada. */
  private applyOperator(op: string, range: OpRange, reg: string | null): boolean {
    this.opSpan = null;
    const same = [...this.lines];
    const done = this.runOperator(op, range, reg);
    if (this.opSpan) {
      const [from, to] = this.opSpan as [Pos, Pos];
      // `"_y` no mueve `'[` ni `']`: `op_yank` de Vim sale antes, con el agujero negro no hay nada que copiar.
      if (op === 'y') {
        if (regName(reg) !== '_') this.span = [from, to];
      } else if (op === 'd' || op === 'c') this.noteChange(from, from, range.type !== 'linewise' && from[0] !== to[0] ? [from[0] + 1, 0] : from);
      else if (op !== '<' && sameLines(same, this.lines)) this.span = [from, to];
      else this.noteChange(from, to, from[0] !== to[0] ? [from[0], 0] : from);
    }
    return done;
  }

  private runOperator(op: string, range: OpRange, reg: string | null): boolean {
    let { start, end, type } = range;
    let linewise = type === 'linewise';
    let r1 = Math.min(start[0], end[0]);
    let r2 = Math.max(start[0], end[0]);
    let endEx: Pos = end;

    if (!linewise) {
      if (cmpPos(end, start) < 0) [start, end] = [end, start];
      if (type === 'inclusive') {
        // Hasta después del carácter entero: un emoji al final del rango no se parte (`d$`, `de`, `v…d`).
        endEx = [end[0], Math.min(this.lineLen(end[0]), afterCluster(this.lines[end[0]], end[1]))];
        // Una selección visual que termina en el salto de línea (después de `$`, o en una línea vacía) lo incluye,
        // salvo en la última línea, que no tiene salto que tomar.
        if (range.visual && end[1] >= this.lineLen(end[0]) && end[0] < this.last) endEx = [end[0] + 1, 0];
      } else {
        endEx = end;
        // Exclusivo que termina en la columna 0 de otra línea: termina al final de la anterior, y si
        // empezaba en el primer carácter no blanco, pasa a ser por líneas (así `d}` borra el párrafo entero).
        if (!range.exact && endEx[1] === 0 && endEx[0] > start[0]) {
          endEx = [endEx[0] - 1, this.lineLen(endEx[0] - 1)];
          // Solo espacios y tabs antes del inicio (`inindent` de Vim): un espacio duro o un salto de página son texto.
          const firstText = /[^ \t]/.exec(this.lines[start[0]])?.index ?? this.lineLen(start[0]);
          if (start[1] <= firstText) {
            linewise = true;
            r1 = start[0];
            r2 = endEx[0];
          }
        }
      }
    }

    // `d` por caracteres que cruza líneas, empieza en la sangría y deja solo blancos al final de su línea, borra las
    // líneas enteras (como `op_delete` de Vim): `daw` sobre una línea vacía no deja una línea vacía de más.
    if (!linewise && op === 'd' && !range.visual && !range.forced && endEx[0] > start[0]) {
      const before = this.lines[start[0]].slice(0, start[1]);
      const after = this.lines[endEx[0]].slice(endEx[1]);
      if (/^[ \t]*$/.test(before) && /^[ \t]*$/.test(after)) {
        linewise = true;
        r1 = start[0];
        r2 = endEx[0];
      }
    }

    const text = linewise ? this.lines.slice(r1, r2 + 1).join('\n') : this.getRange(start, endEx);
    // Un `d` o un `c` sobre nada (`x` en una línea vacía, `dh` en la columna 0) no toca los registros: `op_delete` de
    // Vim sale antes (`oap->empty`). `y` sí copia nada.
    const empty = !linewise && cmpPos(start, endEx) === 0;
    this.opSpan = linewise ? [[r1, 0], [r2, Infinity]] : [start, type === 'inclusive' ? end : /[~uU?]$/.test(op) && endEx[1] > start[1] ? [endEx[0], endEx[1] - 1] : endEx];
    if (empty && 'dc'.includes(op)) this.opSpan = null;
    // `U` devuelve solo cambios de una línea, aunque de varias haya cambiado una sola.
    if ((linewise ? r1 !== r2 : start[0] !== endEx[0]) && op !== 'y') {
      this.unkept = true;
      if (linewise && op === 'c') this.kept = null;
    }

    switch (op) {
      case 'y':
        this.store(reg, text, linewise, 'yank');
        if (linewise) this.setCursor([r1, r1 === this.row ? this.col : this.colFor(r1)]);
        else this.setCursor(start);
        return true;
      case 'd':
        if (this.bufEmpty()) {
          this.opSpan = null;
          this.emptyDelete = 'redo';
          this.setCursor([0, 0]);
          return true;
        }
        if (!empty) this.store(reg, text, linewise, 'delete', undefined, range.regOne);
        else if (!range.visual || range.match) this.emptyDelete = range.type === 'exclusive' ? 'undo' : 'redo';
        if (linewise) this.deleteLines(r1, r2);
        else {
          this.adjustVisualJoin(start, endEx[0]);
          this.deleteRange(start, endEx);
          this.setCursor(start);
        }
        return true;
      case 'c': {
        // De la columna 0 a la columna 0 de más abajo, `op_yank` guarda líneas enteras aunque el cambio sea por caracteres.
        const lines = !linewise && range.exact === true && type === 'exclusive' && endEx[0] > start[0] && start[1] === 0 && endEx[1] === 0;
        if (!empty && !this.bufEmpty()) this.store(reg, lines ? text.slice(0, -1) : text, linewise || lines, 'delete', undefined, range.regOne);
        if (linewise) {
          const indent = indentOf(this.lines[r1]);
          // Vim baja a la segunda línea para borrar las que sobran: ahí deja el cursor `u`.
          this.changeBelow = r2 > r1 ? r1 + 1 : null;
          if (r2 > r1) this.adjustVisual(r1 + 1, r2, null, r1 - r2);
          this.splice(r1, r2 - r1 + 1, indent);
          this.startInsert('c', 1, [r1, indent.length]);
          this.autoIndented = true;
        } else {
          this.adjustVisualJoin(start, endEx[0]);
          this.deleteRange(start, endEx);
          this.startInsert('c', 1, start);
        }
        return true;
      }
      case '>':
      case '<': {
        const top = linewise ? r1 : start[0];
        const bottom = linewise ? r2 : endEx[1] === 0 && endEx[0] > end[0] ? end[0] : endEx[0];
        this.shiftLines(op, top, bottom, range.shift ?? 1);
        this.setCursor([top, this.fnb(top)]);
        this.emptyDelete = 'undo';
        return true;
      }
      case 'g~':
      case 'gu':
      case 'gU':
      case 'g?':
      case '~':
      case 'u':
      case 'U': {
        const f = (s: string) => changeCase(op[op.length - 1], s);
        // `op_tilde` no mira si el rango está vacío: retrocede el final exclusivo con `dec`, que en la columna 0 de la
        // primera línea no se mueve (cambia el carácter del cursor: `0guh` o `0gu0` sobre «ABC» dan «aBC») y en otra
        // línea salta a la de arriba (cambia la línea entera). Lo esperado sale de `loop.py vim`.
        let caseEnd = endEx;
        if (!linewise && type === 'exclusive' && start[1] === 0 && cmpPos(start, endEx) === 0) {
          const len = this.lineLen(start[0]);
          caseEnd = [start[0], start[0] === 0 ? Math.min(1, len) : len];
        }
        if (linewise) {
          for (let i = r1; i <= r2; i++) this.lines[i] = f(this.lines[i]);
          this.setCursor([r1, r1 === this.row ? this.col : 0]);
        } else {
          this.replaceRange(start, caseEnd, f(this.getRange(start, caseEnd)));
          this.setCursor(start);
        }
        this.emptyDelete = 'undo';
        return true;
      }
    }
    return false;
  }

  /** Corre las líneas de `top` a `bottom` una sangría a la derecha (`>`, salvo las vacías) o a la izquierda (`<`). */
  private shiftLines(op: string, top: number, bottom: number, times: number): void {
    const unshift = new RegExp(`^ {1,${SHIFT.length}}|^\\t`);
    for (let i = top; i <= bottom; i++) {
      let line = this.lines[i];
      for (let n = 0; n < times; n++) line = op === '>' ? (line.length ? SHIFT + line : line) : line.replace(unshift, '');
      this.lines[i] = line;
    }
  }

  private getRange(start: Pos, endEx: Pos): string {
    if (start[0] === endEx[0]) return this.lines[start[0]].slice(start[1], endEx[1]);
    const parts = [this.lines[start[0]].slice(start[1])];
    for (let i = start[0] + 1; i < endEx[0]; i++) parts.push(this.lines[i]);
    parts.push(this.lines[endEx[0]].slice(0, endEx[1]));
    return parts.join('\n');
  }

  private deleteRange(start: Pos, endEx: Pos): void {
    this.replaceRange(start, endEx, '');
  }

  private replaceRange(start: Pos, endEx: Pos, text: string): void {
    const before = this.lines[start[0]].slice(0, start[1]);
    const after = this.lines[endEx[0]].slice(endEx[1]);
    const middle = (before + text + after).split('\n');
    // Lo que quedaba de la última línea se une a la primera, con sus marcas (`op_delete` y `do_join` de Vim).
    if (endEx[0] > start[0] && middle.length === 1) {
      this.splice(start[0] + 1, endEx[0] - start[0] - 1);
      this.joinMarks(start[0], start[1]);
      this.splice(start[0], 2, middle[0]);
    } else this.splice(start[0], endEx[0] - start[0] + 1, ...middle);
  }

  private deleteLines(r1: number, r2: number): void {
    // Después de borrar líneas, `U` ya no tiene qué devolver.
    this.kept = null;
    this.unkept = true;
    this.adjustVisual(r1, r2, null, -(r2 - r1 + 1));
    this.splice(r1, r2 - r1 + 1);
    if (this.lines.length === 0) {
      this.lines = [''];
      this.emptyBuf = true;
    }
    const r = Math.min(r1, this.last);
    this.setCursor([r, this.fnb(r)]);
  }

  /**
   * Guarda lo copiado o borrado como `op_yank` y `op_delete` de Vim. Un borrado, además del registro que se nombró:
   * si es por líneas, toma más de una línea o viene de `regOne` (un movimiento de `REG_ONE_MOTIONS`), corre `"1`…`"8`
   * a `"2`…`"9` y va a `"1`; si queda en una línea y no se nombró registro, va a `"-`.
   */
  private store(
    reg: string | null,
    text: string,
    linewise: boolean,
    kind: 'yank' | 'delete',
    block?: Register['block'],
    regOne = false,
  ): void {
    if (reg === '_') return;
    // `"#dw` y `"#yw` guardan en `"0`, como `get_yank_register` de Vim con un nombre que no es de ningún registro.
    if (reg === '#') reg = '0';
    const fresh: Register = block ? { text, linewise, block } : { text, linewise };
    let value = fresh;
    if (reg && /^[A-Z]$/.test(reg)) {
      const low = reg.toLowerCase();
      const prev = this.registers[low];
      if (prev?.block && block) {
        // Un bloque que se agrega a otro suma sus piezas como líneas de más, con el ancho del más ancho, como en Vim.
        value = { text: prev.text + '\n' + text, linewise: false, block: { width: Math.max(prev.block.width, block.width) } };
      } else if (prev) {
        const sep = prev.linewise || linewise ? '\n' : '';
        value = { text: prev.text + sep + text, linewise: prev.linewise || linewise };
      }
      this.registers[low] = value;
    } else if (reg && reg !== '"') {
      this.registers[reg] = value;
    }
    if (kind === 'delete') {
      // Con un bloque, cada línea es una pieza: tiene un salto de línea si toma más de una, como el texto por caracteres.
      const oneLine = !linewise && !text.includes('\n');
      if (!oneLine || regOne) {
        for (let i = 9; i > 1; i--) {
          const prev = this.registers[String(i - 1)];
          if (prev) this.registers[String(i)] = prev;
          else delete this.registers[String(i)];
        }
        this.registers['1'] = fresh;
      }
      // `""dw` nombra un registro: no va a `"-`, como en Vim.
      if (oneLine && reg === null) this.registers['-'] = fresh;
    }
    // Lo que se agrega a una mayúscula (`"Add`) deja en `""` el registro entero, no solo lo de `"1` (`y_append`).
    this.registers['"'] = value;
    if (kind === 'yank' && (!reg || reg === '"')) this.registers['0'] = value;
  }

  // ── Acciones del modo normal ────────────────────────────────────────────────

  private execAction(p: Parsed): void {
    const n = p.count ?? 1;
    const a = p.action!;
    switch (a) {
      case 'Esc':
      case 'C-c':
        return;
      case 'x':
        this.applyMotionOp('d', 'l', n, p.reg);
        return;
      case 'X':
        this.applyMotionOp('d', 'h', n, p.reg);
        // Deshacer lo deja donde empezaba lo borrado, y `U` también.
        this.opStart = this.cursor;
        return;
      case 'D':
        this.applyMotionOp('d', '$', n, p.reg);
        return;
      case 'C':
        // Con cuenta, `C` es `c$` hasta otra línea aunque esta esté vacía: `2C` en la última línea falla, como en Vim.
        if (this.lineLen() === 0 && n === 1) this.emptyChange(p.reg);
        else this.applyMotionOp('c', '$', n, p.reg);
        return;
      case 's':
        if (this.lineLen() === 0) this.emptyChange(p.reg);
        else this.applyMotionOp('c', 'l', n, p.reg);
        return;
      case 'S': {
        // Falla como `cc` (`countLines`). Deshacer lo deja donde `cc`: en el primer no blanco, si el cursor estaba después.
        const range = this.countLines(n);
        if (!range) return this.fail();
        const end = range.end[0];
        const after: Pos = [end, this.fnb(end)];
        this.opStart = cmpPos(this.cursor, after) <= 0 ? this.cursor : after;
        if (readOnlyReg(p.reg)) return this.refuseOperator('c', p.reg, this.opStart);
        this.applyOperator('c', { ...range, start: this.cursor }, p.reg);
        return;
      }
      case '&':
        // `&` es `:s`, y con cuenta, `:.,.+2s`.
        this.runCmdline(p.count === null ? ':s' : `:.,.+${n - 1}s`);
        return;
      case 'C-o':
        this.walkJumps(-n);
        return;
      case 'C-i':
      case 'Tab':
        this.walkJumps(n);
        return;
      case 'g;':
        this.walkEdits(-n);
        return;
      case 'g,':
        this.walkEdits(n);
        return;
      case 'g&':
        this.runCmdline(':%s//~/&');
        return;
      case 'Y': {
        const range = this.countLines(n);
        if (!range) return this.fail();
        if (readOnlyReg(p.reg)) return this.refuseOperator('y', p.reg, this.cursor);
        this.applyOperator('y', { ...range, start: this.cursor }, p.reg);
        return;
      }
      case 'p':
      case 'P':
        this.put(regName(p.reg), n, a === 'P');
        // Un `p` que no pega nada (`"ap` con `"a` vacío) es igual lo que repite `.`: Vim anota el comando
        // (`prep_redo_cmd`) antes de mirar el registro, así que `dd"ap.` no vuelve a borrar.
        this.afterFailedPut(p.reg);
        return;
      case 'gp':
      case 'gP':
        this.put(regName(p.reg), n, a === 'gP', undefined, true);
        this.afterFailedPut(p.reg);
        return;
      case ']p':
      case ']P':
      case '[p':
      case '[P': {
        const reg = regName(p.reg);
        const val = this.readRegister(reg);
        const here = this.lines[this.row];
        const row = this.row;
        this.put(reg, n, a !== ']p', val?.linewise ? indentedLike(val, here) : val);
        if (val) this.indentGrown(row, n, val, here);
        this.afterFailedPut(p.reg);
        return;
      }
      case 'J':
      case 'gJ': {
        // Como `nv_join` de Vim: una cuenta de más de 2 que se pasa del final se recorta a las líneas que quedan, y `.`
        // repite la cuenta recortada (`prep_redo` va después). En la última línea queda en una sola, que no une nada,
        // lleva el cursor a la columna 0 y deja su paso de deshacer; `J` y `2J` ahí fallan, y también su `.`.
        let joins = Math.max(2, n);
        if (n > 2 && this.row + n - 1 > this.last) {
          joins = this.last - this.row + 1;
          p.count = joins;
        }
        if (joins < 2) {
          this.setCursor([this.row, 0]);
          this.emptyDelete = 'undo';
        } else this.join(joins, a === 'gJ');
        return;
      }
      case 'u': {
        // Como `u_undo` de Vim: con cambios sin cortar dentro de la macro o del `:normal`, deshace solo ese bloque,
        // aunque traiga cuenta (`:norm xx3u` deshace las dos `x` y nada más).
        const unsynced = this.syncAt !== null && (this.depth > 0 || this.grouping > 0) && this.undoStack.length + this.undoShifted > this.syncAt;
        const times = unsynced ? 1 : n;
        for (let i = 0; i < times; i++) this.undo();
        return;
      }
      case 'U':
        this.undoLine();
        return;
      case 'C-r':
        for (let i = 0; i < n; i++) this.redo();
        return;
      case '.':
        this.repeatChange(p.count, p.reg);
        return;
      case '~': {
        // Como `n_swapchar` de Vim: en una línea vacía falla; si no, guarda el deshacer antes de mirar si algo cambia
        // (`~` sobre un dígito deja un paso vacío, y `.` lo repite).
        const len = this.lineLen();
        if (len === 0) {
          this.fail();
          return;
        }
        // La cuenta es de caracteres: un emoji cuenta uno, y el cursor pasa después de él entero.
        const line = this.lines[this.row];
        const end = charsAfter(line, this.col, n);
        this.lines[this.row] = line.slice(0, this.col) + [...line.slice(this.col, end)].map(toggleCase).join('') + line.slice(end);
        this.noteChange(this.cursor, [this.row, end - widthBefore(line, end)]);
        this.setCursor([this.row, Math.min(end, this.lineLen() - 1)]);
        this.emptyDelete = 'undo';
        return;
      }
      case 'r': {
        // Reemplaza `n` caracteres, no unidades UTF-16: `rZ` sobre un emoji lo cambia entero, y si quedan menos de `n`
        // caracteres falla sin tocar nada, como `nv_replace`.
        const ch = p.arg!;
        const line = this.lines[this.row];
        const end = charsAfter(line, this.col, n);
        if (charCount(line.slice(this.col, end)) < n) {
          this.fail();
          return;
        }
        if (ch === 'CR' || ch === 'C-j') {
          this.replaceWithBreak(end);
          return;
        }
        this.lines[this.row] = line.slice(0, this.col) + ch.repeat(n) + line.slice(end);
        // Para `<C-a>`, lo reemplazado es lo último escrito (`set_last_insert`).
        this.lastInserted = [ch];
        this.insertedOnce = true;
        this.setCursor([this.row, this.col + (n - 1) * ch.length]);
        this.noteChange([this.row, this.col - (n - 1) * ch.length], this.cursor, this.cursor);
        // Como `nv_replace`: el paso de deshacer queda aunque el carácter sea el mismo (`r1` sobre un 1).
        this.emptyDelete = 'undo';
        return;
      }
      case 'i':
        this.startInsert('i', n, this.cursor);
        return;
      case 'R':
        this.startInsert('R', n, this.cursor);
        return;
      case 'a': {
        // Después del carácter entero: con un emoji, después de sus dos mitades.
        const after = afterCluster(this.lines[this.row], this.col);
        this.startInsert('a', n, [this.row, Math.min(after, this.lineLen())]);
        return;
      }
      case 'I':
        this.startInsert('I', n, [this.row, indentOf(this.lines[this.row]).length]);
        return;
      case 'gI':
        this.startInsert('I', n, [this.row, 0]);
        return;
      case 'gi': {
        const [r, c] = this.insertMark ?? this.cursor;
        const row = Math.min(r, this.last);
        this.startInsert('i', n, [row, Math.min(c, this.lineLen(row))]);
        return;
      }
      case 'A':
        this.startInsert('A', n, [this.row, this.lineLen()]);
        return;
      case 'o':
      case 'O':
        this.insertWithinCtrlO(false);
        this.openLine(a === 'o');
        this.insertSession = { kind: a, count: n, keys: [] };
        this.beginInsert();
        // `edit()` de Vim con `startln`: lo escrito tras `o` u `O` empieza en la columna 0, no después de la sangría
        // (`Insstart.col = 0`). Así `` `[ `` vuelve a la columna 0 al salir (#207).
        this.insStart = this.insStop = [this.row, 0];
        return;
      case 'gv':
        this.reselectVisual();
        return;
      case 'gn':
      case 'gN': {
        const sel = this.matchSelection(a === 'gn', n, null);
        if (!sel) {
          this.fail();
          return;
        }
        this.mode = 'visual';
        this.visualAnchor = sel.anchor;
        // `current_search` no toca la columna deseada: `j` y `k` siguen buscando la de antes.
        this.setCursor(sel.cursor, true);
        return;
      }
      case 'v':
      case 'V':
      case 'C-v':
        this.startVisual(a === 'v' ? 'visual' : a === 'V' ? 'visual-line' : 'visual-block', p.count);
        return;
      case '/':
      case '?':
      case ':':
        this.searchCount = n;
        // Una cuenta antes de `:` es un rango de líneas desde el cursor, como en Vim: `3:` abre `:.,.+2`, y `1:`, `:.`.
        this.openCmdline(a !== ':' || p.count === null ? a : p.count === 1 ? ':.' : `:.,.+${p.count - 1}`, 'normal');
        return;
      case 'C-a':
      case 'C-x':
        // Guarda la línea para `U` aunque no tenga un número. Sin número tampoco cambia nada, pero Vim ya llamó a
        // `u_save_cursor` y a `prep_redo_cmd` (`op_addsub`): deja un paso de deshacer vacío y `.` lo repite.
        this.keepLine(this.row, this.lines[this.row], this.cursor);
        // Sin número, Vim además pita: eso corta una macro o un `:normal` (`:norm <C-v><C-a>x` no borra).
        if (!this.increment(a === 'C-a' ? n : -n)) {
          this.emptyDelete = 'step';
          this.message = `${a === 'C-a' ? 'Ctrl+a' : 'Ctrl+x'} no encontró un número desde el cursor hasta el final de la línea`;
          this.beep();
        }
        return;
      case 'q':
        if (/^[a-z0-9"]$/i.test(p.arg!)) {
          this.macroRec = { reg: p.arg!, keys: [] };
          this.message = `grabando @${p.arg}`;
        }
        return;
      case '@':
        this.playMacro(p.arg === '@' ? this.lastMacro : p.arg!, n);
        return;
      case 'm':
        if (/^[a-z]$/i.test(p.arg!)) this.marks = { ...this.marks, [p.arg!]: this.cursor };
        else if (p.arg === "'" || p.arg === '`') {
          // Lo pidió el jugador: queda aunque el cursor no se mueva después.
          this.setJump();
          this.jumpBefore = null;
        }
        return;
      case 'Z':
        // El ejercicio es un buffer cambiado y sin nombre: `ZZ` (`:x`) da E32, un error que corta la macro, el
        // `:normal` y el `:g` de afuera. `Z` con otra tecla solo suena. `ZQ` saldría sin guardar: aquí no hace nada.
        if (p.arg === 'Z') {
          this.message = 'Aquí no hay archivo que guardar: ¡sigue practicando!';
          this.errored = true;
          this.fail();
        } else if (p.arg !== 'Q') this.beep();
        else this.message = 'Aquí no hay archivo que guardar: ¡sigue practicando!';
        return;
      case 'z':
        return;
    }
  }

  private applyMotionOp(op: string, motion: string, count: number, reg: string | null): void {
    const range = this.motionRange(op, motion, undefined, count);
    if (range && readOnlyReg(reg) && !emptyRange(range)) this.refuseOperator(op, reg, cmpPos(range.start, range.end) <= 0 ? range.start : range.end);
    else if (range) this.applyOperator(op, range, reg);
    else this.fail();
  }

  /**
   * `val`, si se da, es lo que se pone en vez de lo que el registro tiene ahora (`p` en un bloque lo lee antes de borrar).
   * Con `after` (`gp` y `gP`), el cursor queda después de lo puesto.
   */
  private put(reg: string, n: number, before: boolean, val: Register | undefined = this.readRegister(reg), after = false): void {
    this.putSpan = null;
    this.runPut(reg, n, before, val, after);
    if (this.putSpan) this.noteChange(...(this.putSpan as [Pos, Pos]));
  }

  private runPut(reg: string, n: number, before: boolean, val: Register | undefined, after: boolean): void {
    // `"_` se lee como un texto vacío: no pone nada, y no es un error (no corta la macro), como en Vim.
    if (!val && reg === '_') return;
    if (!val) {
      this.message = `El registro ${reg} está vacío`;
      this.errored = true;
      this.fail();
      return;
    }
    // En un buffer de una sola línea vacía, `do_put` guarda esa línea (`u_save(0, 2)`): `U` la deja vacía otra vez.
    if (this.oneBlankLine()) this.keepLine(0, '', this.cursor);
    if (val.block) {
      this.putBlock(val, n, before);
      if (after) this.setCursor([this.putSpan![1][0], this.putSpan![1][1] + 1]);
      return;
    }
    if (val.linewise) {
      const block = val.text.split('\n');
      const added: string[] = [];
      for (let i = 0; i < n; i++) added.push(...block);
      const at = before ? this.row : this.row + 1;
      this.adjustVisual(at, Infinity, added.length, 0);
      this.splice(at, 0, ...added);
      this.putSpan = [[at, 0], [at + added.length - 1, Math.max(0, added[added.length - 1].length - 1)]];
      this.setCursor(after ? [at + added.length, 0] : [at, this.fnb(at)]);
      return;
    }
    const text = val.text.repeat(n);
    const line = this.lines[this.row];
    // `p` pone después del carácter del cursor entero, y el cursor queda al principio del último carácter pegado: un
    // emoji no se parte en ninguno de los dos lados (#207).
    const at = before ? this.col : Math.min(afterCluster(line, this.col), line.length);
    const parts = text.split('\n');
    const tail = parts[parts.length - 1];
    const lastChar = Math.max(0, tail.length - widthBefore(tail, tail.length));
    this.putSpan = [[this.row, at], [this.row + parts.length - 1, parts.length === 1 ? at + lastChar : lastChar]];
    if (parts.length === 1) {
      this.lines[this.row] = line.slice(0, at) + text + line.slice(at);
      // Tras `<C-o>`, después de lo pegado, para seguir escribiendo ahí (`do_put` de Vim con `restart_edit`).
      // Un texto vacío no lo mueve.
      this.setCursor([this.row, text === '' ? this.col : at + (after || this.restartEdit ? text.length : text.length - widthBefore(text, text.length))]);
    } else {
      this.replaceRange([this.row, at], [this.row, at], text);
      this.setCursor(after ? [this.row + parts.length - 1, tail.length] : [this.row, at]);
    }
  }

  /**
   * Pone un bloque como Vim (`do_put` con `MBLOCK`): cada pieza en su línea, en la misma columna, con las líneas
   * cortas rellenas con espacios hasta ella y las que faltan agregadas al final. Cada pieza se rellena hasta el ancho del
   * bloque, salvo la última copia en una línea que no tiene nada después.
   */
  private putBlock(val: Register, n: number, before: boolean): void {
    // Como `p` en Vim: después del carácter del cursor, salvo en una línea vacía, donde no hay carácter.
    const line = this.lines[this.row];
    this.placeBlock(val, n, this.row, before || line === '' ? screenAt(line, this.col) : screenAt(line, this.col, true) + 1);
  }

  /**
   * Pone las piezas de un bloque desde `row`, en la columna `screen` de la pantalla (que puede ser el final de la línea).
   * Un tab que cae a medias se parte en espacios; un emoji no se puede partir, y la pieza va antes de él.
   */
  private placeBlock(val: Register, n: number, row: number, screen: number): void {
    const pieces = val.text.split('\n');
    const width = val.block!.width;
    let first = 0;
    pieces.forEach((piece, j) => {
      const r = row + j;
      if (r > this.last) this.lines.push('');
      const line = this.lines[r];
      const total = screenAt(line, line.length);
      const at = colAtScreen(line, screen);
      const start = screenAt(line, at);
      // Un tab a medias se parte en espacios; un emoji no se puede partir, y queda después de lo puesto.
      const split = at < line.length && start < screen && line[at] === '\t';
      const before = line.slice(0, at) + ' '.repeat(screen - start);
      const after = split ? ' '.repeat(screenAt(line, at, true) + 1 - screen) + line.slice(at + 1) : line.slice(at);
      let ins = '';
      for (let k = 0; k < n; k++) {
        ins += piece;
        if (k < n - 1 || total > screen) ins += ' '.repeat(Math.max(0, width - putCells(piece)));
      }
      this.lines[r] = before + ins + after;
      if (j === 0) first = before.length;
      this.putSpan = [[row, first], [r, Math.max(before.length, before.length + ins.length - 1)]];
    });
    this.setCursor([row, first]);
  }

  /** Une `n` líneas. Con `raw` (`gJ`), tal cual: ni quita la sangría ni pone un espacio. */
  private join(n: number, raw = false): void {
    if (this.row >= this.last) {
      this.fail();
      return;
    }
    let col = this.col;
    const first = this.lineLen();
    // Como `do_join`: el espacio depende del último carácter del trozo recién unido, no de la línea entera, así que
    // tras una línea vacía se pone aunque la línea ya termine en espacio (`3J` en «a ␣», «», «b» da «a␣␣b»). Y su
    // blanco es solo el espacio y el tab: un espacio duro o un `\f` ni se quitan ni evitan el espacio (#207).
    // Con `joinspaces` (lo trae Vim) y sin la `j` en `cpoptions`, tras un `.`, `!` o `?` el espacio es doble; si el trozo
    // ya termina en un espacio, se mira el carácter de antes (`endcurr2`) y se suma uno solo.
    // Como `MB_PTR_BACK` y `mb_ptr2char`, cada uno es el carácter base de su celda: las marcas combinantes no cuentan.
    const tail = (s: string): [string, string] => {
      const t = s.replace(/\p{M}+$/u, '');
      return [t.slice(-1), t.slice(0, -1).replace(/\p{M}+$/u, '').slice(-1)];
    };
    let [end, end2] = tail(this.lines[this.row]);
    const old = this.lines[this.row];
    let joined = 1;
    this.joining = true;
    for (let i = 1; i < n && this.row < this.last; i++, joined++) {
      const cur = this.lines[this.row];
      const nxt = raw ? this.lines[this.row + 1] : this.lines[this.row + 1].replace(/^[ \t]+/, '');
      let sep = '';
      if (!raw && cur !== '' && nxt !== '' && end !== '\t' && !nxt.startsWith(')')) {
        const mark = end === ' ' ? end2 : end;
        if (end !== ' ') sep += ' ';
        if (mark === '.' || mark === '!' || mark === '?') sep += ' ';
      }
      [end, end2] = tail(nxt);
      col = cur.length;
      this.lines[this.row] = cur + sep + nxt;
      const by = cur.length + sep.length;
      const cut = this.lineLen(this.row + 1) - nxt.length;
      this.joinMarks(this.row, by, cut, sep.length);
      this.joinVisual(this.row, by, cut, sep.length);
      this.splice(this.row + 1, 1);
    }
    this.joining = false;
    // Como `do_join`, una sola entrada (`u_save` desde la línea del `J`, con `newsize` 1): para `<C-r>`, la línea queda
    // igual si lo unido no agregó nada (líneas vacías).
    this.noteSaved(this.row, 1, true, this.lines[this.row] === old ? 1 : 0, true, undefined, joined);
    this.setCursor([this.row, col]);
    this.noteChange([this.row, first], [this.row, this.lineLen()], [this.row + 1, 0]);
  }

  /**
   * `<C-a>` y `<C-x>` en normal, como `do_addsub` de Vim con su `nrformats` de siempre (`bin,octal,hex`): suma `delta`
   * al número en o después del cursor y dice si encontró uno. `0x1f` y `0b101` se leen en su base aunque el cursor esté
   * en medio, un número que empieza en `0` con solo dígitos del 0 al 7 es octal (`007` pasa a `010`), y los ceros de
   * adelante se conservan para que el número no cambie de largo (`0x0f` pasa a `0x10`). Las cuentas son de 64 bits sin
   * signo, como en Vim: `0x0` con `<C-x>` da `0xffffffffffffffff`, y un decimal que se pasa da la vuelta con su signo.
   */
  private increment(delta: number): boolean {
    const line = this.lines[this.row];
    const isDigit = (i: number) => i >= 0 && i < line.length && line[i] >= '0' && line[i] <= '9';
    const isBin = (i: number) => line[i] === '0' || line[i] === '1';
    const isHex = (i: number) => i >= 0 && i < line.length && /[0-9a-f]/i.test(line[i]);
    const hexAt = (c: number) => c > 0 && (line[c] === 'x' || line[c] === 'X') && line[c - 1] === '0' && isHex(c + 1);
    const binAt = (c: number) => c > 0 && (line[c] === 'b' || line[c] === 'B') && line[c - 1] === '0' && isBin(c + 1);
    // Primero, si el cursor está en un hexadecimal o un binario, después de su `0x`: hacia atrás por sus dígitos.
    let col = this.col;
    while (col > 0 && isBin(col)) col--;
    while (col > 0 && isHex(col)) col--;
    // `0b1` también son dígitos hexadecimales: si no quedó en un `0x`, vuelve a buscar solo por dígitos decimales.
    if (!hexAt(col)) {
      col = this.col;
      while (col > 0 && isDigit(col)) col--;
    }
    if (hexAt(col) || binAt(col)) col--;
    else {
      // Si no, el primer dígito desde el cursor, y hacia atrás hasta el principio del número.
      col = this.col;
      while (col < line.length && !isDigit(col)) col++;
      while (col > 0 && isDigit(col - 1)) col--;
    }
    if (!isDigit(col)) return false;
    const firstDigit = line[col];
    let negative = col > 0 && line[col - 1] === '-';
    if (negative) col--;
    const num = this.readNumber(line, negative ? col + 1 : col);
    let { length } = num;
    const { pre } = num;
    if (negative) length++;
    // El `-` de un hexadecimal, un binario o un octal no es parte del número: se queda como está.
    if (pre && negative) {
      col++;
      length--;
      negative = false;
    }
    const MAX = (1n << 64n) - 1n;
    const old = num.value;
    let n = old;
    const subtract = (delta < 0) !== negative;
    const step = BigInt(Math.abs(delta));
    if (!num.overflow) n = (subtract ? n - step : n + step) & MAX;
    // Un decimal que da la vuelta cambia de signo, como en Vim.
    if (!pre) {
      if (subtract ? n > old : n < old) {
        n = subtract ? (1n + (n ^ MAX)) & MAX : n ^ MAX;
        negative = !negative;
      }
      if (n === 0n) negative = false;
    }
    const text = line.slice(col, col + length);
    // Las letras del número dicen si el hexadecimal se escribe en mayúsculas: manda la última (`0XAb` pasa a `0Xac`).
    let upper = false;
    for (const ch of text) if (/[a-z]/i.test(ch)) upper = ch !== ch.toLowerCase();
    let width = text.startsWith('-') ? length - 1 : length;
    let head = negative ? '-' : '';
    if (pre) {
      head += '0';
      width--;
    }
    if (pre === 'x' || pre === 'X' || pre === 'b' || pre === 'B') {
      head += pre;
      width--;
    }
    const base = pre === 'x' || pre === 'X' ? 16 : pre === 'b' || pre === 'B' ? 2 : pre === '0' ? 8 : 10;
    let digits = n.toString(base);
    if (upper) digits = digits.toUpperCase();
    // Los ceros de adelante se conservan, salvo en un decimal, que con ellos parecería octal.
    if (firstDigit === '0' && pre !== '') digits = digits.padStart(width, '0');
    const value = head + digits;
    this.lines[this.row] = line.slice(0, col) + value + line.slice(col + length);
    this.setCursor([this.row, col + value.length - 1]);
    this.noteChange([this.row, col], [this.row, col + value.length - 1], [this.row, 0]);
    return true;
  }

  /**
   * `<C-a>` y `<C-x>` en visual (`op` es `C-a`, `C-x`, `gC-a` o `gC-x`), como `op_addsub` de Vim con una selección: en
   * cada línea busca el primer número dentro de lo seleccionado y le suma `amount`; con `g`, la línea siguiente que
   * cambie suma `amount` más, y así (`g<C-a>` numera). Un `-` cuenta solo si está dentro de la selección. Por
   * caracteres o en un bloque, el número se lee solo hasta el borde de lo seleccionado (`12345` con `23` elegido da
   * `12445`), salvo tras `$`. El cursor vuelve al principio de la selección (por líneas, a la columna 0), todo es un
   * solo paso de deshacer y `.` lo repite sobre la misma cantidad de texto con la misma cuenta.
   */
  private visualAddSub(op: string, amount: number, undoAt?: Pos): void {
    const sel = this.selection!;
    const eol = this.want === Infinity;
    const regions: { row: number; col: number; length: number }[] = [];
    let cursor: Pos;
    let change: VisualChange;
    let before: Snapshot;
    if (this.mode === 'visual-block') {
      const { top, bottom, left, right } = this.blockRect();
      let longest = 0;
      for (let r = top; r <= bottom; r++) longest = Math.max(longest, screenAt(this.lines[r], this.lines[r].length));
      for (let r = top; r <= bottom; r++) {
        const [from, to] = blockSlice(this.lines[r], left, right === Infinity ? longest : right).inner;
        regions.push({ row: r, col: from, length: to - from });
      }
      cursor = [top, this.colOrPast(top, left)];
      change = { op, linewise: false, lines: bottom - top + 1, cols: right === Infinity ? 0 : right - left + 1, block: true, ...(right === Infinity ? { eol: true } : {}) };
      before = { lines: [...this.lines], cursor: undoAt ?? cursor, marks: this.marks };
    } else {
      const [start, end] = [sel.start, sel.end];
      for (let r = start[0]; r <= end[0]; r++) {
        const len = this.lines[r].length;
        const col = sel.linewise || r !== start[0] ? 0 : start[1];
        const last = sel.linewise || r !== end[0] ? len - 1 : Math.min(end[1], len - 1);
        regions.push({ row: r, col, length: last - col + 1 });
      }
      cursor = sel.linewise ? [start[0], 0] : start;
      change = this.visualChange(op, sel);
      before = this.visualSnapshot(sel, undoAt);
    }
    change.count = amount;
    // `u_save` guarda desde la primera línea de la selección: `<C-r>` vuelve ahí aunque esa no haya cambiado.
    before.from = sel.start[0];
    // Por caracteres, un final sobre el salto de línea (tras `$` o en una línea vacía) suma la línea siguiente a lo que
    // guarda `u_save`, como en Vim, salvo en la última: la selección ya no es de una línea, para `U`.
    const toNext = !sel.linewise && !sel.block && sel.end[1] >= this.lineLen(sel.end[0]) && sel.end[0] < this.last;
    const oneLine = sel.start[0] === sel.end[0] && !toNext;
    this.noteResel();
    this.emptyDelete = null;
    const linewise = sel.linewise;
    this.exitVisual();
    before.visual = this.lastVisual;
    const sign = op.endsWith('C-a') ? 1 : -1;
    let step = amount;
    let first: Pos | null = null;
    let last: Pos | null = null;
    for (const { row, col, length } of regions) {
      const done = this.addSubIn(row, col, length, linewise ? 0 : eol ? Infinity : -1, sign * step);
      if (!done) continue;
      first ??= done[0];
      last = done[1];
      if (op.startsWith('g')) step += amount;
    }
    this.setCursor(cursor);
    this.clampCursor(false);
    if (first && last) this.noteChange(first, last, [sel.start[0], 0]);
    // Como `u_save` de Vim sobre las líneas de la selección, antes de buscar números: deja un paso de deshacer aunque no
    // haya cambiado nada, y `U` guarda la línea solo si la selección es de una.
    if (oneLine) this.keepLine(sel.start[0], before.lines[sel.start[0]], before.cursor);
    this.unkept = true;
    this.pushUndo(before);
    // Aunque no haya cambiado nada, `.` lo repite, como en Vim.
    this.lastChange = { reg: null, count: null, keys: [], visual: change };
  }

  /**
   * Una línea de `visualAddSub`, como `do_addsub` de Vim con una selección: el primer dígito desde `col` sin pasar de
   * `length` caracteres; el `-` de antes cuenta si está adentro, salvo en un hexadecimal, un binario o un octal. `maxlen`
   * es cuánto del número se lee: lo que queda de `length` (`-1`), hasta el final de la línea (`Infinity`, tras `$`) o
   * sin límite (`0`, por líneas). Devuelve dónde quedó el número nuevo, o `null` si no había uno.
   */
  private addSubIn(row: number, col: number, length: number, maxlen: number, delta: number): [Pos, Pos] | null {
    const line = this.lines[row];
    if (line === '' || col >= line.length) return null;
    const startCol = col;
    const isDigit = (i: number) => i >= 0 && i < line.length && line[i] >= '0' && line[i] <= '9';
    while (col < line.length && length > 0 && !isDigit(col)) {
      const w = widthAt(line, col);
      col += w;
      length -= w;
    }
    if (length <= 0 || !isDigit(col)) return null;
    const minus = col > startCol && line[col - 1] === '-';
    const end = maxlen === 0 ? line.length : maxlen === Infinity ? line.length : col + length;
    const num = this.readNumber(line.slice(0, end), col);
    const { pre, length: len } = num;
    // El `-` de un hexadecimal, un binario o un octal no es parte del número: queda como está.
    let negative = minus && !pre;
    const MAX = (1n << 64n) - 1n;
    const old = num.value;
    let n = old;
    const subtract = (delta < 0) !== negative;
    const step = BigInt(Math.abs(delta));
    if (!num.overflow) n = (subtract ? n - step : n + step) & MAX;
    if (!pre) {
      if (subtract ? n > old : n < old) {
        n = subtract ? (1n + (n ^ MAX)) & MAX : n ^ MAX;
        negative = !negative;
      }
      if (n === 0n) negative = false;
    }
    const text = line.slice(col, col + len);
    let upper = false;
    for (const ch of text) if (/[a-z]/i.test(ch)) upper = ch !== ch.toLowerCase();
    let width = len;
    let head = '';
    // El signo que ya estaba se queda en su lugar, o se va si el número dejó de ser negativo; uno nuevo se agrega.
    let from = col;
    if (minus && !pre && !negative) from--;
    else if (!minus && negative) head = '-';
    if (pre) {
      head += '0';
      width--;
    }
    if (pre === 'x' || pre === 'X' || pre === 'b' || pre === 'B') {
      head += pre;
      width--;
    }
    const base = pre === 'x' || pre === 'X' ? 16 : pre === 'b' || pre === 'B' ? 2 : pre === '0' ? 8 : 10;
    let digits = n.toString(base);
    if (upper) digits = digits.toUpperCase();
    if (text[0] === '0' && pre !== '') digits = digits.padStart(width, '0');
    const value = head + digits;
    this.lines[row] = line.slice(0, from) + value + line.slice(col + len);
    return [[row, from], [row, Math.max(from, from + value.length - 1)]];
  }

  /**
   * Lee un número sin signo desde `at`, como `vim_str2nr` con `bin,octal,hex`: `pre` es `x`/`X`, `b`/`B`, `0` (octal) o
   * nada (decimal). Si no cabe en 64 bits, queda en el máximo y `overflow` lo dice.
   */
  private readNumber(line: string, at: number): { pre: string; length: number; value: bigint; overflow: boolean } {
    const MAX = (1n << 64n) - 1n;
    let pre = '';
    let re = /^\d+/;
    let skip = 0;
    if (line[at] === '0') {
      const p = line[at + 1] ?? '';
      if ((p === 'x' || p === 'X') && /[0-9a-f]/i.test(line[at + 2] ?? '')) {
        pre = p;
        re = /^[0-9a-f]+/i;
        skip = 2;
      } else if ((p === 'b' || p === 'B') && /[01]/.test(line[at + 2] ?? '')) {
        pre = p;
        re = /^[01]+/;
        skip = 2;
      } else {
        // `0`, `08` y `0129` no son octales: hace falta otro dígito y que ninguno pase de 7.
        const run = /^\d+/.exec(line.slice(at))![0];
        if (run.length > 1 && /^[0-7]+$/.test(run)) {
          pre = '0';
          re = /^[0-7]+/;
          skip = 1;
        }
      }
    }
    const digits = re.exec(line.slice(at + skip))![0];
    const radix = pre === 'x' || pre === 'X' ? '0x' : pre === 'b' || pre === 'B' ? '0b' : pre === '0' ? '0o' : '';
    const value = BigInt(radix + digits);
    const overflow = value > MAX;
    return { pre, length: skip + digits.length, value: overflow ? MAX : value, overflow };
  }

  /**
   * `.`, como `nv_dot` y `start_redo` de Vim. `typed` es el registro escrito antes del `.` (`"a.`): `nv_dot` lo deja
   * puesto (`NV_KEEPREG`), así que vale si lo repetido no trae uno, y queda en lo que repite el `.` siguiente.
   */
  private repeatChange(count: number | null, typed: string | null = null): void {
    const lc = this.restartEdit && this.changeBeforeCtrlO !== undefined ? this.changeBeforeCtrlO : this.lastChange;
    // Sin un cambio que repetir, `start_redo` falla y `nv_dot` pita: corta la macro, como cualquier otro error.
    if (!lc) return this.fail();
    // Como `start_redo` de Vim: `.` después de `"1p` usa `"2p`, y así hasta `"9` (`"1pu.u.` recorre lo borrado). También
    // al repetir un operador visual (`viw"1d.` borra a `"2`).
    if (lc.reg && /^[1-8]$/.test(lc.reg)) lc.reg = String(Number(lc.reg) + 1);
    if (lc.visual) {
      this.repeatVisual(lc, lc.visual, typed);
      return;
    }
    let refused = false;
    // Con un registro escrito, Vim guarda la cuenta del `.` (`opcount`) mientras el registro sigue puesto, y la vuelve a
    // multiplicar por la que mete `start_redo`: `"a3.` sobre `dw` borra nueve palabras, y `.` después repite `"a9dw`.
    const n = typed !== null && count !== null ? Math.min(MAX_COUNT, count * count) : count ?? lc.count;
    const reg = lc.reg ?? typed;
    const keys = [...(reg ? ['"', reg] : []), ...(n !== null ? String(n).split('') : []), ...lc.keys];
    if (this.depth > 20) return;
    this.depth++;
    for (const k of keys) {
      this.process(k);
      refused ||= this.refusedInsert;
      if (this.failed) break;
    }
    // Un `":cw` que se repite pita al borrar y Vim vacía lo que quedaba por repetir (`beep_flush`), también el `<Esc>`:
    // entra a insertar y ahí se queda.
    if (this.inserting && !(refused && this.failed)) this.process('Esc');
    this.depth--;
  }

  private replayInsert(keys: string[]): void {
    for (const k of keys) {
      this.process(k);
      if (this.failed) break;
    }
    if (this.inserting) this.process('Esc');
  }

  /** Repite un operador visual: arma la misma cantidad de texto desde el cursor. Como en Vim, ignora la cuenta. */
  private repeatVisual(lc: Change, v: VisualChange, typed: string | null = null): void {
    const reg = lc.reg ?? typed;
    if (this.depth > 20) return;
    this.depth++;
    const [row, col] = this.cursor;
    const endRow = Math.min(this.last, row + v.lines - 1);
    const endCol = v.lines === 1 ? this.screenCol() + v.cols - 1 : v.cols;
    // Como en Vim, repetir no cambia las marcas '< y '> (ni lo que vuelve a seleccionar `gv`), y deshacer vuelve a donde
    // se apretó el `.`.
    const outer = this.repeatingVisual;
    this.repeatingVisual = true;
    if (!v.block && (v.op === 'I' || v.op === 'A')) {
      this.startLineInsert(v.op === 'I' ? [row, col] : [endRow, this.appendCol(endRow, v.eol ? Infinity : col, v.cols > 0)], v.count ?? 1, v);
      this.repeatingVisual = outer;
      this.replayInsert(lc.keys);
      this.depth--;
      return;
    }
    if (v.block) {
      // Un bloque se repite con sus columnas exactas aunque una línea corta no deje poner el cursor en ellas.
      const eol = v.eol || this.want === Infinity;
      const left = screenAt(this.lines[row], col);
      this.repeatRect = { top: row, bottom: endRow, left, right: eol ? Infinity : left + v.cols - 1 };
      this.mode = 'visual-block';
      if (v.op === 'I' || v.op === 'A') this.blockInsert(v.op, v.count ?? 1, [row, col]);
      else if (v.op === 'J' || v.op === 'gJ') this.blockByLines(v.op, 'visual', reg, [row, col]);
      else if (v.op === '>' || v.op === '<') this.blockShift(v.op, v.shift ?? 1, [row, col]);
      else if (ADD_SUB.has(v.op)) this.visualAddSub(v.op, v.count ?? 1, [row, col]);
      else this.blockOperator(v.op, reg, { ch: v.ch, undoAt: [row, col] });
      this.repeatRect = null;
      this.repeatingVisual = outer;
      // `I` y `A` dejan en insertar: lo escrito vuelve a entrar, y Esc lo copia a las demás líneas. Un `c` que pitó, no.
      if (this.inserting && !this.refusedInsert) this.replayInsert(lc.keys);
      this.depth--;
      return;
    }
    this.mode = v.linewise ? 'visual-line' : 'visual';
    this.visualAnchor = [row, col];
    // En visual, la cuenta de caracteres puede llegar al salto de línea, como en Vim.
    this.setCursor([endRow, colAtScreen(this.lines[endRow], endCol)]);
    if (v.eol) {
      this.want = Infinity;
      this.setCursor([endRow, this.lineLen(endRow)], true);
    }
    if (v.op === 'r') this.visualReplace(v.ch!, [row, col]);
    else if (ADD_SUB.has(v.op)) this.visualAddSub(v.op, v.count ?? 1, [row, col]);
    else this.visualOperator(v.op, reg, [row, col], v.shift);
    this.repeatingVisual = outer;
    // `c` deja en insertar. Uno que pitó (`viw":c`) no vuelve a escribir: Vim vacía lo que quedaba (`beep_flush`).
    if (this.inserting && !this.refusedInsert) {
      this.replayInsert(lc.keys);
    }
    this.depth--;
  }

  /**
   * Guarda una grabación en su registro, como `stuff_reg` de Vim: es el mismo registro de `y` y `p`, así que `"ap` pega
   * la macro. Con mayúscula (`qA`) sigue la última línea de lo que había, sin salto. `q"` graba en `"0`. `""` cambia solo
   * si lo último que se copió o borró está en ese registro, o si nada se copió ni borró todavía: entonces Vim lee `""` de
   * `"0` (`y_previous` vacío), y `q"ix<Esc>qp` pega la macro.
   */
  private recordRegister(name: string, text: string): void {
    const reg = name === '"' ? '0' : name.toLowerCase();
    const prev = /[A-Z]/.test(name) ? this.registers[reg] : undefined;
    const fresh = this.registers['"'] === undefined;
    const unnamed = fresh ? reg === '0' : this.registers[reg] !== undefined && this.registers['"'] === this.registers[reg];
    this.registers[reg] = { text: (prev?.text ?? '') + text, linewise: prev?.linewise ?? false };
    if (unnamed) this.registers['"'] = this.registers[reg];
  }

  /**
   * Las teclas que `@` lee de un registro. Como `do_execreg` de Vim, cada salto de línea es un `<NL>` (`<C-j>`: baja
   * como `j` en normal y es Enter en insertar y en la línea de comandos), y un registro por líneas termina cada línea
   * en uno, también la última: `"ayy@a` corre la línea y baja.
   */
  private registerKeys(reg: string): string[] | undefined {
    const val = this.registers[regName(reg)];
    return val && textToKeys(val.linewise ? val.text + '\n' : val.text);
  }

  private playMacro(reg: string | null, n: number): void {
    // `@@` sin una macro antes es E748: corta lo que sigue y el `:g` de afuera.
    if (!reg) {
      this.errored = true;
      return this.fail();
    }
    // `@.` corre lo último que se escribió como comandos, como Vim.
    const keys = reg === ':' ? this.lastCmdline : reg === '.' ? (this.lastInserted.length ? this.lastInserted : undefined) : this.registerKeys(reg);
    // `@:` sin una línea de `:` antes es un error (E30): corta la macro o el `:normal` que lo trae.
    if (reg === ':' && !keys) {
      this.errored = true;
      return this.fail();
    }
    if (reg === ':') this.typedRunning = null;
    // Un registro que nunca se puso falla sin mensaje, como `do_execreg` de Vim: corta lo que sigue en la macro o el
    // `:normal` (`:norm @aix` no escribe nada), pero no el `:g` de afuera. `"_` se lee vacío y no falla.
    if (!keys && reg !== '_') {
      // `@.` sin nada escrito antes es E29, un error que también corta el `:g`.
      if (reg === '.') this.errored = true;
      return this.fail();
    }
    if (!keys || this.depth > 20) return;
    this.lastMacro = reg;
    const start = this.undoStack.length + this.undoShifted;
    const outerSync = this.syncAt;
    if (this.depth === 0 && this.grouping === 0) this.syncAt = start;
    this.depth++;
    // `@:` corre una línea de `:`, no teclas de un registro: un `:normal` adentro sí graba y cierra con `q`, como en Vim
    // (`:norm qcxq<CR>@:`).
    const keyReg = reg !== ':';
    if (keyReg) this.executingReg++;
    const outerCut = this.macroCut;
    this.macroCut = null;
    // Como en Vim, el primer comando que falla corta la macro: así `999@a` se detiene al final del archivo.
    run: for (let i = 0; i < n; i++) {
      for (const k of keys) {
        this.process(k);
        if (this.failed) break run;
      }
    }
    this.depth--;
    if (keyReg) this.executingReg--;
    if (this.depth === 0 && this.grouping === 0) this.syncAt = outerSync;
    const cut = this.macroCut;
    // Un corte de la macro de adentro también corta la de afuera (`@b` con `u` dentro de `@a`).
    this.macroCut = cut ?? outerCut;
    const low = cut ?? start;
    // Como en Vim, `@a` (con su conteo) se deshace de una vez: queda solo el primer paso que anotó, que guarda el texto
    // de antes y el cursor del primer cambio. Si la macro termina en insertar, ese paso es el que cierra `<Esc>`. Si la
    // macro deshizo o rehízo (`u` o `<C-r>` adentro), se juntan solo los pasos que anotó después del último.
    const depth = Math.max(0, low - this.undoShifted);
    if (this.undoStack.length <= depth) return;
    if (this.inserting && this.pendingUndo) {
      this.pendingUndo = this.undoStack[depth];
      this.undoStack.splice(depth);
    } else if (this.undoStack.length > depth + 1) {
      // Juntos, el primer paso ya no es todo el cambio: la fila que guardó para `<C-r>` un `:m` solo no vale (`2@a`).
      const step = this.undoStack[depth];
      const joined = this.undoStack.splice(depth + 1);
      const moved = step.redoRow !== undefined;
      delete step.redoRow;
      const row = this.entriesRedoRow([step, ...joined], moved);
      if (row !== null) step.redoRow = row;
    }
  }

  /**
   * La fila de `<C-r>` de un paso que junta varios (`2@a`): cada uno es una entrada de `redoEntriesRow`. Solo con pasos
   * de una entrada cada uno, que saben dónde guardaron (`from`, `fromSize`); si no, `null` y decide `redoCursor`. Si el
   * primero es un `:m` (`moved`), su primera entrada (`do_move`: donde entran las líneas) solo inserta y decide siempre.
   */
  private entriesRedoRow(steps: Snapshot[], moved = false): number | null {
    if (steps.some((s) => s.from === undefined || s.fromSize === undefined || s.redoRow !== undefined)) return null;
    const entries = steps.map((s, k): SavedEntry => {
      const top = s.from as number;
      const size = s.fromSize as number;
      const before = s.lines;
      const after = k + 1 < steps.length ? steps[k + 1].lines : this.lines;
      const old = size - (after.length - before.length);
      let same = 0;
      while (same < size && same < old && before[top + same] === after[top + same]) same++;
      return { top, size, same: k === 0 && moved ? 0 : same };
    });
    // El cursor de antes es el del primer paso (`uh_cursor`): el de `<C-r>` si es un `:t` (`at`), que `u` deja en otro.
    return redoEntriesRow(entries, (steps[0].at ?? steps[0].cursor)[0], this.last);
  }

  // ── Deshacer ────────────────────────────────────────────────────────────────

  private snapshot(): Snapshot {
    return { lines: [...this.lines], cursor: this.cursor, marks: this.marks, empty: this.bufEmpty() };
  }

  /**
   * Guarda la fila `row` como estaba, para `U`: la última línea que cambió, antes de los cambios seguidos que se le
   * hicieron (`u_saveline` de Vim). Si es la misma de antes, queda lo que ya se había guardado.
   */
  private keepLine(row: number, text: string, cursor: Pos): void {
    if (this.kept?.row === row) return;
    this.kept = { row, text, col: cursor[0] === row ? cursor[1] : 0 };
  }

  /** `keepLine` para un cambio ya hecho: solo cuenta el que tocó una línea. */
  private keepChanged({ lines, cursor }: Snapshot): void {
    if (lines.length !== this.lines.length) return;
    let row = -1;
    for (let r = 0; r < lines.length; r++) {
      if (lines[r] === this.lines[r]) continue;
      if (row >= 0) return;
      row = r;
    }
    if (row >= 0) this.keepLine(row, lines[row], cursor);
  }

  /** `U` (`u_undoline`): la última línea que cambió vuelve a como estaba; otro `U` lo deshace. Es un cambio más. */
  private undoLine(): void {
    const k = this.kept;
    if (!k || k.row > this.last) {
      this.message = 'No hay una línea que devolver a como estaba';
      this.wantHere();
      this.fail();
      return;
    }
    const before = this.snapshot();
    const now = this.lines[k.row];
    this.lines[k.row] = k.text;
    this.kept = { row: k.row, text: now, col: this.row === k.row ? this.col : k.col };
    this.setCursor([k.row, Math.min(k.col, Math.max(0, k.text.length - 1))]);
    this.noteEdit([k.row, 0]);
    // Deshacerlo desde lejos lleva a la línea; desde una fila de al lado, a donde estaba el cursor (`u_undoredo`).
    this.pushUndo(Math.abs(before.cursor[0] - k.row) <= 1 ? before : { ...before, cursor: [k.row, indentOf(now).length] });
  }

  private pushUndo(s: Snapshot): void {
    if (this.unkept) this.unkept = false;
    else this.keepChanged(s);
    const saved = this.savedFrom;
    s.plainFrom = saved?.join != null ? Math.min(s.from ?? saved.join, saved.join) : s.from;
    if (saved !== null) {
      if (saved.top !== null && saved.end !== null && (s.from === undefined || saved.top <= s.from)) {
        s.from = saved.top;
        s.fromSize = saved.end - saved.top;
      }
      this.savedFrom = null;
    }
    // Como `u_savecommon` de Vim, el paso guarda la última selección de antes del cambio (antes de que la corriera).
    if (s.visual === undefined) s.visual = this.visualBeforeChange !== undefined ? this.visualBeforeChange : this.lastVisual;
    this.visualBeforeChange = undefined;
    this.newEdit = true;
    s.empty ??= this.emptyAtKey;
    this.undoStack.push(s);
    if (this.undoStack.length > 500) {
      this.undoStack.shift();
      this.undoShifted++;
    }
    this.redoStack = [];
  }

  private restore(s: Snapshot): void {
    const before = this.lines;
    this.lines = [...s.lines];
    this.emptyBuf = s.empty === true;
    this.restoreMarks(before, s.marks);
    this.setCursor(s.cursor);
  }

  private undo(): void {
    this.joinSinceSync();
    const s = this.undoStack.pop();
    if (!s) {
      this.message = 'Ya estás en el cambio más antiguo';
      this.wantHere();
      // Como en Vim, sin nada que deshacer o rehacer corta la macro o el `:normal` que lo corre.
      this.fail();
      return;
    }
    this.setJump();
    // Como `u_undoredo`, deshacer devuelve la selección que guardó el paso, y el de rehacer guarda la de ahora.
    this.redoStack.push({ ...this.snapshot(), undone: s, visual: s.visual ? this.lastVisual : null });
    this.restore(s);
    if (s.visual) this.lastVisual = s.visual;
    this.markMacroCut();
  }

  private markMacroCut(): void {
    if (this.depth > 0 || this.grouping > 0) {
      this.macroCut = this.undoStack.length + this.undoShifted;
      this.syncAt = this.macroCut;
    }
  }

  /** Dentro de una macro o un `:normal`, los pasos anotados desde `syncAt` quedan en uno: el primero, con el texto de antes. */
  private joinSinceSync(): void {
    if (this.syncAt === null || (this.depth === 0 && this.grouping === 0)) return;
    const at = Math.max(0, this.syncAt - this.undoShifted);
    if (this.undoStack.length > at + 1) this.undoStack.splice(at + 1);
  }

  private redo(): void {
    const s = this.redoStack.pop();
    if (!s) {
      this.message = 'Ya estás en el cambio más reciente';
      this.wantHere();
      // Como en Vim, sin nada que deshacer o rehacer corta la macro o el `:normal` que lo corre.
      this.fail();
      return;
    }
    this.setJump();
    // El paso vuelve a la pila de deshacer tal cual: un `u` después deja el cursor donde lo dejaba el primero.
    this.undoStack.push({ ...s.undone, lines: [...this.lines], marks: this.marks, visual: s.visual ? this.lastVisual : null, empty: this.bufEmpty() });
    if (s.visual) this.lastVisual = s.visual;
    const before = this.lines;
    this.lines = [...s.lines];
    this.emptyBuf = s.empty === true;
    this.restoreMarks(before, s.marks);
    const at = s.undone.at ?? s.undone.cursor;
    this.setCursor(
      s.undone.redoRow !== undefined
        ? this.redoRowCursor(at, s.undone.redoRow)
        : this.redoCursor(before, at, s.undone.from, s.undone.fromSize),
    );
    this.markMacroCut();
  }

  /**
   * El cursor de `<C-r>` en la fila que el paso ya sabe (`redoRow`): con la columna de antes si es la suya, y si no, en
   * el primer carácter que no es blanco.
   */
  private redoRowCursor(at: Pos, row: number): Pos {
    const r = Math.min(row, this.lines.length - 1);
    return [r, at[0] === r ? at[1] : firstNonBlank(this.lines[r])];
  }

  /**
   * Dónde deja el cursor `<C-r>`, como `u_undoredo` de Vim: `at` es el cursor de antes del cambio (el que guarda el paso
   * de deshacer). Si cae en lo que cambió, o justo encima, vuelve ahí; si no, a la primera línea que cambió, en su
   * primer carácter que no es blanco. Si lo rehecho borró las últimas líneas, al primero que no es blanco de la última.
   */
  private redoCursor(before: string[], at: Pos, from?: number, fromSize?: number): Pos {
    const after = this.lines;
    let first = 0;
    while (first < before.length && first < after.length && before[first] === after[first]) first++;
    if (from !== undefined) first = Math.min(first, from);
    let tail = 0;
    while (
      tail < before.length - first &&
      tail < after.length - first &&
      before[before.length - 1 - tail] === after[after.length - 1 - tail]
    )
      tail++;
    const size = after.length - first - tail;
    // Si no cambió ninguna línea (un paso vacío), Vim vuelve igual al cursor guardado.
    let row = at[0];
    const near = (top: number, n: number): boolean => at[0] >= top - 1 && at[0] <= top + n;
    // Lo guardado desde `from` cuenta con sus líneas aunque queden iguales: `o<Esc>ku<C-r>` sobre líneas vacías vuelve a la 0.
    const saved = from !== undefined && fromSize !== undefined && near(from, fromSize);
    // Un paso que en neto no cambia líneas pero guardó desde `from` (`gg:t$|d<CR>u<C-r>`) también decide por las líneas.
    if (first < before.length || first < after.length || from !== undefined) row = near(first, size) || saved ? at[0] : first;
    if (row >= after.length) return [after.length - 1, firstNonBlank(after[after.length - 1])];
    return [row, at[0] === row ? at[1] : firstNonBlank(after[row])];
  }

  // ── Modo insertar ───────────────────────────────────────────────────────────

  private startInsert(kind: string, count: number, at: Pos): void {
    this.insertWithinCtrlO(kind === 'c');
    this.mode = kind === 'R' ? 'replace' : 'insert';
    this.row = at[0];
    this.col = at[1];
    this.clampCursor(true);
    this.insertSession = { kind, count, keys: [] };
    this.autoIndented = false;
    this.changeUndo = kind === 'c';
    this.beginInsert();
  }

  /**
   * `<C-o>`, como `ins_ctrl_o` y `ins_esc` de Vim: termina la inserción sin repetir su cuenta y sin volver el cursor
   * (salvo que esté después del final de la línea), y deja anotado que hay que volver a escribir.
   */
  private ctrlO(): void {
    const kind = this.mode === 'replace' ? 'R' : 'i';
    // La columna deseada queda la de insertar, medida antes de que el cursor vuelva atrás.
    const want = this.insertWant ?? this.screenCol();
    this.insertWant = null;
    const eol = this.col >= this.lineLen();
    const row = this.row;
    const before = this.arrowUsed ? undefined : this.lastChange;
    this.finishInsert(true);
    this.want = want;
    this.changeBeforeCtrlO = before;
    this.restartEdit = { kind, row, eol, depth: this.processDepth, armed: false };
  }

  /**
   * El comando de un `<C-o>` entra él mismo a insertar. Como `invoke_edit` de Vim: tecleado (`<C-o>a`), ya no hay que
   * volver a escribir después; repetido por `.` o una macro (`<C-o>.` de un `A`), sí. Un operador (`c`, `s`, `cc`,
   * también repetido) entra sin `invoke_edit` y tampoco vuelve: `<C-o>.` de un `cw` termina en normal.
   */
  private insertWithinCtrlO(byOperator: boolean): void {
    if (this.restartEdit && (byOperator || this.depth === 0)) this.restartEdit = null;
  }

  /**
   * Vuelve a escribir tras el comando de `<C-o>`, como `edit()` con `restart_edit`: si el cursor estaba después del
   * final de la línea y sigue en esa línea, o si la columna deseada quedó más allá (`<C-o>$`, `<C-o>j` desde el
   * final), vuelve después del último carácter. Cuenta como una flecha (`arrow_used`): lo que se escriba es un paso
   * de deshacer aparte y lo que repite `.` empieza en la primera tecla.
   */
  private restartInsert(): void {
    const r = this.restartEdit!;
    this.restartEdit = null;
    const line = this.lines[this.row];
    let col = this.col;
    if (((r.eol && this.row === r.row) || this.want > this.screenCol()) && col < line.length && afterCluster(line, col) === line.length) {
      col = line.length;
    }
    this.mode = r.kind === 'R' ? 'replace' : 'insert';
    this.col = col;
    this.insertSession = { kind: 'i', count: 1, keys: [] };
    this.autoIndented = false;
    this.changeUndo = false;
    this.beginInsert();
    this.arrowUsed = true;
    this.pendingUndo = this.snapshot();
    this.recordingChange = null;
    this.restartedInsert = true;
    // El comando de `<C-o>` ya dejó su columna deseada: ↑ y ↓ siguen con ella.
    this.insertWant = this.want;
  }

  /** Lo que se escriba ahora empieza en el cursor (lo que Vim guarda al entrar a insertar). */
  private beginInsert(): void {
    this.insStart = this.cursor;
    this.insStop = this.cursor;
    this.insStopFixed = false;
    this.arrowUsed = false;
    this.insEdited = false;
    this.insertWant = null;
    this.insertRegPending = 'none';
    this.insertLiteral = null;
    this.overwritten = [];
    this.heldIndent = 0;
  }

  /**
   * Antes de cambiar el texto (`stop_arrow` de Vim): si se movió el cursor con una flecha, lo escrito empieza de nuevo
   * en el cursor, y el tope de `<C-u>` y `<C-w>` queda fijo si el cursor está a su derecha y ya se había escrito algo.
   * Vim compara solo las columnas, aunque el cursor esté en otra línea.
   */
  private stopArrow(): void {
    const first = !this.insEdited || this.arrowUsed;
    if (this.arrowUsed) {
      // Una flecha corta el deshacer en dos (`start_arrow` cierra el paso, `stop_arrow` abre otro con `u_save`): lo de
      // antes de la flecha se deshace por su lado y lo de después empieza su propio paso, con el cursor aquí.
      if (this.pendingUndo) {
        if (!sameLines(this.pendingUndo.lines, this.lines) || this.changeUndo || this.insTyped) this.pushUndo(this.pendingUndo);
        this.pendingUndo = this.snapshot();
        this.changeUndo = false;
        this.insTyped = false;
      }
      // Lo que repite `.` también empieza de nuevo (`ResetRedobuff` y «1i» en `stop_arrow`): una inserción sin cuenta
      // con lo que se escriba desde aquí, empezando por la tecla que llegó (ya anotada en la sesión).
      if (this.insertSession && !this.replayingInsert) {
        if (!this.restartedInsert) {
          this.lastInserted = this.insertSession.keys.slice(0, -1);
          this.insertedOnce = true;
        }
        this.insertSession = { kind: 'i', count: 1, keys: this.insertSession.keys.slice(-1) };
        if (this.recordingChange || this.restartedInsert) this.recordingChange = { reg: null, count: null, keys: ['i'] };
        this.restartedInsert = false;
      }
      this.insStart = this.cursor;
      this.heldIndent = 0;
      // En modo reemplazar, lo pisado antes de la flecha ya no se devuelve: Backspace ahí solo mueve el cursor.
      this.overwritten = [];
      if (this.insStart[1] > this.insStop[1] && this.insEdited) this.insStopFixed = true;
      this.arrowUsed = false;
    }
    if (first) {
      // El `c` que abrió la inserción ya guardó su línea para `U`.
      if (this.pendingUndo) this.keepChanged(this.pendingUndo);
      this.keepLine(this.row, this.lines[this.row], this.cursor);
    }
    // Deshacer una inserción deja el cursor donde se cambió el texto por primera vez (`A`, `a` o `I` ya lo movieron, y
    // las flechas también), salvo que el comando ya hubiera cambiado algo antes (`cw`, `o`): ahí manda eso.
    if (!this.insEdited && this.pendingUndo && sameLines(this.pendingUndo.lines, this.lines)) {
      this.pendingUndo = { ...this.pendingUndo, cursor: this.cursor };
    }
    this.insEdited = true;
  }

  private openLine(below: boolean): void {
    const indent = indentOf(this.lines[this.row]);
    this.kept = null;
    this.dropAutoIndent();
    const at = below ? this.row + 1 : this.row;
    this.adjustVisual(at, Infinity, 1, 0);
    this.splice(at, 0, indent);
    this.mode = 'insert';
    this.row = at;
    this.col = indent.length;
    this.noteEdit([at, 0]);
    this.autoIndented = true;
  }

  /**
   * `r<CR>`: los caracteres hasta `end` se cambian por un solo salto de línea, como Enter en insertar (con la sangría
   * de la línea, que se borra si no queda nada después), y el cursor termina como al salir con Esc. Así lo hace
   * `nv_replace`: borra los caracteres y escribe el Enter con `invoke_edit`, en un solo paso de deshacer.
   */
  private replaceWithBreak(end: number): void {
    const line = this.lines[this.row];
    const before = line.slice(0, this.col);
    const after = line.slice(end).replace(/^\s+/, '');
    const indent = after ? indentOf(before) : '';
    this.lines[this.row] = before;
    this.kept = null;
    // `nv_replace` mete el Enter por `edit()`: como en `openLine`, las filas de abajo de la última selección bajan una
    // (`mark_adjust` de `open_line`) y lo que estaba en la fila partida se queda en ella.
    this.adjustVisual(this.row + 1, Infinity, 1, 0);
    this.splice(this.row + 1, 0, indent + after);
    this.noteChange([this.row, before.length], [this.row + 1, indent.length]);
    // Como al salir de `edit()`: la marca `^` (la de `gi`) queda después de la sangría de la línea nueva, o al final si
    // lo que sigue es un solo carácter de un byte (`stop_insert`, como en `finishInsert`), y el cursor uno antes.
    const mark = indent && after.length === 1 && after < '\x80' ? indent.length + 1 : indent.length;
    this.insertMark = [this.row + 1, mark];
    this.setCursor([this.row + 1, Math.max(0, mark - 1)]);
    // Sin nada después, la sangría que puso `autoindent` se borra al salir y el cursor pasa a la columna 0, pero la
    // columna deseada queda donde terminaba esa sangría, como tras `A<CR><Esc>` (`ins_esc`, ver `finishInsert`):
    // `$r<CR>k` sobre `    abc def` vuelve a la columna 4 (#207).
    if (!after) this.want = screenAt(before, indentOf(before).length);
    this.emptyDelete = 'undo';
  }

  /** Borra la sangría automática de la línea del cursor si no se escribió nada en ella (ver `autoIndented`). */
  private dropAutoIndent(): void {
    if (this.autoIndented && /^\s*$/.test(this.lines[this.row])) this.lines[this.row] = '';
    this.autoIndented = false;
  }

  private insertText(s: string): void {
    this.autoIndented = false;
    const line = this.lines[this.row];
    this.lines[this.row] = line.slice(0, this.col) + s + line.slice(this.col);
    this.noteEdit(this.cursor);
    this.col += s.length;
  }

  private insertKey(key: string): void {
    if (this.insertLiteral) {
      this.insertLiteralKey(key);
      return;
    }
    // `<C-j>` (el salto de línea de un registro que corre `@`) parte la línea como Enter, también en reemplazar.
    if (key === 'C-j' && this.insertRegPending === 'none') key = 'CR';
    // `<C-i>` es Tab. En normal las dos ya hacen lo mismo.
    if (key === 'C-i' && this.insertRegPending === 'none') key = 'Tab';
    // Una flecha a los lados que no se mueve tampoco la cambia, y `<C-o>` la lleva a su comando.
    if (!KEEP_WANT.has(key)) this.insertWant = null;
    if (this.insertRegPending !== 'none') {
      if (this.insertRegPending === 'reg' && key === 'C-r') {
        this.insertRegPending = 'literal';
        return;
      }
      this.insertRegPending = 'none';
      this.insertRegister(key);
      return;
    }
    if (key === 'Esc' || key === 'C-c') {
      this.finishInsert();
      return;
    }
    // `<C-r>` y el nombre del registro no se guardan: se guarda el texto que entra, como si se hubiera tipeado, y eso
    // es lo que repiten `.` y la cuenta (también en Vim).
    if (key === 'C-r') {
      this.insertRegPending = 'reg';
      return;
    }
    // Backspace, `<C-w>` y `<C-u>` al principio del texto no hacen nada: Vim pita y no los anota para `.` ni para la
    // cuenta (`ins_bs` sale antes de `AppendCharToRedobuff`), así que `3i<BS>a<Esc>` escribe tres `a`.
    if ((key === 'BS' || key === 'C-w' || key === 'C-u') && this.row === 0 && this.col === 0) return;
    if (key === 'C-o') {
      this.ctrlO();
      return;
    }
    if (key === 'C-a') {
      this.insertAgain();
      return;
    }
    // `<C-v>` y `<C-q>` no se guardan: se guarda el carácter que escriben, y eso repiten `.`, la cuenta y `<C-a>`.
    if (key === 'C-v' || key === 'C-q') {
      this.insertLiteral = newLiteral();
      return;
    }
    let prev = this.insLast;
    this.insLast = key;
    if (key === 'C-e' || key === 'C-y') {
      const ch = this.charBeside(key === 'C-y' ? this.row - 1 : this.row + 1);
      if (ch === null) return;
      // Desde aquí es ese carácter, como si se hubiera tipeado: es lo que repiten `.` y la cuenta.
      key = ch;
      prev = this.insLast = '';
    }
    if (!this.insStopFixed) this.insStop = this.insStart;
    // Las flechas no entran en lo que repiten `.` ni la cuenta (Vim no las anota en el redo).
    if (this.insertSession && !this.replayingInsert && !INSERT_ARROWS.has(key)) this.insertSession.keys.push(key);
    if (key === 'C-t' || key === 'C-d') {
      this.insertShift(key, prev);
      return;
    }
    if (this.mode === 'replace' && this.replaceKey(key)) return;
    const line = this.lines[this.row];
    switch (key) {
      case 'CR': {
        this.stopArrow();
        this.kept = null;
        const before = line.slice(0, this.col);
        const after = line.slice(this.col);
        const indent = indentOf(before) + ' '.repeat(this.heldIndent);
        this.heldIndent = 0;
        this.lines[this.row] = before;
        this.dropAutoIndent();
        // Las filas de abajo de la última selección bajan una (`mark_adjust` de `open_line` en Vim). Lo que estaba en la
        // fila partida se queda en ella, también lo que quedaba después del cursor.
        this.adjustVisual(this.row + 1, Infinity, 1, 0);
        this.splice(this.row + 1, 0, indent + after.replace(/^\s+/, ''));
        this.row += 1;
        this.col = indent.length;
        this.noteEdit([this.row - 1, before.length]);
        this.autoIndented = true;
        // En modo reemplazar, Enter no pisa nada: Backspace borra la sangría que puso y después une las líneas.
        if (this.mode === 'replace') {
          this.overwritten.push({ row: this.row, col: 0, len: 0, orig: /^\s*/.exec(after)![0], nl: true });
          for (let c = 0; c < indent.length; c++) this.overwritten.push({ row: this.row, col: c, len: 1, orig: '' });
        }
        return;
      }
      case 'BS':
        if (this.col > 0) {
          this.stopArrow();
          // Un carácter se borra entero: las dos mitades de un emoji y las marcas que lleva (el FE0F de ❤️, un acento
          // suelto), como `ins_bs` de Vim sin `delcombine`.
          const from = charsBefore(line, this.col, 1);
          this.lines[this.row] = line.slice(0, from) + line.slice(this.col);
          this.col = from;
          this.noteEdit(this.cursor);
          this.lowerInsStop();
        } else this.joinBack();
        return;
      case 'Del':
        this.stopArrow();
        this.autoIndented = false;
        if (this.col < line.length) {
          this.lines[this.row] = line.slice(0, this.col) + line.slice(afterCluster(line, this.col));
          this.noteEdit(this.cursor);
        } else if (this.row < this.last) {
          this.lines[this.row] = line + this.lines[this.row + 1];
          this.joinMarks(this.row, line.length);
          this.joinVisual(this.row, line.length, 0, 0);
          this.splice(this.row + 1, 1);
          this.noteEdit([this.row + 1, 0]);
        }
        return;
      case 'Tab':
        this.stopArrow();
        this.insertText(SHIFT);
        return;
      case 'C-w':
      case 'C-u':
        if (this.col === 0) this.joinBack();
        else this.deleteBack(key === 'C-u');
        return;
      case 'Left':
        if (this.col > 0) {
          this.insertWant = null;
          this.col = charsBefore(line, this.col, 1);
          this.autoIndented = false;
          this.arrowUsed = true;
        }
        return;
      case 'Right':
        if (this.col < line.length) {
          this.insertWant = null;
          this.col = afterCluster(line, this.col);
          this.autoIndented = false;
          this.arrowUsed = true;
        }
        return;
      case 'Up':
      case 'Down': {
        const r = key === 'Up' ? this.row - 1 : this.row + 1;
        if (r < 0 || r > this.last) return;
        // La columna que se busca es la de la primera flecha, aunque una línea corta de en medio no llegue.
        this.insertWant ??= this.screenCol();
        this.dropAutoIndent();
        this.row = r;
        this.col = colAtScreen(this.lines[r], this.insertWant);
        this.arrowUsed = true;
        return;
      }
    }
    if ([...key].length === 1) {
      this.stopArrow();
      this.insertText(key);
    }
  }

  /**
   * La tecla que sigue a `<C-v>` al insertar o reemplazar (`literalStep`): lo que escribe entra carácter por carácter,
   * como si se tecleara, sin que Esc, Enter, Tab ni las teclas de Ctrl hagan lo suyo (`ia<C-v><Esc>` escribe `^[`). El
   * carácter 0 es un NUL (`^@`), también tras `<C-v><C-j>`, que entonces no parte la línea. La tecla que corta una
   * cuenta hace lo suyo después (`ia<C-v>1<Esc>` sale a normal).
   */
  private insertLiteralKey(key: string): void {
    const got = literalStep(this.insertLiteral!, key);
    if (!got) return;
    this.insertLiteral = null;
    const text = got.text === '\n' ? '\0' : got.text;
    const chars = [...text];
    if (this.mode === 'replace' && chars.length > 1) {
      // El nombre de una tecla (`<Left>`) pisa un solo carácter, como Tab; lo que repite `.` son sus letras, que pisan
      // una cada una (`R<C-v><Up>b<Esc>.`).
      this.insLast = '';
      if (!this.insStopFixed) this.insStop = this.insStart;
      if (this.insertSession && !this.replayingInsert) this.insertSession.keys.push(...chars);
      this.stopReplace();
      this.overwrite(text);
    } else {
      // Lo que repiten `.`, la cuenta, `<C-a>` y `".` es `<C-v>` con el carácter, como en Vim (`a^VA`): así un `0` o un
      // `^` escritos así no se toman por `0<C-d>` ni `^<C-d>`. Tras una flecha, Vim empieza otro redo al escribir
      // (`stop_arrow`) y pierde el `<C-v>` que ya había anotado: el primer carácter queda como tecla, y al repetirlo hace
      // lo suyo (`a<Left><C-v><Esc>b<Esc>.` sale de insertar en el Esc).
      let raw = this.arrowUsed;
      for (const ch of chars) {
        this.insertKey(ch);
        this.insLast = '';
        // `stopArrow` pudo cambiar la sesión: el carácter quedó al final de la nueva.
        const s = this.insertSession;
        if (s && !this.replayingInsert) s.keys.splice(-1, 1, ...literalKeys(ch, raw));
        raw = false;
      }
    }
    if (got.cut) this.insertKey(key);
  }

  /** `<C-a>`: vuelve a escribir lo de la última inserción, tecla por tecla (`stuff_inserted` de Vim). */
  private insertAgain(): void {
    // Tras una flecha, la última inserción es lo escrito antes de ella.
    const keys = this.arrowUsed && this.insertSession && !this.restartedInsert ? this.insertSession.keys : this.lastInserted;
    if (keys.length === 0) {
      this.message = 'Todavía no hay nada escrito antes para repetir';
      // Antes de la primera inserción es un error, como E29 de Vim: corta una macro o un `:normal`.
      if (!this.insertedOnce) {
        this.fail();
        return;
      }
    }
    if (keys.length > MAX_AGAIN) {
      this.message = 'Lo último que escribiste es demasiado largo para repetirlo aquí';
      this.fail();
      return;
    }
    // Una tecla que sale de insertar (un Esc que se escribió con `<C-v>` tras una flecha) deja el resto para normal, como
    // en Vim, que lo mete en la entrada.
    for (const k of [...keys]) {
      if (this.mode === 'insert' || this.mode === 'replace') this.insertKey(k);
      else this.process(k);
    }
    this.insLast = '';
  }

  /** El carácter de otra línea en la columna de pantalla del cursor, que copian `<C-y>` (arriba) y `<C-e>` (abajo). */
  private charBeside(row: number): string | null {
    if (row < 0 || row > this.last) return null;
    const line = this.lines[row];
    const want = this.screenCol();
    const col = colAtScreen(line, want);
    return col < line.length ? charAt(line, col) ?? null : null;
  }

  /**
   * `<C-t>` y `<C-d>`: la sangría de la línea sube o baja al múltiplo siguiente, y el cursor sigue sobre el mismo texto
   * (`change_indent` de Vim). `0<C-d>` la quita entera y `^<C-d>` también, pero la devuelve en la línea siguiente; el
   * `0` o el `^` no quedan escritos.
   */
  private insertShift(key: string, prev: string): void {
    this.stopArrow();
    this.insTyped = true;
    const clear = key === 'C-d' && (prev === '0' || prev === '^') && this.col > 0;
    if (clear) {
      if (this.mode === 'replace') this.restoreBack();
      else {
        const line = this.lines[this.row];
        this.col -= 1;
        this.lines[this.row] = line.slice(0, this.col) + line.slice(this.col + 1);
      }
    }
    const line = this.lines[this.row];
    const old = indentOf(line);
    const width = screenAt(old, old.length);
    this.heldIndent = clear && prev === '^' ? width : 0;
    const size = SHIFT.length;
    const next = clear ? 0 : key === 'C-t' ? (Math.floor(width / size) + 1) * size : Math.max(0, (Math.ceil(width / size) - 1) * size);
    const text = line.slice(old.length);
    this.lines[this.row] = ' '.repeat(next) + text;
    const inIndent = this.col < old.length;
    const from = this.col;
    const col = inIndent ? Math.max(0, next - (width - screenAt(line, this.col))) : this.col + next - old.length;
    this.col = col;
    if (this.mode === 'replace') this.shiftOverwritten(from, col, from <= old.length);
    // Lo que Vim corre de `Insstart` depende de si el cursor estaba después de la sangría.
    const less = from > old.length ? old.length - next : Infinity;
    if (this.row === this.insStart[0] && this.insStart[1] !== 0) {
      this.insStart = [this.row, this.insStart[1] <= less ? 0 : this.insStart[1] - less];
    }
    if (text !== '') this.autoIndented = false;
    this.noteEdit([this.row, 0]);
  }

  /** Lo pisado en modo reemplazar, cuando la sangría de la línea cambió y el cursor pasó de `from` a `to`. */
  private shiftOverwritten(from: number, to: number, inIndent: boolean): void {
    if (!inIndent) {
      for (const o of this.overwritten) if (o.row === this.row && !o.nl) o.col += to - from;
      return;
    }
    for (let c = from; c < to; c++) this.overwritten.push({ row: this.row, col: c, len: 1, orig: '' });
    while (this.overwritten.length > 0) {
      const top = this.overwritten.at(-1)!;
      if (top.nl || top.row !== this.row || top.col < to) break;
      this.overwritten.pop();
    }
  }

  /** Backspace, `<C-w>` o `<C-u>` al principio de una línea: la une con la de arriba. */
  private joinBack(): void {
    if (this.row === 0) return;
    this.stopArrow();
    const line = this.lines[this.row];
    const prevLen = this.lineLen(this.row - 1);
    // Si se escribía desde el principio de esta línea, lo escrito pasa a empezar donde se unen (Vim mueve `Insstart`).
    if (this.row === this.insStart[0]) this.insStart = [this.row - 1, prevLen];
    this.autoIndented = false;
    this.lines[this.row - 1] += line;
    this.joinMarks(this.row - 1, prevLen);
    // La última selección sigue a la línea unida, como con `J` (`do_join` de Vim).
    this.joinVisual(this.row - 1, prevLen, 0, 0);
    this.splice(this.row, 1);
    this.row -= 1;
    this.col = prevLen;
    this.noteEdit([this.row + 1, 0]);
  }

  /**
   * `<C-w>` (una palabra) y `<C-u>` (la línea) en modo insertar, como `ins_bs` de Vim: borran hacia atrás al menos un
   * carácter y se detienen donde empezó lo escrito (`insStop`); otro toque sigue con lo de antes. `<C-u>` además se
   * detiene en la sangría (con `autoindent`, que este editor tiene siempre).
   */
  private deleteBack(wholeLine: boolean): void {
    this.stopArrow();
    const p = this.backStop(wholeLine);
    const line = this.lines[this.row];
    this.lines[this.row] = line.slice(0, p) + line.slice(this.col);
    this.col = p;
    this.noteEdit(this.cursor);
    this.lowerInsStop();
  }

  /** Hasta qué columna borran `<C-w>` (una palabra) o `<C-u>` (la línea) desde el cursor; ver `deleteBack`. */
  private backStop(wholeLine: boolean): number {
    const line = this.lines[this.row];
    const indent = indentOf(line).length;
    const mincol = wholeLine && indent < this.col ? indent : 0;
    let p = this.col;
    let cls: number | null = null;
    do {
      // Un carácter entero por paso: un emoji se borra con sus dos mitades y es una palabra aparte, y una marca
      // combinante va con el carácter de antes y toma su clase (#207).
      const start = charsBefore(line, p, 1);
      const ch = charAt(line, start) ?? '';
      if (!wholeLine) {
        const space = /\s/.test(ch);
        if (cls === null) {
          if (!space) cls = charClass(ch, false);
        } else if (space || charClass(ch, false) !== cls) break;
      }
      p = start;
    } while (p > mincol && !(this.row === this.insStop[0] && p === this.insStop[1]));
    return p;
  }

  /**
   * Una tecla en modo reemplazar (`:h Replace-mode`): un carácter pisa el que está debajo (al final de la línea,
   * agrega); Backspace, `<C-w>` y `<C-u>` devuelven lo pisado y borran lo agregado, y antes de donde empezó lo escrito
   * solo mueven el cursor (como Vim con `backspace=indent,eol,start`). Devuelve false si la tecla es como en insertar.
   */
  private replaceKey(key: string): boolean {
    switch (key) {
      case 'BS':
        this.stopReplace();
        this.restoreBack();
        this.lowerInsStop();
        return true;
      case 'C-w':
      case 'C-u': {
        this.stopReplace();
        if (this.col === 0) {
          this.restoreBack();
          return true;
        }
        const p = this.backStop(key === 'C-u');
        while (this.col > p) this.restoreBack();
        this.lowerInsStop();
        return true;
      }
      case 'Del':
        // Supr borra como en insertar, pero también deja su paso de deshacer aunque no haya nada que borrar.
        this.stopReplace();
        return false;
      case 'Tab':
        // Como en Vim, Tab pisa un solo carácter (con `expandtab`, sus espacios son una entrada: Backspace lo devuelve).
        this.stopReplace();
        this.overwrite(SHIFT);
        return true;
    }
    if ([...key].length !== 1) return false;
    this.stopReplace();
    this.overwrite(key);
    return true;
  }

  /**
   * `stopArrow` para modo reemplazar. Lo que hace algo ahí deja su paso de deshacer aunque el texto quede igual (pisar
   * una letra con la misma, un Backspace que solo retrocede): Vim lo guarda antes de mirar (`u_save` en `stop_arrow`).
   */
  private stopReplace(): void {
    this.stopArrow();
    this.insTyped = true;
  }

  /** Pisa el carácter del cursor (un punto de código entero) con `s` (uno o, con Tab, varios), o lo agrega al final. */
  private overwrite(s: string): void {
    this.autoIndented = false;
    const line = this.lines[this.row];
    // `parseKeys` parte un carácter fuera del plano básico en sus dos mitades: la segunda completa la primera, que ya
    // pisó un carácter, y no pisa otro.
    const top = this.overwritten.at(-1);
    const low = /^[\uDC00-\uDFFF]$/.test(s) && /[\uD800-\uDBFF]/.test(line[this.col - 1] ?? '');
    if (low && top && top.row === this.row && top.col + top.len === this.col) {
      this.lines[this.row] = line.slice(0, this.col) + s + line.slice(this.col);
      top.len += 1;
      this.col += 1;
      return;
    }
    this.noteEdit(this.cursor);
    // Pisa el carácter con sus marcas combinantes (el FE0F de ❤️, un acento suelto), como Vim: no las deja sueltas.
    const orig = this.col < line.length ? line.slice(this.col, afterCluster(line, this.col)) : '';
    this.lines[this.row] = line.slice(0, this.col) + s + line.slice(this.col + orig.length);
    this.overwritten.push({ row: this.row, col: this.col, len: s.length, orig });
    this.col += s.length;
  }

  /** Un Backspace en modo reemplazar: devuelve lo último pisado justo antes del cursor, o solo retrocede. */
  private restoreBack(): void {
    // Dentro de la línea, la sangría automática sigue contando hasta la columna 1 (`lowerInsStop`), como en insertar:
    // Vim apaga `did_ai` al final de `ins_bs` solo si el cursor quedó ahí (#207).
    const top = this.overwritten.at(-1);
    if (this.col === 0) {
      this.autoIndented = false;
      if (top?.nl && top.row === this.row) {
        // Al unir vuelve también el espacio del principio que Enter le quitó a la línea partida.
        this.overwritten.pop();
        this.lines[this.row] = top.orig + this.lines[this.row];
        this.joinBack();
      } else if (this.row > 0) {
        // Una línea que no partió Enter no se une: el cursor pasa al final de la de arriba, y si ahí empezaba lo
        // escrito, ahora empieza ahí (Vim baja `Insstart` igual que al unir): `<C-u>` y `<C-w>` se detienen en él.
        if (this.row === this.insStart[0]) this.insStart = [this.row - 1, this.lineLen(this.row - 1)];
        this.row -= 1;
        this.col = this.lineLen();
      }
      return;
    }
    const line = this.lines[this.row];
    if (top && !top.nl && top.row === this.row && top.col + top.len === this.col) {
      this.overwritten.pop();
      this.lines[this.row] = line.slice(0, top.col) + top.orig + line.slice(this.col);
      this.col = top.col;
      return;
    }
    this.col = charsBefore(line, this.col, 1);
  }

  /** Si se borró antes del tope de `<C-u>` y `<C-w>`, el tope baja al cursor (Vim, al final de `ins_bs`). */
  private lowerInsStop(): void {
    // Borrada la sangría automática (o casi), lo que venga ya no lo es.
    if (this.col <= 1) this.autoIndented = false;
    if (this.row === this.insStop[0] && this.col < this.insStop[1]) this.insStop = [this.row, this.col];
  }

  /**
   * `".p` y sus parientes, como `do_put` de Vim con el registro `.`: no pone un texto, sino que entra a insertar (`a`, o
   * `i` con `P`), vuelve a escribir lo último que se escribió, tecla por tecla y tantas veces como diga la cuenta, y sale.
   * Así `u` lo deshace de una vez, `.` lo repite y lo escrito pasa a ser lo último. Con `gp`, el cursor queda después.
   */
  private putInserted(before: boolean, n: number, after: boolean): void {
    const keys = this.lastInserted;
    if (keys.length === 0) {
      this.message = 'Todavía no escribiste nada que poner';
      this.fail();
      return;
    }
    // Lo escrito puede traer otro `".p` (con `<C-o>`): se corta, como un registro que se trae a sí mismo.
    if (this.regDepth > 20) return this.fail();
    if (keys.length * n > MAX_AGAIN) {
      this.message = 'Lo último que escribiste es demasiado largo para repetirlo aquí';
      this.fail();
      return;
    }
    // Tras `<C-o>`, el Esc de lo que se vuelve a escribir no corta la vuelta a insertar: en Vim son teclas metidas,
    // como las de una macro.
    const restart = this.restartEdit;
    this.regDepth++;
    try {
      const all = [before ? 'i' : 'a', ...Array.from({ length: n }, () => keys).flat(), 'Esc'];
      if (after && this.lineLen(this.row) > 0) all.push('l');
      for (const key of all) {
        this.process(key);
        if (this.failed) break;
      }
    } finally {
      this.regDepth--;
    }
    if (restart && !this.restartEdit && this.mode === 'normal' && !this.failed) {
      this.restartEdit = restart;
      this.restartInsert();
    }
  }

  /** Si el registro es de los que solo se leen: avisa y falla. */
  private refusesWrite(reg: string | null): boolean {
    if (!readOnlyReg(reg)) return false;
    this.message = `El registro ${reg} solo se lee: ponlo con p`;
    this.fail();
    return true;
  }

  /**
   * Un operador del modo normal en un registro que solo se lee (`":dw`, `"/cw`, `".yy`), como `do_pending_operator` de
   * Vim: el movimiento ya corrió y el cursor queda donde empieza lo que tomó (`":db` vuelve al principio de la palabra),
   * pero `op_delete` y `op_yank` fallan sin tocar el texto. `c` igual entra a insertar ahí (`op_change` sigue después de
   * `op_delete`), y `d`, como un borrado de nada, queda como lo que repite `.`, sin paso de deshacer. Un rango vacío
   * (`":X` en la columna 0, `":x` en una línea vacía) no llega aquí: `op_delete` lo mira antes que el registro y deja su
   * paso de deshacer vacío, como con cualquier registro.
   */
  private refuseOperator(op: string, reg: string | null, at: Pos): void {
    this.refusesWrite(reg);
    this.setCursor(at);
    if (op === 'c') {
      this.startInsert('c', 1, at);
      // No borró nada: si tampoco se escribe nada, no queda paso de deshacer (`op_delete` sale antes de su `u_save`).
      this.changeUndo = false;
      this.refusedInsert = true;
    } else if (op === 'd') this.emptyDelete = 'redo';
  }

  /** Lo copiado por caracteres que `]p` puso `n` veces en `row`: la sangría cambia solo en las líneas que agregó debajo. */
  private indentGrown(row: number, n: number, val: Register, here: string): void {
    const grown = val.linewise || val.block ? 0 : n * (val.text.split('\n').length - 1);
    if (grown === 0) return;
    const last = row + grown;
    const was = this.lineLen(last);
    this.lines.splice(row + 1, grown, ...likeIndent(this.lines.slice(row + 1, last + 1), here));
    // `']` sigue al último carácter puesto, que se corrió con la sangría.
    if (this.putSpan?.[1][0] !== last) return;
    this.putSpan = [this.putSpan[0], [last, Math.max(0, this.putSpan[1][1] + this.lineLen(last) - was)]];
    this.noteChange(...this.putSpan);
  }

  /**
   * Un `p` que no pegó nada es igual lo que repite `.`: Vim anota el comando (`prep_redo_cmd`) antes de mirar el registro,
   * así que `dd"ap.` no vuelve a borrar. Con un registro común vacío, `do_put` además deja un paso de deshacer vacío
   * (`x"apu` no deshace la `x`); `:`, `/`, `%` y `#` salen antes (`get_spec_reg`), sin él.
   */
  private afterFailedPut(reg: string | null): void {
    if (this.failed) this.emptyDelete = reg !== null && ':/%#'.includes(reg) ? 'redo' : 'step';
    // `"_p` no pega nada sin fallar, pero también pasa por `prep_redo_cmd` y por el `u_save` vacío de `do_put`.
    else if (reg === '_') this.emptyDelete = 'step';
  }

  /** `C` o `s` en una línea vacía: no hay nada que borrar, y se escribe. En un registro que solo se lee, falla igual. */
  private emptyChange(reg: string | null): void {
    if (readOnlyReg(reg)) this.refuseOperator('c', reg, this.cursor);
    else this.startInsert('c', 1, this.cursor);
  }

  /**
   * Lo que tiene un registro. `:` es el último comando, `/` la última búsqueda y `.` lo último que se escribió (con sus
   * teclas, como Vim: Backspace es un carácter más): solo se leen.
   */
  private readRegister(name: string): Register | undefined {
    // `%` y `#` son el nombre del archivo y el del anterior: aquí no hay archivo, y en Vim sin nombre no pegan nada.
    if (name === '%' || name === '#') return undefined;
    if (name !== ':' && name !== '/' && name !== '.') return this.registers[name];
    const text =
      name === '/' ? this.lastSearch?.pattern : name === '.' ? keysToText(this.lastInserted) : this.lastCmdline?.slice(1, -1).join('');
    return text ? { text, linewise: false } : undefined;
  }

  /**
   * `<C-r>{registro}`: escribe lo que tiene el registro como si se tipeara, con la sangría automática en cada salto de
   * línea. Un registro de líneas termina en salto de línea. Una mayúscula lee la minúscula, `/` es la última búsqueda, y
   * un registro vacío o desconocido no escribe nada (la tecla se consume igual).
   */
  private insertRegister(name: string): void {
    // `<C-r>.` vuelve a escribir lo último tecla por tecla, como `<C-a>` (`insert_reg` de Vim llama a `stuff_inserted`).
    if (name === '.') {
      this.insertAgain();
      return;
    }
    let text: string | undefined;
    if ([...name].length === 1) {
      const reg = this.readRegister(regName(name));
      if (reg) text = reg.linewise ? reg.text + '\n' : reg.text;
    }
    // Un registro que se trae a sí mismo no termina nunca en Vim: se corta.
    if (this.regDepth > 20) return;
    this.regDepth++;
    try {
      // El Esc de una macro termina de insertar, y lo que sigue son comandos: el primero que falla corta el resto.
      for (const key of textToKeys(text ?? '')) {
        this.process(key);
        if (this.failed) break;
      }
    } finally {
      this.regDepth--;
    }
  }

  private finishInsert(ctrlO = false): void {
    const s = this.insertSession;
    this.insertRegPending = 'none';
    this.insertLiteral = null;
    // Al volver de `<C-o>` sin escribir nada, lo último sigue siendo lo de antes.
    if (s && !this.replayingInsert && (!this.restartedInsert || s.keys.length > 0)) {
      this.lastInserted = s.keys;
      this.insertedOnce = true;
    }
    this.insLast = '';
    // Con una flecha recién usada (sin escribir nada después) la cuenta no se repite, como en Vim (`ins_esc`), y con
    // `<C-o>` tampoco (`count = 0`).
    if (s && s.count > 1 && !this.replayingInsert && !this.arrowUsed && !ctrlO) {
      this.replayingInsert = true;
      for (let i = 1; i < s.count; i++) {
        // `start_redo_ins` de Vim repite `o` y `O` metiendo un salto de línea donde quedó el cursor, como un Enter, y no
        // abriendo una línea abajo: tras `<Del>` el Enter parte la línea unida (`2o<Del><Esc>` sobre `    ab\n    cd`).
        // El Enter corre la última selección como `openLine`.
        if (s.kind === 'o' || s.kind === 'O') this.insertKey('CR');
        for (const k of s.keys) this.insertKey(k);
      }
      this.replayingInsert = false;
    }
    // `stop_insert` de Vim: tras un Enter que sangró la línea (sin flechas ni nada escrito después), lleva el cursor al
    // final si está sobre el último carácter. Lo mira por bytes (`tpos.col++`), así que solo pasa con un carácter de un
    // byte: con é o un emoji no llega al final. Esc retrocede después, y el cursor queda sobre ese carácter (#207).
    // `ins_esc` de Vim: si `stop_insert` movió el cursor (borró la sangría automática que quedó sola, o lo llevó al
    // final), la columna deseada queda la de antes de Esc, la que tomó `update_curswant` en la última vuelta: tras
    // `A<CR><Esc>` sobre una línea con 4 de sangría, `j` vuelve a la columna 4 y no a la 0 (#207).
    const colBefore = this.col;
    const lineBefore = this.lines[this.row];
    const wantBefore = this.screenCol();
    if (!ctrlO && this.autoIndented && !this.arrowUsed) {
      const line = this.lines[this.row];
      const ch = line[this.col];
      if (this.col === line.length - 1 && ch < '\x80' && ch !== ' ' && ch !== '\t') this.col += 1;
    }
    this.dropAutoIndent();
    // `dropAutoIndent` vacía la línea sin mover `col` (lo corrige `clampCursor`): el borrado se ve en el texto. Hace las
    // veces del `temp == curwin->w_cursor.col` de `ins_esc`.
    const moved = this.col !== colBefore || (colBefore > 0 && this.lines[this.row] !== lineBefore);
    const keepWant = !ctrlO && moved;
    this.insertMark = this.cursor;
    this.span = [this.insStart, this.cursor];
    this.mode = 'normal';
    // Al salir, el cursor vuelve un carácter entero: con un emoji, sus dos mitades (si no, quedaría entre ellas y `.`
    // metería medio emoji).
    // Con `<C-o>` solo vuelve si está después del final de la línea, y la columna deseada queda la de insertar: un
    // `<C-o>j` desde el final de una línea vuelve a escribir al final de la de abajo (`curswant` de Vim).
    if (this.col > 0 && (!ctrlO || this.col >= this.lineLen())) this.col -= widthBefore(this.lines[this.row], this.col);
    this.clampCursor(false);
    if (keepWant) this.want = wantBefore;
    else this.wantHere();
    this.finishBlockInsert();
    if (this.recordingChange && s) {
      this.lastChange = { ...this.recordingChange, keys: [...this.recordingChange.keys, ...s.keys, 'Esc'] };
    }
    this.recordingChange = null;
    this.restartedInsert = false;
    if (this.pendingUndo) {
      // Lo que se escribió y se borró antes de salir (`ia<BS><Esc>`) también deja su paso, aunque el texto quede igual:
      // Vim guarda el deshacer con el primer carácter (`u_save` en `ins_char`), no al salir.
      if (!sameLines(this.pendingUndo.lines, this.lines) || this.changeUndo || this.insTyped) this.pushUndo(this.pendingUndo);
      this.pendingUndo = null;
    }
    this.changeUndo = false;
    this.insTyped = false;
    this.insertSession = null;
    this.overwritten = [];
  }

  // ── Modo visual ─────────────────────────────────────────────────────────────

  private ordered(a: Pos, b: Pos): [Pos, Pos] {
    return cmpPos(a, b) <= 0 ? [a, b] : [b, a];
  }

  private exitVisual(): void {
    this.rememberVisual();
    this.mode = 'normal';
    this.clampCursor(false);
  }

  /**
   * Entra a visual, como `nv_visual` de Vim. Con una cuenta y un operador visual antes (`vlld` y luego `3v`), toma la
   * misma cantidad desde el cursor, multiplicada, y en el modo de entonces, sea cual sea la tecla: las mismas líneas
   * por la cuenta y, en una línea o en un bloque, el mismo ancho por la cuenta. Sin un operador antes, `3v` y `3<C-v>`
   * toman tres caracteres (como `2l`, hasta el salto de línea) y `3V` tres líneas (como `2j`); si no se puede mover
   * nada, falla, pero la selección queda.
   */
  private startVisual(target: Mode, count: number | null): void {
    const r = this.resel;
    this.visualAnchor = this.cursor;
    if (count === null || !r) {
      this.mode = target;
      if (count === null || count < 2) return;
      const res = this.evalMotion(target === 'visual-line' ? 'j' : 'l', undefined, count - 1, false);
      if (!res) {
        this.fail();
        return;
      }
      this.setCursor(res.pos, target === 'visual-line');
      return;
    }
    this.mode = r.mode;
    // La columna de partida es la del cursor en la línea donde estaba. Sobre un tab, Vim usa la que ya tenía calculada
    // en normal, la última, si la columna deseada salió de ahí (tras `l`, `0` o `w`); si el cursor llegó con `j` o `k`,
    // la calcula ya en visual, y es la primera.
    const here = this.lines[this.row];
    const last = screenAt(here, this.col, true);
    const from = here[this.col] === '\t' && this.want === last ? last : screenAt(here, this.col);
    if (r.mode !== 'visual' || r.lines > 1) {
      const row = Math.min(this.last, this.row + r.lines * count - 1);
      this.setCursor([row, this.byteColIn(row)], true);
    }
    if (r.cols === Infinity) {
      this.want = Infinity;
      this.setCursor([this.row, this.lineLen()], true);
      return;
    }
    if (r.mode === 'visual-line') {
      this.wantHere();
      return;
    }
    const want = r.mode === 'visual' && r.lines > 1 ? r.cols : from + r.cols * count - 1;
    this.setCursor([this.row, colAtScreen(this.lines[this.row], want)], true);
    // En un bloque, la columna deseada queda en la calculada; por caracteres, sale de donde cayó el cursor
    // (`w_set_curswant`): tras `vly5v` al final de una línea corta, `j` no salta a la columna 5.
    this.want = r.mode === 'visual-block' ? want : this.screenCol();
  }

  /**
   * Anota lo que toma un operador en visual, para que una cuenta antes de `v` lo vuelva a tomar (`startVisual`). No al
   * repetirlo con `.`, como en Vim. `I` y `A` fuera de un bloque cuentan como por líneas, igual que `D`, `X`, `Y`, `C`,
   * `S` y `R` por caracteres, y `S` y `R` en un bloque (Vim los pasa a `V`); `D` y `C` en un bloque llegan hasta el final
   * de cada línea (`toEol`), como tras `$`.
   */
  private noteResel(mode: Mode = this.mode, toEol = false): void {
    if (this.repeatingVisual || this.repeatRect) return;
    if (this.mode !== 'visual' && this.mode !== 'visual-line' && this.mode !== 'visual-block') return;
    if (this.mode === 'visual-block') {
      const { top, bottom, left, right } = this.blockRect();
      this.resel = { mode, lines: bottom - top + 1, cols: right === Infinity || toEol ? Infinity : right - left + 1 };
      return;
    }
    // Lo mismo que `.` repite (`visualChange`), salvo tras `$`, que también vale por líneas (`V$y` y luego `2V`).
    const { lines, cols } = this.visualChange('', this.selection!);
    this.resel = { mode, lines, cols: this.want === Infinity ? Infinity : cols };
  }

  /** Guarda la selección que termina (al salir o antes de un operador), como `b_visual` de Vim. */
  private rememberVisual(): void {
    if (this.repeatingVisual || this.keepVisual) return;
    if (this.mode !== 'visual' && this.mode !== 'visual-line' && this.mode !== 'visual-block') return;
    this.lastVisual = { start: this.visualAnchor, end: this.cursor, mode: this.mode, want: this.want };
  }

  /**
   * `gv`, como `nv_gv_cmd` de Vim: vuelve a seleccionar la última selección, en su modo y con su columna deseada (tras
   * `$`, hasta el final de cada línea). Desde visual, la cambia por la actual, que pasa a ser la última. Un final en una
   * fila o una columna que ya no existe queda en la última, uno a mitad de un emoji queda en su principio, y el cursor puede quedar sobre el salto de línea.
   */
  private reselectVisual(): void {
    const v = this.lastVisual;
    // Si la selección empezaba en una línea que ya no existe (se borraron las de abajo), Vim falla.
    if (!v || v.start[0] > this.last || v.noStart || v.noEnd) {
      this.fail();
      return;
    }
    if (this.mode === 'visual' || this.mode === 'visual-line' || this.mode === 'visual-block') {
      this.lastVisual = { start: this.visualAnchor, end: this.cursor, mode: this.mode, want: this.want };
    }
    const clamp = ([r, c]: Pos): Pos => {
      const row = Math.min(r, this.last);
      return [row, charStart(this.lines[row], Math.min(c, this.lineLen(row)))];
    };
    this.mode = v.mode;
    this.visualAnchor = clamp(v.start);
    [this.row, this.col] = clamp(v.end);
    this.want = v.want;
  }

  /**
   * Corre la última selección cuando se borran o se agregan líneas, como `mark_adjust` de Vim con `b_visual`: una fila
   * entre `r1` y `r2` pasa a `r1` (si `amount` es null, porque se borró) o se corre `amount`; una de más abajo, `after`.
   */
  private adjustVisual(r1: number, r2: number, amount: number | null, after: number): void {
    const v = this.lastVisual;
    if (!v) return;
    if (this.visualBeforeChange === undefined) this.visualBeforeChange = v;
    const move = ([r, c]: Pos): Pos =>
      r >= r1 && r <= r2 ? [amount === null ? r1 : r + amount, c] : r > r2 ? [r + after, c] : [r, c];
    this.lastVisual = { ...v, start: move(v.start), end: move(v.end) };
  }

  /**
   * Un borrado por caracteres que toma varias líneas, como `op_delete` de Vim: borra las del medio (`del_lines`) y junta
   * la última con la primera (`do_join`), así que lo que estaba en ellas pasa a la primera, corrido tanto como lo que
   * quedó de ella. La columna no se corrige por lo borrado de la última línea: Vim tampoco lo hace.
   */
  private adjustVisualJoin(start: Pos, endRow: number): void {
    const v = this.lastVisual;
    if (!v || endRow <= start[0]) return;
    if (this.visualBeforeChange === undefined) this.visualBeforeChange = v;
    const move = ([r, c]: Pos): Pos =>
      r > start[0] && r <= endRow ? [start[0], c + start[1]] : r > endRow ? [r - (endRow - start[0]), c] : [r, c];
    this.lastVisual = { ...v, start: move(v.start), end: move(v.end) };
  }

  private visualKey(typed: string): void {
    // En visual, `<Del>` también borra la última cifra de la cuenta; si no, es `x` (`v_visop`), con su registro.
    if (typed === 'Del' && countTail(this.pending)) {
      this.pending.pop();
      return;
    }
    const key = typed === 'Del' && onlyPrefix(this.pending) ? 'x' : typed;
    this.pending.push(key);
    const keys = this.pending;
    let [count, i] = parseCount(keys, 0);
    let reg: string | null = null;
    // La cuenta también puede ir después del registro (`"a3>`), y si hay varias se multiplican; con dos registros
    // seguidos (`"_"bd`) manda el último, como en normal.
    while (keys[i] === '"') {
      if (i + 1 >= keys.length) return;
      reg = keys[i + 1];
      i += 2;
      const [c2, j] = parseCount(keys, i);
      if (c2 !== null) count = Math.min(MAX_COUNT, (count ?? 1) * c2);
      i = j;
    }
    if (i >= keys.length) return;
    const k = keys[i];
    const rest = keys.length - i;
    const done = () => {
      this.pending = [];
    };

    if (k === 'Esc' || k === 'C-c') {
      done();
      this.exitVisual();
      // Como `nv_esc` de Vim (`w_set_curswant`): la columna deseada pasa a ser la del cursor, también tras `$` o `gn`.
      this.wantHere();
      return;
    }
    // `<C-q>` es `<C-v>` también en visual: cambia a bloque, o sale si ya lo era.
    if (k === 'v' || k === 'V' || k === 'C-v' || k === 'C-q') {
      done();
      const target: Mode = k === 'v' ? 'visual' : k === 'V' ? 'visual-line' : 'visual-block';
      if (this.mode === target) this.exitVisual();
      else this.mode = target;
      return;
    }
    // `O` en un bloque va a la otra esquina de la misma línea; fuera de un bloque es `o`, como en Vim.
    if (k === 'o' || (k === 'O' && this.mode !== 'visual-block')) {
      done();
      const to = this.visualAnchor;
      // Sin nada que cambiar, la columna deseada es la que ya se veía: sobre un tab, la última (Vim no recalcula
      // `w_virtcol` si el cursor no se movió).
      if (cmpPos(to, this.cursor) === 0) {
        this.want = screenAt(this.lines[this.row], this.col, this.lines[this.row][this.col] === '\t');
        return;
      }
      this.visualAnchor = this.cursor;
      this.setCursor(to);
      return;
    }
    if (k === 'O') {
      done();
      this.swapBlockCorners();
      return;
    }
    // `<C-a>` y `<C-x>` (y con `g`, de a más) suman en cada línea de la selección, en cualquiera de los tres modos.
    if (k === 'C-a' || k === 'C-x' || (k === 'g' && (keys[i + 1] === 'C-a' || keys[i + 1] === 'C-x'))) {
      done();
      this.visualAddSub(k === 'g' ? 'g' + keys[i + 1] : k, count ?? 1);
      return;
    }
    // `q` en visual es la de normal (`nv_record` de Vim): cierra la grabación y la selección sigue (`qqvq@q` graba `v`),
    // o abre una con el registro siguiente y graba lo que se haga con la selección (`vqad`).
    if (k === 'q') {
      // Mientras corre un registro (`@`, no `:normal`), Vim no graba ni cierra (`reg_executing`), y la `q` no espera
      // el registro: `vqcd` dentro de `@b` no abre nada y la `c` sigue siendo un comando.
      if (this.executingReg > 0) {
        done();
        return;
      }
      if (this.macroRec) {
        done();
        // Fuera de normal, `feed` ya grabó esta `q`: no es de la macro.
        this.stopRecording(true);
        return;
      }
      if (rest < 2) return;
      done();
      const arg = keys[i + 1];
      if (/^[a-z0-9"]$/i.test(arg)) {
        this.macroRec = { reg: arg, keys: [] };
        this.message = `grabando @${arg}`;
      }
      return;
    }
    // `@` también (`nv_at`): las teclas del registro llegan a la selección, con la cuenta (`vl@q`, `vl2@q`, `vl@@`).
    if (k === '@') {
      if (rest < 2) return;
      done();
      const arg = keys[i + 1];
      this.playMacro(arg === '@' ? this.lastMacro : arg, count ?? 1);
      return;
    }
    if (this.mode === 'visual-block' && this.blockKey(keys.slice(i), reg, count)) return;
    if (k === 'i' || k === 'a') {
      if (rest < 2) return;
      done();
      // Desde el salto de línea, una frase se busca como desde el último carácter (como hasta ahora); un
      // par, desde el salto mismo, como Vim: así `a(` después de `vi(` toma el par de afuera, no el último de la línea.
      const col = this.col;
      const ch = keys[i + 1];
      // Una palabra o unas comillas agrandan el bloque; lo demás deja la selección por caracteres o por líneas.
      const block = this.mode === 'visual-block';
      if (ch === 'w' || ch === 'W') {
        // `aw` e `iw` agrandan la selección hacia donde está el cursor, como `current_word` de Vim.
        const sel = wordObjectVisual(this.lines, this.visualAnchor, this.cursor, ch === 'W', k === 'a', count ?? 1);
        // Si falla, la selección sigue por líneas si lo era, pero el ancla y el cursor quedan donde llegaron.
        if (!sel.failed && !block) this.mode = 'visual';
        this.visualAnchor = sel.anchor;
        this.setCursor(sel.cursor);
        if (sel.failed) this.fail();
        return;
      }
      // Con varias filas elegidas, un párrafo solo corre el cursor: la selección sigue en su modo.
      // Con `V` en una sola fila donde ya empieza el objeto, también: si no, `Vipip` se quedaría ahí.
      const startsHere = () => this.mode === 'visual-line' && this.paragraphObject(k === 'a', count ?? 1)?.start[0] === this.row;
      if (ch === 'p' && (this.visualAnchor[0] !== this.row || startsHere())) {
        this.extendParagraph(k === 'a', count ?? 1);
        return;
      }
      // Las comillas son de una línea: con varias filas elegidas, Vim falla y deja la selección como estaba.
      if ('"\'`'.includes(ch) && this.visualAnchor[0] !== this.row) {
        this.wantHere();
        this.fail();
        return;
      }
      if (ch === 's') {
        const span = sentenceObject(this.lines, this.visualAnchor, this.cursor, k === 'a', count ?? 1);
        for (const p of span.jumps) this.setJump(p);
        if (!span.extended) this.mode = 'visual';
        this.visualAnchor = span.anchor;
        this.setCursor(span.cursor);
        return;
      }
      if (ch === 't') {
        if (cmpPos(this.visualAnchor, this.cursor) === 0) this.setJump();
        const tag = tagBlock(this.lines, this.visualAnchor, this.cursor, k === 'a', count ?? 1);
        if (!tag) {
          this.wantHere();
          this.fail();
          return;
        }
        this.mode = 'visual';
        this.visualAnchor = tag.start;
        // Sin nada entre las etiquetas queda el primer carácter del cierre, como en Vim.
        this.setCursor(cmpPos(tag.end, tag.start) < 0 ? tag.start : tag.end);
        return;
      }
      if (col > 0 && col >= this.lineLen() && !bracketPair(keys[i + 1])) this.col = col - 1;
      const obj = this.textObject(k === 'a', keys[i + 1], count ?? 1);
      // Un objeto que falla deja la selección como estaba, pero la columna deseada pasa a ser la del cursor, como en
      // Vim (después de `$`, `j` ya no va al final).
      // También pita (`clearopbeep` en `nv_object`), y el pitido corta la macro; un `<Esc>` solo cancela.
      if (!obj) {
        this.col = col;
        this.wantHere();
        if (ch !== 'Esc') this.fail();
        return;
      }
      // `i(` sobre un par vacío no tiene nada que seleccionar: Vim falla y deja la selección como estaba.
      if (bracketPair(keys[i + 1]) && obj.type === 'exclusive' && cmpPos(obj.end, obj.start) <= 0) {
        this.col = col;
        this.wantHere();
        this.fail();
        return;
      }
      // Lo de adentro que llega hasta el salto de línea de su última línea: Vim lo selecciona por caracteres con el
      // salto incluido (el cursor queda sobre él), así `vi(d` borra lo mismo que `di(`.
      if (bracketPair(keys[i + 1]) && obj.type === 'exclusive' && !obj.exact && obj.end[1] === 0 && obj.close) {
        const r = obj.end[0] - 1;
        this.mode = 'visual';
        this.visualAnchor = obj.start;
        this.setCursor([r, this.lineLen(r)]);
        return;
      }
      if (obj.type === 'linewise') {
        this.mode = 'visual-line';
        this.visualAnchor = [obj.start[0], 0];
        this.setCursor([obj.end[0], 0]);
      } else {
        // Como en Vim, un objeto por caracteres deja la selección por caracteres aunque fuera por líneas.
        if (!block || !'"\'`'.includes(ch)) this.mode = 'visual';
        const end: Pos = obj.type === 'exclusive' ? [obj.end[0], Math.max(0, obj.end[1] - 1)] : obj.end;
        this.visualAnchor = obj.start;
        this.setCursor(end);
      }
      return;
    }
    if (k === 'g') {
      if (rest < 2) return;
      const n = keys[i + 1];
      if (n === '~' || n === 'u' || n === 'U' || n === '?') {
        done();
        this.visualOperator('g' + n, reg);
        return;
      }
      if (n === 'v') {
        done();
        this.reselectVisual();
        return;
      }
      if (n === 'n' || n === 'N') {
        done();
        const sel = this.matchSelection(n === 'n', count ?? 1, this.visualAnchor);
        if (!sel) {
          this.fail();
          return;
        }
        // Por líneas o en bloque, pasa a ser por caracteres, como en Vim.
        this.mode = 'visual';
        this.visualAnchor = sel.anchor;
        // `current_search` no toca la columna deseada: `j` y `k` siguen buscando la de antes.
        this.setCursor(sel.cursor, true);
        return;
      }
      if (n === 'J' || n === 'p' || n === 'P') {
        done();
        this.visualOperator('g' + n, reg, undefined, undefined, n === 'J' ? 1 : (count ?? 1));
        return;
      }
    }
    if (INDENTED_PUTS.has(k + (keys[i + 1] ?? ''))) {
      const block = this.mode === 'visual-block';
      done();
      if (block) this.blockPut(k === ']' && keys[i + 1] === 'p' ? 'p' : 'P', reg, count ?? 1, false, true);
      else this.visualOperator(']p', reg, undefined, undefined, count ?? 1);
      return;
    }
    if (k === 'r') {
      if (rest < 2) return;
      // `r<Esc>` cancela el `r` y deja la selección, como `normal_cmd` de Vim (`ca.nchar == ESC`: `clearop` sin salir del
      // visual).
      // Una flecha, `<BS>` o `<Del>` también, pero pitan (`nv_replace`, `clearopbeep`): el pitido corta la macro.
      if (keys[i + 1] === 'Esc' || KEEP_ON_REPLACE.has(keys[i + 1])) {
        done();
        if (keys[i + 1] !== 'Esc') this.beep();
        return;
      }
      const lit = this.visualLiteral(keys, i);
      if (lit === 'incomplete') return;
      done();
      if (lit === 'invalid') return;
      this.visualReplace(lit?.ch ?? replaceChar(keys[i + 1], true));
      if (lit && lit.next < keys.length) this.ungot.push(...keys.slice(lit.next));
      return;
    }
    if (k === '/' || k === '?') {
      done();
      this.searchCount = count ?? 1;
      this.openCmdline(k, this.mode);
      return;
    }
    if (k === '=') {
      done();
      this.noteResel();
      this.exitVisual();
      this.message = REINDENT_PENDING;
      this.fail();
      return;
    }
    if (k === 'I' || k === 'A') {
      done();
      this.lineInsert(k, count ?? 1);
      return;
    }
    const ops: Record<string, string> = {
      d: 'd', x: 'd', X: 'D', D: 'D', y: 'y', Y: 'Y', c: 'c', s: 'c', C: 'C', S: 'C', R: 'C',
      '>': '>', '<': '<', '~': '~', u: 'u', U: 'U', J: 'J', p: 'p', P: 'P', ':': ':',
    };
    if (k in ops) {
      done();
      const op = ops[k];
      if (op === ':') {
        // El cursor vuelve al principio de la selección, como con un operador (también para `3v`).
        this.noteResel();
        const { start, linewise } = this.selection!;
        this.exitVisual();
        this.setCursor(linewise ? [start[0], 0] : start);
        this.openCmdline(":'<,'>", 'normal');
        return;
      }
      // En visual, la cuenta solo cuenta para `>` y `<` (cuántas veces correr las líneas) y para `p` y `P` (cuántas copias).
      const shift = op === '>' || op === '<' ? (count ?? 1) : undefined;
      this.visualOperator(op, reg, undefined, shift, op === 'p' || op === 'P' ? (count ?? 1) : 1);
      return;
    }
    const m = parseMotion(keys, i);
    if (m === 'incomplete') return;
    done();
    if (m === 'invalid') return;
    const res = this.evalMotion(m.motion, m.arg, count, false);
    if (!res && (m.motion === '$' || m.motion === 'g_')) this.want = Infinity;
    // `w`, `b`, `n` o `'m` que fallan dejan de seguir el final de la línea (tras `$`), como en Vim: el bloque vuelve a
    // tener borde en la columna del cursor, y `j` y `k` la buscan.
    else if (!res && WANT_ON_FAIL.has(m.motion)) this.wantHere();
    if (res) {
      const vertical = VERTICAL.has(m.motion);
      if (m.motion === '$') this.want = Infinity;
      this.setCursor(res.pos, vertical || m.motion === '$');
      if (m.motion === 'g$' && (count ?? 1) > 1) this.want = Infinity;
      if (m.motion === '|') this.want = (count ?? 1) - 1;
      // En visual, `$` deja el cursor sobre el salto de línea (y `j` y `k` lo siguen, por la columna deseada).
      if (this.byChars && m.motion === '$') this.col = this.lineLen();
    }
    // Un movimiento que falla pita (`clearopbeep`) y la selección sigue, como en normal: el pitido corta la macro.
    if (!res || res.fail) this.fail();
  }

  /**
   * `O` en un bloque, como `v_swap_corners` de Vim: el ancla pasa a la columna izquierda y el cursor a la derecha (o al
   * revés, si así el cursor no se mueve). Una columna que su línea no tiene queda en el final de la línea, y el cursor
   * guarda la que quería.
   */
  private swapBlockCorners(): void {
    const [ar] = this.visualAnchor;
    const [cr, cc] = this.cursor;
    // Tras `$`, `O` vuelve a las columnas que de verdad tienen las esquinas.
    this.want = 0;
    const { left, right } = this.blockRect();
    const at = (r: number, screen: number) => colAtScreen(this.lines[r], screen);
    let [anchorCol, col, want] = [at(ar, left), at(cr, right), right];
    if (col === cc) [anchorCol, col, want] = [at(ar, right), at(cr, left), left];
    this.visualAnchor = [ar, anchorCol];
    this.col = col;
    this.want = want;
  }

  /** Las filas y columnas del bloque visual, incluidas; tras `$`, hasta el final de cada línea. */
  private blockRect(): BlockRect {
    if (this.repeatRect) return this.repeatRect;
    const [ar, ac] = this.visualAnchor;
    const [a, b] = [this.lines[ar], this.lines[this.row]];
    return {
      top: Math.min(ar, this.row),
      bottom: Math.max(ar, this.row),
      left: Math.min(screenAt(a, ac), screenAt(b, this.col)),
      right: this.want === Infinity ? Infinity : Math.max(screenAt(a, ac, true), screenAt(b, this.col, true)),
    };
  }

  /**
   * Una tecla de operador en el bloque visual. Devuelve false si no es de un operador (un movimiento, `g` a medias).
   */
  private blockKey(keys: string[], reg: string | null, count: number | null): boolean {
    const k = keys[0];
    if (k === 'I' || k === 'A') {
      this.pending = [];
      this.blockInsert(k, count ?? 1);
      return true;
    }
    // `c` y `s` cambian el bloque; `C`, desde el bloque hasta el final de cada línea.
    if (k === 'c' || k === 's' || k === 'C') {
      this.pending = [];
      this.blockOperator('c', reg, { toEol: k === 'C' });
      return true;
    }
    if (k === 'p' || k === 'P') {
      this.pending = [];
      this.blockPut(k, reg, count ?? 1);
      return true;
    }
    if (k === 'r') {
      if (keys.length < 2) return true;
      const lit = this.visualLiteral(keys, 0);
      if (lit === 'incomplete') return true;
      this.pending = [];
      if (lit === 'invalid') return true;
      // `r<Esc>` no reemplaza: la selección sigue, como en Vim.
      // `<Tab>` pone un tab por columna; `<CR>` en un bloque parte las líneas en Vim, y aquí todavía no reemplaza.
      const ch = lit?.ch ?? replaceChar(keys[1], false);
      if (isCharKey(ch)) this.blockOperator('r', null, { ch });
      else if (!lit && KEEP_ON_REPLACE.has(ch)) this.beep();
      if (lit && lit.next < keys.length) this.ungot.push(...keys.slice(lit.next));
      return true;
    }
    if (k === 'J' || (k === 'g' && keys[1] === 'J')) {
      this.pending = [];
      this.blockByLines(k === 'J' ? 'J' : 'gJ', 'visual', reg);
      return true;
    }
    if (k === 'S' || k === 'R') {
      this.pending = [];
      this.blockByLines('c', 'visual-line', reg);
      return true;
    }
    if (k === '>' || k === '<') {
      this.pending = [];
      this.blockShift(k, count ?? 1);
      return true;
    }
    if (k === 'g' && (keys[1] === 'p' || keys[1] === 'P')) {
      this.pending = [];
      // `gP` sí cambia el registro: Vim mira solo la primera tecla.
      this.blockPut(keys[1], reg, count ?? 1, true);
      return true;
    }
    if (k === 'g') {
      if (keys.length < 2 || !['~', 'u', 'U', '?'].includes(keys[1])) return false;
      this.pending = [];
      this.blockOperator(keys[1], reg);
      return true;
    }
    // `X` y `Y` en un bloque son `d` e `y`; `D` borra desde el bloque hasta el final de cada línea.
    const ops: Record<string, string> = { d: 'd', x: 'd', X: 'd', D: 'D', y: 'y', Y: 'y', '~': '~', u: 'u', U: 'U' };
    if (k in ops) {
      this.pending = [];
      if (ops[k] === 'D') this.blockOperator('d', reg, { toEol: true });
      else this.blockOperator(ops[k], reg);
      return true;
    }
    return false;
  }

  /**
   * Un operador sobre el bloque visual, línea por línea, como `op_delete`, `op_yank`, `op_replace` y `op_tilde` de Vim
   * con un bloque: cada línea pierde (o cambia) sus columnas del bloque, y el registro guarda una pieza por línea. Una
   * línea que no llega al bloque aporta tantos espacios como su ancho (vacía si termina justo donde empieza). Un bloque
   * hasta el final (`$`, `D`) mide hasta el final de su línea más larga, y su ancho para `p` es uno menos, como en Vim
   * (`op_yank` resta uno a `y_width` cuando `curswant` es `MAXCOL`). `c` borra como `d` y se queda escribiendo en la
   * primera línea: al salir, `finishBlockInsert` copia lo escrito en las demás.
   */
  private blockOperator(op: string, reg: string | null, opts: { ch?: string; toEol?: boolean; undoAt?: Pos } = {}): void {
    this.noteResel(this.mode, opts.toEol);
    if (op === 'c' && readOnlyReg(reg)) return this.refuseBlockChange(reg, opts.toEol === true, opts.undoAt);
    if (WRITES_REGISTER.has(op) && this.refusesWrite(reg)) {
      const rect = this.blockRect();
      const { top, left } = rect;
      // Como por caracteres (`visualOperator`): un borrado que pitó es lo que repite `.`.
      if (op === 'd') {
        const eol = opts.toEol === true || rect.right === Infinity;
        this.lastChange = { reg, count: null, keys: [], visual: { op, linewise: false, lines: rect.bottom - top + 1, cols: eol ? 0 : rect.right - left + 1, block: true, ...(eol ? { eol } : {}) } };
      }
      this.exitVisual();
      this.setCursor([top, this.colOrPast(top, left)]);
      return;
    }
    if (op !== 'y') this.unkept = this.blockRect().top !== this.blockRect().bottom;
    const rect = this.blockRect();
    const { top, bottom, left } = rect;
    const right = opts.toEol ? Infinity : rect.right;
    const before: Snapshot = { lines: [...this.lines], cursor: opts.undoAt ?? [top, this.colOrPast(top, left)], from: top };
    this.emptyDelete = null;
    this.rememberVisual();
    before.visual = this.lastVisual;
    this.mode = 'normal';
    let longest = 0;
    for (let r = top; r <= bottom; r++) longest = Math.max(longest, screenAt(this.lines[r], this.lines[r].length));
    const span = right === Infinity ? longest - left + 1 : right - left + 1;
    const width = right === Infinity ? Math.max(1, span - 1) : span;
    const pieces: string[] = [];
    let at = left;
    for (let r = top; r <= bottom; r++) {
      const line = this.lines[r];
      const cut = blockSlice(line, left, right === Infinity ? longest : right);
      pieces.push(' '.repeat(cut.pad[0]) + line.slice(...cut.inner) + ' '.repeat(cut.pad[1]));
      if (r === top) at = cut.from;
      if (cut.from === cut.to) continue;
      // Borrar o reemplazar parte un tab o un emoji a medias: lo que queda fuera del bloque son espacios.
      let [from, to] = [cut.from, cut.to];
      let next = '';
      const [before, after] = [' '.repeat(cut.before), ' '.repeat(cut.after)];
      if (op === 'd' || op === 'c') next = before + after;
      else if (op === 'r') {
        const cells = Math.min(right, screenAt(line, line.length) - 1) - left + 1;
        // Como `op_replace` de Vim, que solo mira si `mb_char2cells` pasa de 1: un carácter de control (`^[`, `^M`, un
        // tab o el NUL de `r<C-v>000`) ocupa una columna del bloque, aunque en la línea se vea más ancho, y uno que se ve
        // como `<85>` cuenta dos, como un emoji.
        const wide = opts.ch! < ' ' || opts.ch! === '\x7f' ? 1 : screenAt(opts.ch!, opts.ch!.length) > 1 ? 2 : 1;
        // Uno de dos columnas entra la mitad de las veces; un espacio completa lo que sobra si la línea pasa del bloque.
        const rest = right !== Infinity && screenAt(line, line.length) > right ? cells % wide : 0;
        next = before + opts.ch!.repeat(Math.floor(cells / wide)) + ' '.repeat(rest) + after;
      } else {
        [from, to] = cut.inner;
        const piece = line.slice(from, to);
        next = op === 'y' ? piece : changeCase(op, piece);
      }
      if (r === top && op !== 'y') at += op === 'd' || op === 'c' ? cut.before : 0;
      this.lines[r] = line.slice(0, from) + next + line.slice(to);
    }
    // En el buffer vacío, borrar o cambiar no guarda nada (`op_delete` sale antes), como por caracteres.
    const nothing = (op === 'd' || op === 'c') && this.bufEmpty();
    if (op !== 'r' && op !== '~' && op !== 'u' && op !== 'U' && op !== '?' && !nothing) {
      this.store(reg, pieces.join('\n'), false, op === 'y' ? 'yank' : 'delete', { width });
    }
    this.blockAt = at;
    this.setCursor([top, at]);
    if (op !== 'y' || regName(reg) !== '_') this.noteBlock(op, { top, bottom, left, right }, at);
    if (op === 'y') return;
    const eol = right === Infinity;
    const visual: VisualChange = { op, linewise: false, lines: bottom - top + 1, cols: eol ? 0 : span, block: true, ...(eol ? { eol } : {}), ...(op === 'r' ? { ch: opts.ch } : {}) };
    if (op === 'c') {
      // Como `op_change` de Vim: si tras borrar no queda nada después del bloque, el cursor retrocede y solo vuelve si
      // quedó antes de donde empezaba (de un tab a medias quedan espacios, y ahí se escribe antes del último).
      const from = blockSlice(before.lines[top], left, right).from;
      const end = Math.max(0, this.lineLen(top) - 1);
      if (at > end && from <= end && from < before.lines[top].length) at = end;
      // Como `I` en la columna del bloque: el borrado y lo escrito son un solo paso de deshacer, y `.` repite los dos.
      this.startInsert('c', 1, [top, at]);
      this.blockIns = { kind: 'c', rect: { top, bottom, left, right }, from: at, col: at, pre: this.lineLen(top) - at, longest, indent: indentOf(this.lines[top]).length };
      this.pendingUndo = before;
      this.recordingChange = { reg, count: null, keys: [], visual };
      return;
    }
    if (!sameLines(before.lines, this.lines)) this.pushUndo(before);
    // Aunque no haya cambiado nada (un bloque sobre líneas vacías), `.` lo repite, como en Vim.
    this.lastChange = { reg: op === 'r' ? null : reg, count: null, keys: [], visual };
  }

  /**
   * `c`, `s` o `C` en un bloque con un registro que solo se lee (`<C-v>j":c`), como `op_change` de Vim: `op_delete` falla
   * sin borrar nada, pero el cambio sigue y entra a insertar en la columna izquierda del primer renglón; al salir, lo
   * escrito va a las demás líneas, como en un cambio de bloque. Como en Vim, ese copiado no deja paso de deshacer (el
   * `u_save` lo hacía el borrado que falló): `u` quita lo escrito solo en la primera línea. `.` lo repite desde el cursor.
   */
  private refuseBlockChange(reg: string | null, toEol: boolean, undoAt?: Pos): void {
    this.noteResel(this.mode, toEol);
    this.refusesWrite(reg);
    // `C` cambia hasta el final de cada línea: `gv` vuelve a tomar hasta ahí, aunque esta vez no se haya borrado nada.
    if (toEol) this.want = Infinity;
    const rect = this.blockRect();
    const { top, bottom, left } = rect;
    const right = toEol ? Infinity : rect.right;
    const at = blockSlice(this.lines[top], left, right).from;
    this.emptyDelete = null;
    this.rememberVisual();
    this.mode = 'normal';
    let longest = 0;
    for (let r = top; r <= bottom; r++) longest = Math.max(longest, screenAt(this.lines[r], this.lines[r].length));
    const eol = right === Infinity;
    const visual: VisualChange = { op: 'c', linewise: false, lines: bottom - top + 1, cols: eol ? 0 : right - left + 1, block: true, ...(eol ? { eol } : {}) };
    const before: Snapshot = { lines: [...this.lines], cursor: undoAt ?? [top, at], from: top, visual: this.lastVisual };
    this.refuseOperator('c', reg, [top, at]);
    this.blockIns = { kind: 'c', rect: { top, bottom, left, right }, from: at, col: at, pre: this.lineLen(top) - at, longest, indent: indentOf(this.lines[top]).length, refused: true };
    this.pendingUndo = before;
    this.recordingChange = { reg, count: null, keys: [], visual };
  }

  /**
   * `J`, `gJ`, `S` y `R` en un bloque trabajan con las líneas enteras, como en Vim: la selección se cambia por
   * una de `mode`, y `gv` vuelve al bloque.
   */
  private blockByLines(op: string, mode: 'visual' | 'visual-line', reg: string | null, undoAt?: Pos): void {
    this.noteResel();
    const { top, bottom, left } = this.blockRect();
    this.rememberVisual();
    this.keepVisual = this.lastVisual;
    const change = this.lastChange;
    if (mode === 'visual') {
      this.visualAnchor = [top, blockSlice(this.lines[top], left, left).from];
      this.setCursor([bottom, this.colOrPast(bottom, left)]);
    }
    this.mode = mode;
    // Para `3v`, lo que `J` tomó fue el bloque, no la selección por caracteres que lo reemplaza; `S` y `R` sí pasan a
    // ser por líneas, como en Vim.
    const resel = this.resel;
    this.visualOperator(op, reg, undoAt);
    if (mode === 'visual') this.resel = resel;
    this.keepVisual = null;
    // `.` vuelve a unir como un bloque: desde la columna del cursor.
    if (mode === 'visual' && this.lastChange?.visual && this.lastChange !== change) this.lastChange.visual.block = true;
  }

  /**
   * `>` y `<` en un bloque, como `shift_block` de Vim: el borde es la columna izquierda del bloque. `>` corre lo que
   * sigue, y `<` quita blancos solo desde ahí. Una línea que no llega al bloque no se mueve. Los blancos que toca quedan
   * en espacios.
   */
  private blockShift(op: '>' | '<', times: number, undoAt?: Pos): void {
    this.noteResel();
    const { top, bottom, left, right } = this.blockRect();
    const at = this.colOrPast(top, left);
    const before: Snapshot = { lines: [...this.lines], cursor: undoAt ?? [top, at], from: top };
    this.emptyDelete = null;
    this.rememberVisual();
    before.visual = this.lastVisual;
    this.mode = 'normal';
    const total = times * SHIFT.length;
    for (let r = top; r <= bottom; r++) {
      const line = this.lines[r];
      if (line === '' || screenAt(line, line.length) < left) continue;
      const from = colAtScreen(line, left);
      let end = from;
      while (line[end] === ' ' || line[end] === '\t') end++;
      const text = screenAt(line, end);
      let start = from;
      let to = text + total;
      if (op === '>') {
        while (line[start - 1] === ' ' || line[start - 1] === '\t') start--;
      } else {
        if (end === from) continue;
        to = Math.max(left, text - total);
        while (start < end && screenAt(line, start + 1) <= to) start++;
      }
      this.lines[r] = line.slice(0, start) + ' '.repeat(to - screenAt(line, start)) + line.slice(end);
    }
    this.setCursor([top, at]);
    this.noteBlock(op, { top, bottom, left, right: op === '>' ? right + total : right }, at);
    this.pushUndo(before);
    const eol = right === Infinity;
    const visual: VisualChange = { op, linewise: false, lines: bottom - top + 1, cols: eol ? 0 : right - left + 1, block: true, shift: times, ...(eol ? { eol } : {}) };
    this.lastChange = { reg: null, count: null, keys: [], visual };
  }

  /**
   * `I` y `A` en un bloque, como `op_insert` de Vim: se escribe en la primera línea del bloque, antes de su columna
   * izquierda (`I`) o después de la derecha (`A`, que primero rellena con espacios una línea corta; tras `$`, al final de
   * la línea). Al salir, `finishBlockInsert` copia lo escrito en las demás líneas. `undoAt` es donde se apretó el `.`.
   */
  private blockInsert(kind: 'I' | 'A', count: number, undoAt?: Pos): void {
    this.noteResel();
    const rect = this.blockRect();
    const { top, bottom, left, right } = rect;
    const eol = right === Infinity;
    // Si `A` rellena la primera línea, deshacer deja el cursor donde Vim lo puso antes de rellenar: al final de ella.
    const first = this.lines[top];
    const cut = blockSlice(first, left, right);
    const at: Pos = [top, kind === 'A' && !eol ? cut.to : cut.from];
    const before: Snapshot = { lines: [...this.lines], cursor: undoAt ?? at, from: top };
    this.emptyDelete = null;
    this.rememberVisual();
    before.visual = this.lastVisual;
    this.mode = 'normal';
    let col = cut.from;
    if (kind === 'A') {
      const pad = eol ? 0 : Math.max(0, right + 1 - screenAt(first, first.length));
      this.lines[top] = first + ' '.repeat(pad);
      col = eol ? first.length : cut.to + pad;
    }
    const change: VisualChange = {
      op: kind,
      linewise: false,
      lines: bottom - top + 1,
      cols: eol ? 0 : right - left + 1,
      block: true,
      ...(eol ? { eol } : {}),
      ...(count > 1 ? { count } : {}),
    };
    this.startInsert('i', count, [top, col]);
    let longest = 0;
    for (let r = top; r <= bottom; r++) longest = Math.max(longest, screenAt(this.lines[r], this.lineLen(r)));
    this.blockIns = { kind, rect, from: cut.from, col, pre: this.lineLen(top) - col, longest, indent: indentOf(this.lines[top]).length };
    this.pendingUndo = before;
    this.recordingChange = { reg: null, count: null, keys: [], visual: change };
  }

  /**
   * Al salir de un `I` o `A` de bloque: si el cursor sigue en la primera línea y esta creció, lo que creció va a las
   * demás líneas del bloque, como `block_insert` de Vim. `I` salta las líneas que no llegan a su columna; `A` rellena con
   * espacios las cortas, y tras `$` agrega al final de cada una. El cursor queda en la columna izquierda del bloque.
   *
   * Con flechas en el medio, como Vim 9 (`op_insert`, comparado caso por caso): «donde empezó» es `Insstart_orig`, que
   * aquí es el tope de `<C-u>` tal como queda tras la última tecla. Con `I`, si eso quedó a la derecha (una flecha antes
   * de escribir), lo copiado empieza ahí; a la izquierda, lo copiado sigue empezando en la columna del bloque, pero el
   * cursor queda donde empezó. Con `A`, si quedó en la columna del bloque o antes, se vuelve un `I` desde ahí.
   */
  /** Lo cambiado por un operador de bloque: de la esquina de arriba a la izquierda a la de abajo a la derecha. */
  private noteBlock(op: string, { top, bottom, left, right }: BlockRect, at: number): void {
    const end: Pos = [bottom, op === 'd' || op === 'c' ? this.colOrPast(bottom, left) : right === Infinity ? Infinity : colAtScreen(this.lines[bottom], right)];
    if (op === 'y') this.span = [[top, at], end];
    else this.noteChange([top, at], end, [top, 'dcr'.includes(op) ? at : 0]);
  }

  /** Lo escrito con `I`, `A` o `c` en un bloque, ya copiado en sus demás líneas: ahí fue el último cambio. */
  private noteBlockInsert(top: number, bottom: number, start: Pos, len: number): void {
    this.span = [start, [Math.min(bottom, this.last), start[1] + len]];
    if (bottom > top) this.noteEdit([top + 1, 0]);
  }

  private finishBlockInsert(): void {
    const b = this.blockIns;
    this.blockIns = null;
    if (b?.kind === 'c') {
      this.finishBlockChange(b);
      return;
    }
    if (!b || this.row !== b.rect.top) return;
    const { top, bottom, left, right } = b.rect;
    const eol = right === Infinity;
    const shift = this.blockIndentGrowth(b);
    const line = this.lines[top].slice(shift);
    let grown = line.length - (b.col + b.pre);
    if (grown <= 0) return;
    // Una flecha después de lo último escrito cerró el paso de deshacer (`start_arrow`): copiar a las demás líneas es
    // otro paso, aunque no cambie nada (un bloque de una línea), con el cursor donde lo dejó Esc (`u_save` de Vim).
    if (this.arrowUsed && this.pendingUndo) {
      if (!sameLines(this.pendingUndo.lines, this.lines) || this.changeUndo || this.insTyped) this.pushUndo(this.pendingUndo);
      this.pendingUndo = { lines: [...this.lines], cursor: this.cursor, from: top };
      this.changeUndo = true;
    }
    const started = this.insStart[0] !== top ? b.col : (this.insStopFixed ? this.insStop[1] : this.insStart[1]) - shift;
    let at = b.col;
    let cursor = b.from;
    let kind = b.kind;
    let offset = 0;
    if (kind === 'I') {
      // Tras `$`, Vim no corre lo copiado a la derecha, y el cursor tampoco pasa de la columna del bloque.
      at = eol ? b.col : Math.max(b.col, started);
      cursor = eol ? Math.min(started, b.from) : started;
    } else if (kind === 'A' && !eol && started <= b.from) {
      kind = 'I';
      at = started;
      cursor = started;
    } else if (kind === 'A' && eol && started < b.col) {
      // Tras `$`, una flecha a la izquierda: en Vim el borde derecho del bloque (el final de su línea más larga) se
      // corre a la izquierda lo mismo, y lo escrito va ahí; las líneas que no llegan, al final. Si se corrió hasta el
      // principio de la más larga, Vim no copia nada.
      offset = b.col - started;
      if (b.longest - 1 <= offset) return;
      at = started;
    }
    // En las demás líneas va en la misma columna de la pantalla.
    let screen = right + 1;
    if (kind === 'I') {
      screen = at === b.from ? left : screenAt(line, at);
      // Vim vuelve a buscar esa columna en la primera línea ya escrita y copia desde ahí (menos tras `$`): si el bloque
      // empezaba a mitad de un tab, lo escrito quedó antes, y copia solo lo que pasa de la columna (a veces, nada).
      if (b.kind === 'I' && !eol && at === b.from) {
        at = colAtScreen(line, screen);
        grown = line.length - at - b.pre;
      }
      if (grown <= 0) return;
    }
    const text = line.slice(at, at + grown);
    // Un bloque de dos líneas guarda la de abajo para `U` antes de copiarle lo escrito.
    if (bottom === top + 1 && bottom <= this.last) this.keepLine(bottom, this.lines[bottom], [top, 0]);
    // Si Supr unió líneas y el bloque ahora pasa del final del texto, Vim no copia en ninguna (pero sí mueve el cursor).
    const last = bottom > this.last ? top : bottom;
    for (let r = top + 1; r <= last; r++) {
      const l = this.lines[r];
      if (kind === 'I') {
        if (screenAt(l, l.length) >= screen) this.lines[r] = insertAtScreen(l, screen, text);
      } else if (eol) {
        const c = colAtScreen(l, b.longest - offset);
        this.lines[r] = l.slice(0, c) + text + l.slice(c);
      } else {
        this.lines[r] = insertAtScreen(l, screen, text);
      }
    }
    this.noteBlockInsert(top, bottom, [top, cursor], text.length);
    this.setCursor([top, cursor]);
  }

  /** Cuánto creció con `<C-t>` la sangría de la primera línea del bloque, si se escribía después de ella. */
  private blockIndentGrowth(b: BlockInsert): number {
    const now = indentOf(this.lines[b.rect.top] ?? '').length;
    return this.insStart[1] > b.indent && now > b.indent ? now - b.indent : 0;
  }

  /**
   * Al salir del `c` de un bloque, como `op_change` de Vim: si la primera línea creció, lo que creció desde la columna del
   * bloque va a las demás líneas, salvo a las que no llegan a esa columna. Vim no mira dónde quedó el cursor (con `<Down>`
   * también copia) y lo deja donde lo dejó Esc.
   */
  private finishBlockChange(b: BlockInsert): void {
    const { top, bottom, left, right } = b.rect;
    const first = (this.lines[top] ?? '').slice(this.blockIndentGrowth(b));
    const grown = first.length - (b.col + b.pre);
    // Si `0<C-d>` corrió la línea, la columna del bloque puede caer en medio de un emoji: no hay texto que copiar.
    if (grown <= 0 || charStart(first, b.col) !== b.col) return;
    const text = first.slice(b.col, b.col + grown);
    for (let r = top + 1; r <= Math.min(bottom, this.last); r++) {
      const l = this.lines[r];
      const { from, short } = blockSlice(l, left, right);
      if (!short) this.lines[r] = l.slice(0, from) + text + l.slice(from);
      // Sin el borrado que falló, nada guardó estas líneas para deshacer: `u` las deja como quedaron.
      if (b.refused && this.pendingUndo) this.pendingUndo.lines[r] = this.lines[r];
    }
    if (bottom > top) this.noteEdit([top + 1, 0]);
  }

  /**
   * `p` y `P` sobre un bloque, como `nv_put` y `do_put` de Vim: primero se borra el bloque (con `p`, al registro sin
   * nombre; `P` no lo toca) y después se pone el registro donde estaba. Un bloque va en su columna, línea por línea; un
   * texto de una línea se repite en cada línea del bloque que llega a su columna; uno de varias líneas va en la primera;
   * y uno por líneas, debajo del bloque (`p`) o encima (`P`). `.` repite solo el borrado.
   */
  private blockPut(k: 'p' | 'P', reg: string | null, n: number, after = false, indented = false): void {
    // El registro se lee antes de borrar: con `p`, el borrado lo reemplaza.
    const name = regName(reg);
    if (name === '.') return this.blockPutInserted(k, n, after);
    let val = this.readRegister(name);
    const { top, bottom, left } = this.blockRect();
    const lines = [...this.lines];
    const lastStep = this.undoStack[this.undoStack.length - 1];
    const endRow = this.row;
    this.blockOperator('d', k === 'P' && !after && !indented ? '_' : null);
    this.putSpan = null;
    const here = this.lines[this.row];
    if (indented && val?.linewise) val = indentedLike(val, here);
    // Donde quedó el cursor tras borrar: ahí empieza lo que se pone, en esa columna de la pantalla en las demás líneas.
    const at = this.lines[top].length < this.blockAt ? this.lines[top].length : this.blockAt;
    const screen = screenAt(this.lines[top], at);
    // Como en Vim, un registro vacío borra el bloque y falla (corta la macro), salvo `"_`, que se pone como un texto vacío.
    if (!val) {
      if (name !== '_') {
        this.message = `El registro ${name} está vacío`;
        this.errored = true;
        this.fail();
      }
      this.selectPut();
      return;
    }
    if (val.block) {
      this.placeBlock(val, n, top, left);
      // Con `gp`, el cursor queda después de lo último que se puso.
      if (after && this.putSpan) this.setCursor([this.putSpan[1][0], this.putSpan[1][1] + 1]);
    } else if (val.linewise) {
      // Como `do_put` de Vim: `p` pone las líneas debajo de la fila donde estaba el cursor (`vi_end`), no debajo del
      // bloque. `P` las pone encima del bloque, salvo que el borrado haya dejado la primera línea antes de su columna
      // (un bloque hasta el final de la línea): ahí van debajo de ella.
      const short = left > 0 && this.lineLen(top) <= at;
      const row = k === 'p' ? endRow + 1 : short ? top + 1 : top;
      const added: string[] = [];
      for (let i = 0; i < n; i++) added.push(...val.text.split('\n'));
      this.splice(row, 0, ...added);
      this.putSpan = [[row, 0], [row + added.length - 1, Math.max(0, added[added.length - 1].length - 1)]];
      if (after) this.setCursor([Math.min(row + added.length, this.last), 0]);
      else this.setCursor([row, this.fnb(row)]);
    } else if (!val.text.includes('\n')) {
      const text = val.text.repeat(n);
      for (let r = top; r <= bottom; r++) {
        const l = this.lines[r];
        if (screenAt(l, l.length) < screen) continue;
        const c = colAtScreen(l, screen);
        this.lines[r] = l.slice(0, c) + text + l.slice(c);
      }
      // Como Vim, `'[` y `']` quedan en lo puesto en la primera línea.
      this.putSpan = [[top, at], [top, Math.max(at, at + text.length - 1)]];
      this.setCursor([top, at + text.length - (after ? 0 : 1)]);
    } else {
      this.row = top;
      this.col = at;
      this.put(name, n, true, val, after);
      if (indented) this.indentGrown(top, n, val, here);
    }
    // Si el borrado no cambió nada (un bloque sobre líneas que no llegan), lo puesto igual es un paso de deshacer.
    if (this.undoStack[this.undoStack.length - 1] === lastStep && !sameLines(lines, this.lines)) {
      this.pushUndo({ lines, cursor: [top, at], from: top });
    }
    this.selectPut();
  }

  /**
   * Después de `p` en visual, `gv` selecciona lo que se puso, como `nv_put` de Vim (lo de antes ya no está), en el modo de
   * la selección. Si no se puso nada (un registro vacío), el principio de lo borrado.
   */
  private selectPut(): void {
    const v = this.lastVisual;
    if (!v || this.repeatingVisual) return;
    if (this.putSpan) this.noteChange(...this.putSpan);
    const [start, end] = this.putSpan ?? [this.cursor, this.cursor];
    this.lastVisual = { ...v, start, end };
  }

  /**
   * `I` y `A` con `v` o `V`, como `op_insert` de Vim, que ahí trabaja por líneas: `I` escribe al principio de la primera
   * línea, y `A`, después del cursor en la última. Lo raro también es de Vim: con el cursor arriba, `I` escribe en el
   * cursor y `A` al principio de la última; y tras `$`, `A` escribe antes del último carácter. `.`
   * escribe desde el cursor, contando las mismas líneas y avanzando lo mismo (`cols`); tras `$`,
   * antes del último carácter de su línea.
   */
  private lineInsert(kind: 'I' | 'A', count: number): void {
    this.noteResel('visual-line');
    const { start, end } = this.selection!;
    const above = this.row < end[0];
    const col = this.col;
    let at: Pos = [start[0], above ? col : 0];
    // `A` no avanza si el cursor termina en la columna 0 de la pantalla (sobre un tab, sí), ni tras `$`.
    const c = above ? 0 : col;
    const eol = this.want === Infinity;
    const len = this.lineLen(end[0]);
    const step = !eol && len > 0 && (c >= len || screenAt(this.lines[end[0]], c, true) > 0);
    if (kind === 'A') at = [end[0], this.appendCol(end[0], c, step)];
    this.exitVisual();
    const lines = end[0] - start[0] + 1;
    this.startLineInsert(at, count, { op: kind, linewise: true, lines, cols: step ? 1 : 0, ...(eol ? { eol } : {}), ...(count > 1 ? { count } : {}) });
  }

  /** La columna del carácter en `col` de esa fila, o la que sigue si `step`. */
  private appendCol(row: number, col: number, step: boolean): number {
    const line = this.lines[row];
    const c = charStart(line, Math.min(col, Math.max(0, line.length - 1)));
    return step && line !== '' ? afterCluster(line, c) : c;
  }

  private startLineInsert(at: Pos, count: number, visual: VisualChange): void {
    const before: Snapshot = { lines: [...this.lines], cursor: at, marks: this.marks, visual: this.lastVisual };
    this.emptyDelete = null;
    this.startInsert('i', count, at);
    this.pendingUndo = before;
    this.recordingChange = { reg: null, count: null, keys: [], visual };
  }

  /** `".p` sobre un bloque: como sobre una selección (`visualPutInserted`), con el bloque borrado como `d`. */
  private blockPutInserted(k: 'p' | 'P', n: number, after: boolean): void {
    const { top, left } = this.blockRect();
    const depth = this.undoStack.length;
    const lines = [...this.lines];
    const anchor = this.visualAnchor;
    this.blockOperator('d', k === 'P' && !after ? '_' : null);
    const deleted = this.undoStack[depth];
    const undo = deleted ?? { lines, cursor: [top, left], marks: this.marks };
    this.putInsertedOnce(!(this.row === top && this.col < left), n, after, depth, undo, 'visual-block', anchor);
  }

  /** Lo escrito tras borrar una selección, con el borrado y lo escrito en un solo paso de deshacer desde `before`. */
  private putInsertedOnce(before: boolean, n: number, after: boolean, depth: number, undo: Snapshot, mode: Mode, anchor: Pos): void {
    // Como `do_put` de Vim con el registro `.`: la tecla de visual que mete delante cierra la selección desde su ancla
    // (aunque esa línea ya no exista: `gv` falla) hasta donde dejó el cursor el borrado, y eso queda en `'<`, `'>` y `gv`.
    this.putSpan = null;
    this.selectPut();
    if (this.lastVisual && mode !== 'visual-line') this.lastVisual = { ...this.lastVisual, start: anchor, end: this.cursor };
    const empty = this.lastInserted.length === 0;
    const step = after && this.lineLen(this.row) > 0;
    this.putInserted(before, n, after);
    // Sin nada escrito, el borrado queda y la selección sigue, con su ancla de antes y el cursor donde quedó: en Vim, el
    // error descarta la tecla de visual que iba a cerrarla, pero no la `l` de `gp`, que llega después.
    if (empty) {
      this.mode = mode;
      this.visualAnchor = [Math.min(anchor[0], this.last), anchor[1]];
      if (step) this.moveBy('l', undefined, null);
    }
    // Como en Vim, donde lo escrito llega sin cortar el deshacer.
    this.undoStack.splice(depth);
    this.pushUndo(undo);
  }

  /**
   * `".p` sobre una selección, como `nv_put` y `do_put` de Vim: borra la selección (al registro sin nombre; con `P`, a
   * ninguno) y después vuelve a escribir lo último que se escribió, con `i`, o con `a` si el cursor quedó antes de donde
   * empezaba lo borrado (al final de la línea, o de lo que queda con `V`). Un `u` deshace las dos cosas, y `.` repite lo
   * escrito, no el borrado.
   */
  private visualPutInserted(op: string, n: number, undoAt?: Pos): void {
    const sel = this.selection!;
    const before = this.visualSnapshot(sel, undoAt);
    const linewise = sel.linewise;
    const anchor = this.visualAnchor;
    this.emptyDelete = null;
    this.exitVisual();
    before.visual = this.lastVisual;
    const range: OpRange = linewise
      ? { start: [sel.start[0], 0], end: [sel.end[0], 0], type: 'linewise' }
      : { start: sel.start, end: sel.end, type: 'inclusive', exact: true, visual: true };
    if (!linewise && sel.start[0] === sel.end[0]) this.keepLine(sel.start[0], this.lines[sel.start[0]], sel.start);
    this.applyOperator('d', range, op === 'P' ? '_' : null);
    const forward = linewise ? this.row < sel.start[0] : this.col < sel.start[1];
    this.putInsertedOnce(!forward, n, op.startsWith('g'), this.undoStack.length, before, linewise ? 'visual-line' : 'visual', anchor);
  }

  private visualOperator(op: string, reg: string | null, undoAt?: Pos, shift?: number, n = 1): void {
    this.noteResel(op === 'D' || op === 'Y' || op === 'C' ? 'visual-line' : this.mode);
    if ((PUTS.has(op) || op === ']p') && regName(reg) === '.') return this.visualPutInserted(op, n, undoAt);
    if ((op === 'c' || op === 'C') && readOnlyReg(reg)) return this.refuseVisualChange(op, reg, undoAt);
    if (WRITES_REGISTER.has(op) && this.refusesWrite(reg)) {
      const sel = this.selection!;
      // Un borrado que pitó (`viw":d`) es igual lo que repite `.`, como `":dw` (`refuseOperator`): Vim lo anota antes de
      // que `op_delete` mire el registro. Copiar no es un cambio.
      if (op !== 'y' && op !== 'Y') this.lastChange = { reg, count: null, keys: [], visual: this.visualChange(op, sel) };
      this.exitVisual();
      this.setCursor(sel.start);
      return;
    }
    const sel = this.selection!;
    const before = this.visualSnapshot(sel, undoAt);
    this.emptyDelete = null;
    const change = { ...this.visualChange(op, sel), ...(shift !== undefined ? { shift } : {}) };
    const [cursor, anchor] = [this.cursor, this.visualAnchor];
    this.exitVisual();
    before.visual = this.lastVisual;
    let linewise = sel.linewise;
    let theOp = op;
    // D, Y, C y J trabajan siempre por líneas completas.
    if (op === 'D' || op === 'Y' || op === 'C') {
      linewise = true;
      theOp = op.toLowerCase();
    }
    // `gp` y `gP`: igual que `p` y `P`, con el cursor después de lo puesto.
    const after = op === 'gp' || op === 'gP';
    const keep = op === 'P'; // `gP` sí cambia el registro: Vim mira solo la primera tecla.
    if (keep || after || op === ']p') theOp = 'p';
    if (theOp === 'J' || theOp === 'gJ') {
      // Si no hay con qué unir, falla y el cursor queda al principio de la selección (por líneas, donde se apretó `.`).
      this.setCursor(linewise ? (undoAt ?? [sel.start[0], 0]) : sel.start);
      this.join(Math.max(2, sel.end[0] - sel.start[0] + 1), theOp === 'gJ');
    } else if (theOp === 'p') {
      // Como `nv_put` de Vim: el registro se lee antes de borrar, y lo borrado va al registro sin nombre (con `P`, a
      // ninguno). Un registro vacío igual borra la selección.
      const name = regName(reg);
      // `"_` se pone como un texto vacío (con `V`, una línea vacía), sin error, como en Vim.
      let val: Register | undefined = name === '_' ? { text: '', linewise: false } : this.readRegister(name);
      const range: OpRange = linewise
        ? { start: [sel.start[0], 0], end: [sel.end[0], 0], type: 'linewise' }
        : { start: sel.start, end: sel.end, type: 'inclusive', exact: true, visual: true };
      if (!linewise && sel.start[0] === sel.end[0]) this.keepLine(sel.start[0], this.lines[sel.start[0]], sel.start);
      this.applyOperator('d', range, keep ? '_' : null);
      this.putSpan = null;
      // Con `]p`, la sangría es la de la línea donde quedó el cursor tras borrar.
      const here = this.lines[this.row];
      if (op === ']p' && val && (linewise || val.linewise)) val = indentedLike(val, here);
      // Si el borrado dejó una sola línea vacía, `do_put` la guarda para `U` (`u_save(0, 2)`), como al pegar en normal.
      if (val && this.oneBlankLine()) this.keepLine(0, '', this.cursor);
      if (!val) {
        this.message = `El registro ${name} está vacío`;
        this.errored = true;
        this.fail();
      } else if (linewise && val.block) {
        // Por líneas con un registro de bloque: cada pieza es una línea nueva en lugar de las borradas, como en Vim. Si
        // se borró el buffer entero, queda la línea vacía que no es de nadie: las piezas la reemplazan.
        const r = sel.start[0];
        const pieces = Array.from({ length: n }, () => val.text.split('\n')).flat();
        const emptied = sel.end[0] - r + 1 === before.lines.length;
        this.splice(r, emptied ? 1 : 0, ...pieces);
        this.putSpan = [[r, 0], [r + pieces.length - 1, Math.max(0, pieces[pieces.length - 1].length - 1)]];
        // Al final del buffer no hay línea que siga: `gp` queda al final de la última pieza.
        const end = r + pieces.length;
        this.setCursor(after ? (end > this.last ? [this.last, Infinity] : [end, 0]) : [r, this.fnb(r)]);
      } else if (linewise && !val.linewise) {
        // Como Vim, un texto por caracteres se pone como líneas, cada copia en las suyas, con el cursor en el primer
        // carácter que no es blanco de la primera.
        const r = sel.start[0];
        const added: string[] = [];
        for (let i = 0; i < n; i++) added.push(...val.text.split('\n'));
        this.splice(r, 0, ...added);
        this.putSpan = [[r, 0], [r + added.length - 1, Math.max(0, added[added.length - 1].length - 1)]];
        this.setCursor(after ? [r + added.length, 0] : [r, this.fnb(r)]);
      } else if (!linewise && val.linewise) {
        // Por caracteres con un registro por líneas: Vim parte la línea donde empezaba la selección y pone las líneas
        // en medio, con el cursor en la primera.
        const [r, c] = sel.start;
        const line = this.lines[r];
        const added: string[] = [];
        for (let i = 0; i < n; i++) added.push(...val.text.split('\n'));
        // En el buffer vacío, la mitad de abajo no queda: `ml_append` reemplaza la línea que no es de nadie.
        const tail = this.bufEmpty() ? [] : [line.slice(c)];
        this.splice(r, 1, line.slice(0, c), ...added, ...tail);
        this.putSpan = [[r + 1, 0], [r + added.length, Math.max(0, added[added.length - 1].length - 1)]];
        // Sin línea que siga, `gp` queda en el último carácter de lo puesto.
        const next = r + 1 + added.length;
        this.setCursor(after ? (next > this.last ? [this.last, Math.max(0, this.lineLen(this.last) - 1)] : [next, 0]) : [r + 1, this.fnb(r + 1)]);
      } else if (val.text !== '' || val.linewise) {
        const atEnd = !linewise && this.col < sel.start[1];
        this.put(name, n, linewise ? sel.start[0] <= this.last && this.row >= sel.start[0] : !atEnd, val, after);
        if (op === ']p' && !linewise) this.indentGrown(sel.start[0], n, val, here);
      }
      // Si se borraron todas las líneas (`ggVGp`), lo puesto deja detrás la línea vacía que quedó: Vim la borra.
      const emptied = linewise && sel.end[0] - sel.start[0] + 1 === before.lines.length;
      if (emptied && val && !val.block && this.lines.length > 1 && this.lines[this.last] === '') {
        this.lines.pop();
        if (this.row > this.last) this.setCursor([this.last, Math.max(0, this.lineLen(this.last) - 1)]);
      }
      this.selectPut();
    } else {
      const range: OpRange = linewise
        ? { start: [sel.start[0], 0], end: [sel.end[0], 0], type: 'linewise', shift }
        : { start: sel.start, end: sel.end, type: 'inclusive', exact: true, visual: true, shift };
      this.applyOperator(theOp, range, reg);
      if (this.changeBelow !== null) before.cursor = [this.changeBelow, undoAt ? undoAt[1] : cursor[0] < anchor[0] ? cursor[1] : 0];
      this.changeBelow = null;
      // Copiar líneas enteras, o pasarlas a mayúsculas, deja el cursor al principio de la primera, salvo que el cursor estuviera arriba del ancla:
      // ahí no se mueve, como en Vim.
      if (linewise && (theOp === 'y' || /[~uU?]$/.test(theOp))) {
        this.setCursor(cursor[0] < anchor[0] ? cursor : (undoAt ?? [sel.start[0], 0]));
      }
    }
    // Como en Vim, `.` después de `p` en visual repite solo el borrado, al registro sin nombre (después de `P`, al
    // agujero negro); `y` no es un cambio.
    const repeat: Change | null =
      op === 'y' || op === 'Y'
        ? null
        : theOp === 'p'
          ? { reg: keep ? '_' : null, count: null, keys: [], visual: { ...change, op: 'd' } }
          : { reg, count: null, keys: [], visual: change };
    if (this.inserting) {
      this.pendingUndo = before;
      this.recordingChange = repeat;
    } else if (!sameLines(before.lines, this.lines) || (before.empty ?? this.emptyAtKey) !== this.bufEmpty() || this.emptyDelete === 'undo' || theOp === 'p') {
      // `p` en visual es un paso de deshacer aunque deje el texto igual (pone lo mismo que borró), como en Vim.
      this.pushUndo(before);
      if (repeat) this.lastChange = repeat;
    } else if (this.emptyDelete === 'redo' && repeat) this.lastChange = repeat;
  }

  /**
   * `c` (o `s`, `C`, `S`, `R`) sobre una selección con un registro que solo se lee (`viw":c`), como en Vim: el borrado
   * falla sin tocar el texto, pero el cambio sigue y entra a insertar donde empieza la selección, o al principio de su
   * primera línea si es por líneas (`V`, `C`, `S`, `R`; donde está el cursor si quedó arriba del ancla). Como `":cw` (`refuseOperator`), `.` vuelve a entrar a insertar
   * donde está el cursor, sin lo escrito.
   */
  private refuseVisualChange(op: 'c' | 'C', reg: string | null, undoAt?: Pos): void {
    const sel = this.selection!;
    const change = this.visualChange(op, sel);
    // Por líneas, en la columna 0, salvo que el cursor quede en una línea de arriba del ancla: ahí entra donde está
    // (`jllVk":c`), como el cursor de deshacer de `visualSnapshot`. Repetido por `.`, donde está el cursor (`Vj":c`, `w.`).
    const byLines = sel.linewise || op === 'C';
    const at: Pos = undoAt ?? (!byLines ? sel.start : this.row < this.visualAnchor[0] ? this.cursor : [sel.start[0], 0]);
    this.exitVisual();
    const before: Snapshot = { lines: [...this.lines], cursor: undoAt ?? at, marks: this.marks, visual: this.lastVisual };
    this.refuseOperator('c', reg, at);
    this.pendingUndo = before;
    this.recordingChange = { reg, count: null, keys: [], visual: change };
  }

  /**
   * Lo que se deshace de un operador visual, con el cursor donde lo deja Vim: por caracteres, el principio de la
   * selección; por líneas, donde quedó el cursor si quedó en una línea de arriba del ancla, y si no, el principio de la
   * primera línea. `at`, si se da, manda (el `.` vuelve a donde se apretó).
   */
  private visualSnapshot(sel: { start: Pos; linewise: boolean }, at?: Pos): Snapshot {
    const cursor: Pos = at ?? (!sel.linewise ? sel.start : this.row < this.visualAnchor[0] ? this.cursor : [sel.start[0], 0]);
    return { lines: [...this.lines], cursor, marks: this.marks };
  }

  private visualChange(op: string, sel: { start: Pos; end: Pos; linewise: boolean }): VisualChange {
    const lines = sel.end[0] - sel.start[0] + 1;
    const end = screenAt(this.lines[sel.end[0]], sel.end[1], true);
    const cols = lines === 1 ? end - screenAt(this.lines[sel.start[0]], sel.start[1]) + 1 : end;
    const eol = !sel.linewise && this.want === Infinity;
    return { op, linewise: sel.linewise, lines, cols, ...(eol ? { eol } : {}) };
  }

  /**
   * El carácter de un `r<C-v>` o `r<C-q>` en visual, con `keys[at]` en el `r` (`literalArg`): `vlr<C-v>065` pone una `A`
   * en cada carácter de la selección, como en Vim. null si el `r` no lleva `<C-v>`. Una tecla sin código
   * (`vlr<C-v><Left>`) es `invalid`: no reemplaza y la selección sigue, como con `r<Esc>`. La tecla que cortó la cuenta
   * (`vlr<C-v>65l`) hace lo suyo después, ya en normal.
   */
  private visualLiteral(keys: string[], at: number): { ch: string; next: number } | 'incomplete' | 'invalid' | null {
    if (keys[at + 1] !== 'C-v' && keys[at + 1] !== 'C-q') return null;
    return literalArg(keys, at + 2);
  }

  private visualReplace(ch: string, undoAt?: Pos): void {
    this.noteResel();
    const sel = this.selection!;
    const before = this.visualSnapshot(sel, undoAt);
    const change = this.visualChange('r', sel);
    this.exitVisual();
    before.visual = this.lastVisual;
    if (!isCharKey(ch)) return;
    for (let r = sel.start[0]; r <= sel.end[0]; r++) {
      const line = this.lines[r];
      const from = sel.linewise || r > sel.start[0] ? 0 : sel.start[1];
      const to = sel.linewise || r < sel.end[0] ? line.length : Math.min(line.length, afterCluster(line, sel.end[1]));
      // Un carácter de `ch` por carácter de la selección: un emoji, de los dos lados, cuenta uno (#207).
      this.lines[r] = line.slice(0, from) + ch.repeat(charCount(line.slice(from, Math.max(from, to)))) + line.slice(to);
    }
    this.setCursor(sel.linewise ? [sel.start[0], 0] : sel.start);
    if (sel.linewise) this.noteChange([sel.start[0], 0], [sel.end[0], Infinity]);
    else this.noteChange(sel.start, sel.end);
    if (!sameLines(before.lines, this.lines)) {
      this.pushUndo(before);
      this.lastChange = { reg: null, count: null, keys: [], visual: { ...change, ch } };
    }
  }

  // ── Línea de comandos ───────────────────────────────────────────────────────

  /** Abre la línea de comandos con `text` ya escrito (su primer carácter es `:`, `/` o `?`); al cerrarla vuelve a `back`. */
  private openCmdline(text: string, back: Mode): void {
    // Vim calcula la columna deseada que estaba por recalcular antes de correr la línea (`:2norm j` tras `/o`).
    this.wantPending = false;
    this.cmdlineReturn = back;
    this.setCmdline(text);
    this.cmdlineRegPending = false;
    this.cmdlineLiteral = null;
    this.historyFrom = null;
    this.historyAt = this.historyOf(text).length;
    this.mode = 'cmdline';
  }

  private setCmdline(text: string, at = text.length): void {
    this.cmdline = text;
    this.cmdlineAt = at;
  }

  private cmdlineKey(key: string): void {
    if (this.cmdlineRegPending) {
      // `<C-r><C-r>x` y `<C-r><C-o>x` hacen lo mismo que `<C-r>x`: aquí lo que se trae siempre entra como texto.
      if (key === 'C-r' || key === 'C-o') return;
      this.cmdlineRegPending = false;
      this.writeCmdline(this.cmdlineRegister(key));
      return;
    }
    if (this.cmdlineLiteral) {
      this.literalKey(key);
      return;
    }
    const line = this.cmdline;
    const at = this.cmdlineAt;
    if (key === 'Up' || key === 'Down' || key === 'C-p' || key === 'C-n') {
      this.recall(key === 'Up' || key === 'C-p', key === 'Up' || key === 'Down');
      return;
    }
    this.historyFrom = null;
    // `<C-j>` corre la línea como Enter: así termina un `:` o una búsqueda que `@` lee de un registro.
    switch (key === 'C-j' ? 'CR' : key) {
      case 'Esc':
      case 'C-c':
        // Vim también guarda en el historial una línea que se deja sin correr.
        this.remember(line);
        this.closeCmdline();
        this.searchOp = null;
        return;
      case 'BS':
      case 'Del':
        if (line.length <= 1) {
          this.closeCmdline();
          this.searchOp = null;
        } else if (key === 'Del' && at < line.length) this.setCmdline(line.slice(0, at) + line.slice(at + widthAt(line, at)), at);
        else if (at > 1) {
          const from = at - widthBefore(line, at);
          this.setCmdline(line.slice(0, from) + line.slice(at), from);
        }
        return;
      case 'C-w': {
        const from = 1 + wordBefore(line.slice(1, at));
        this.setCmdline(line.slice(0, from) + line.slice(at), from);
        return;
      }
      case 'C-u':
        this.setCmdline(line[0] + line.slice(at), 1);
        return;
      case 'Left':
        if (at > 1) this.cmdlineAt -= widthBefore(line, at);
        return;
      case 'Right':
        if (at < line.length) this.cmdlineAt += widthAt(line, at);
        return;
      case 'C-b':
        this.cmdlineAt = 1;
        return;
      case 'C-e':
        this.cmdlineAt = line.length;
        return;
      case 'C-r':
        this.cmdlineRegPending = true;
        return;
      case 'C-v':
      case 'C-q':
        this.cmdlineLiteral = newLiteral();
        return;
      // Las teclas de Ctrl que la línea de comandos no usa se escriben tal cual, como en Vim: `:norm <C-a>` suma.
      // `<C-a>`, `<C-d>` y `<C-l>` completan en Vim mientras se escribe el nombre del comando (`:s<C-d>`): el motor no
      // completa, y ahí no escriben nada.
      case 'C-a':
      case 'C-d':
      case 'C-l':
        if (line[0] === ':' && /^:[\s\d,.;$%'<>+\-*]*[a-z]*$/i.test(line.slice(0, at))) return;
        this.writeCmdline(keysToText([key]));
        return;
      case 'C-f':
      case 'C-g':
      case 'C-o':
      case 'C-s':
      case 'C-t':
      case 'C-x':
      case 'C-y':
      case 'C-z':
        this.writeCmdline(keysToText([key]));
        return;
      case 'CR': {
        this.remember(line);
        // Una búsqueda desde el modo visual vuelve a él, con la selección hasta lo encontrado.
        this.closeCmdline();
        const typed = line.length > 1 && line[0] === ':' && this.typedCmdline;
        const outerRunning = this.typedRunning;
        const mine = [...line, 'CR'];
        let keep = false;
        if (typed) this.typedRunning = mine;
        try {
          this.runCmdline(line);
        } finally {
          if (typed) {
            keep = this.typedRunning === mine;
            this.typedRunning = outerRunning;
          } else if (line[0] === ':' && this.typedRunning) {
            // Como `do_cmdline` de Vim: la línea que escribió el jugador pasa a ser la de `@:` cuando termina otra línea
            // de `:` que corrió adentro (de un `:normal` o una macro), salvo que esa haya corrido `@:`. Así
            // `:norm :1d^M@:` repite la de afuera, y `:norm :norm @:^V^M^M`, la de antes.
            this.lastCmdline = this.typedRunning;
            this.typedRunning = null;
          }
        }
        // Lo que repite `@:`: la última línea de `:` que se escribió (no una de adentro de otra ni de una macro), aunque
        // un comando suyo haya fallado, como Vim. Una que corrió `@:` no queda (`do_execreg` borra `new_last_cmdline`):
        // después de `:norm x@:`, `@:` repite la de antes.
        if (keep) this.lastCmdline = mine;
        return;
      }
      case 'Tab':
        return;
    }
    if (isCharKey(key)) this.writeCmdline(key);
  }

  /** La tecla que sigue a `<C-v>` en la línea de comandos (`literalStep`). */
  private literalKey(key: string): void {
    const got = literalStep(this.cmdlineLiteral!, key);
    if (!got) return;
    this.cmdlineLiteral = null;
    // El carácter 0 queda como un salto de línea, como en Vim.
    this.writeCmdline(got.text === '\0' ? '\n' : got.text);
    if (got.cut) this.cmdlineKey(key);
  }

  private closeCmdline(): void {
    this.cmdline = '';
    this.mode = this.cmdlineReturn;
  }

  /** Si la línea de `:` la escribió el jugador, y no una macro ni otro comando. */
  private get typedCmdline(): boolean {
    return this.depth === 0 && this.grouping === 0;
  }

  private writeCmdline(text: string): void {
    // `<C-r>:` trae la línea anterior entera: repetido, la duplica en cada vuelta.
    if (this.cmdline.length + text.length > MAX_CMDLINE) return;
    this.setCmdline(this.cmdline.slice(0, this.cmdlineAt) + text + this.cmdline.slice(this.cmdlineAt), this.cmdlineAt + text.length);
  }

  /**
   * Lo que trae `<C-r>` a la línea de comandos: un registro (con sus saltos de línea como `^M`), `/`, `:` y `.` (la
   * última búsqueda, el último comando y lo último escrito), y lo que hay bajo el cursor del texto: `<C-w>` la palabra,
   * `<C-a>` hasta los blancos y `<C-l>` la línea.
   */
  private cmdlineRegister(name: string): string {
    const line = this.lines[this.row];
    if (name === 'C-l') return line;
    if (name === 'C-w' || name === 'C-a') {
      const ident = identUnderCursor(line, this.col, name === 'C-w');
      return ident ? line.slice(ident.start, ident.end) : '';
    }
    if (name === '/') return this.lastSearch?.pattern ?? '';
    if (name === ':') return this.lastCmdline?.slice(1, -1).join('') ?? '';
    // `.` es lo último que se escribió, con sus teclas como texto: un Enter entra como `\r`.
    if (name === '.') return this.readRegister('.')?.text ?? '';
    const reg = isCharKey(name) ? this.registers[regName(name)] : undefined;
    return reg ? (reg.linewise ? reg.text + '\n' : reg.text).replaceAll('\n', '\r') : '';
  }

  private historyOf(line: string): string[] {
    return line[0] === ':' ? this.history.ex : this.history.search;
  }

  /** Anota una línea en su historial. La que ya estaba pasa a ser la más nueva. */
  private remember(line: string): void {
    if (line.length <= 1 || (line[0] === ':' && !this.typedCmdline)) return;
    const entry = line[0] === ':' ? line.slice(1) : line;
    const list = this.historyOf(line);
    const old = list.indexOf(entry);
    if (old >= 0) list.splice(old, 1);
    list.push(entry);
    if (list.length > HISTORY_MAX) list.shift();
  }

  /**
   * `<Up>` y `<C-p>` traen la línea anterior del historial, y `<Down>` y `<C-n>` vuelven hacia la que se escribía. Las
   * flechas pasan solo por las que empiezan con lo que había antes del cursor.
   */
  private recall(back: boolean, samePrefix: boolean): void {
    const kind = this.cmdline[0];
    const list = this.historyOf(this.cmdline);
    this.historyFrom ??= this.cmdline.slice(1, this.cmdlineAt);
    const text = (i: number) => (kind === ':' ? list[i] : withDelimiter(list[i], kind));
    for (let i = this.historyAt + (back ? -1 : 1); i >= 0 && i <= list.length; i += back ? -1 : 1) {
      const plain: string = i === list.length ? this.historyFrom : kind === ':' ? list[i] : list[i].slice(1);
      if (samePrefix && !plain.startsWith(this.historyFrom)) continue;
      this.historyAt = i;
      this.setCmdline(kind + (i === list.length ? plain : text(i)));
      return;
    }
  }

  private runCmdline(line: string): void {
    const kind = line[0];
    const body = line.slice(1);
    if (kind === '/' || kind === '?') {
      const op = this.searchOp;
      this.searchOp = null;
      if (!this.readSearch(kind, body)) {
        this.message = 'No hay una búsqueda anterior';
        this.errored = true;
        this.fail();
        return;
      }
      // Con un operador esperando, la búsqueda es su movimiento; `.` repite las mismas teclas, con el patrón.
      if (op) {
        this.execNormal({ ...op, arg: body, body: [...op.body, ...body, 'CR'] });
        return;
      }
      const found = this.repeatSearch(kind === '/', this.searchCount);
      if (found) this.setCursor(found.pos);
      // Como `normal_search`, la que no encuentra también deja la columna deseada en la del cursor (#207).
      else this.wantHere();
      return;
    }
    const depth = this.undoStack.length;
    this.runEx(() => this.ex(body));
    this.runStuffedPuts(depth);
  }

  /** Lo que dejaron `:put .` de una línea de comandos ya corrida, en orden y donde esté el cursor, como en Vim. */
  private runStuffedPuts(depth: number): void {
    // Un `:g` escribe todo al final, donde quede el cursor; un `:normal`, al terminar cada comando.
    if (this.globalDepth > 0) return;
    const puts = this.stuffedPuts;
    this.stuffedPuts = [];
    // Un error en la línea descarta lo que esperaba, como el `flush_buffers` de Vim: `:put .|x` no escribe.
    if (puts.length === 0 || this.mode !== 'normal' || this.failed) return;
    for (const before of puts) {
      this.putInserted(before, 1, false);
      if (this.failed) break;
    }
    // Lo escrito llega sin cortar el deshacer: la línea de comandos y todo lo que dejó se deshacen de una vez.
    if (this.undoStack.length > depth + 1) this.undoStack.splice(depth + 1);
  }

  /**
   * Corre lo de una línea de `:` como un solo paso de deshacer. La respuesta a un rango al revés corre aparte, con
   * su propio paso, como en Vim, donde la tecla que responde corta el deshacer (`:1d|3,1d<CR>yu` solo deshace lo
   * segundo).
   */
  private runEx(run: () => void): void {
    const before = this.snapshot();
    const depth = this.undoStack.length;
    const outerStart = this.exStart;
    this.exStart = { before, depth, moved: false };
    const outerExUndoAt = this.exUndoAt;
    const outerExRedoAt = this.exRedoAt;
    const outerExMove = this.exMove;
    this.exUndoAt = null;
    this.exRedoAt = null;
    this.exMove = undefined;
    const outerRan = this.exRan;
    this.exRan = 0;
    const outerGlobal = this.exGlobal;
    this.exGlobal = false;
    const outerCut = this.macroCut;
    this.macroCut = null;
    const outerSync = this.syncAt;
    if (this.depth === 0 && this.grouping === 0) this.syncAt = this.undoStack.length + this.undoShifted;
    this.grouping++;
    try {
      run();
    } finally {
      this.grouping--;
      if (this.depth === 0 && this.grouping === 0) this.syncAt = outerSync;
    }
    const cut = this.macroCut;
    this.macroCut = cut ?? outerCut;
    const exUndoAt = this.exUndoAt;
    const exRedoAt = this.exRedoAt;
    const exMove = this.takeExMove();
    this.exUndoAt = outerExUndoAt;
    this.exRedoAt = outerExRedoAt;
    this.exMove = outerExMove;
    const ran = this.exRan;
    this.exRan = outerRan;
    const ranGlobal = this.exGlobal;
    this.exGlobal = outerGlobal || ranGlobal;
    const start = this.exStart;
    this.exStart = outerStart;
    // `:normal u` deshace de verdad, como en Vim: no se anota como un cambio, y lo que cambia después es un paso aparte.
    if (cut !== null) {
      const at = Math.max(0, cut - this.undoShifted);
      if (this.undoStack.length > at + 1) this.undoStack.splice(at + 1);
      // Lo que cambió después de un `:u` de la misma línea (`:u|d`).
      if (start.moved && !sameLines(start.before.lines, this.lines)) {
        this.undoStack.splice(at);
        this.pushUndo(this.exStep(start.before, exUndoAt, exRedoAt));
      }
      return;
    }
    // `:normal` y `:g` corren varios comandos, y cada uno anota su cambio: el comando entero se deshace de una vez. Un
    // paso que no cambió el texto (`:norm cl` en una línea vacía) también cuenta, como en Vim.
    const first = this.undoStack[depth];
    this.undoStack.splice(depth);
    if (this.mode !== 'normal') return;
    // Como en Vim, el cursor que guarda el paso es el del primer cambio de adentro (`:2norm Ax` lo deja al final de la 2).
    // Y la primera línea que guardó ese cambio (`:normal 3J` en líneas vacías): `<C-r>` vuelve ahí. Vim mira todas las
    // entradas del bloque y se queda con la de más arriba; tomar la del primero es una aproximación (`:normal GxggJ`
    // sobre «a».. «e» sigue distinto).
    const at = first?.cursor ?? exUndoAt;
    const step: Snapshot = first ? { ...before, cursor: first.cursor } : this.exStep(before, exUndoAt, exRedoAt);
    if (first?.at) step.at = first.at;
    // Frontera: con varios comandos separados por `|`, Vim lleva una entrada por cada `u_save`, con su `newsize`, y
    // `:>`, `:<` o `:s` guardan sin pasar por `splice`. Juntarlas en un rango da otra fila (`2G:5t5|2d<CR>3Gu<C-r>`
    // sobre «b», «», «b», «», «b», «»: Vim [1,0]), así que ahí queda solo la línea de un `J` o la cima de un bloque.
    if (ran > 1) {
      if (first?.plainFrom !== undefined) step.from = first.plainFrom;
      // Lo que guardó un comando que no dejó su propio paso tampoco junta rango: solo cuenta la línea de un `J`.
      const saved = this.savedFrom;
      this.savedFrom = null;
      const join = saved?.join ?? null;
      if (join !== null) step.from = Math.min(step.from ?? join, join);
      // Con el cursor de antes de `:m` o `:t` (`at`), Vim va a la primera línea que cambió en cada entrada, aunque otro
      // comando la deje igual a la de al lado: `4G:3t0|s/./Q/<CR>u<C-r>` sobre «Q», «a».. «e» vuelve a la 0. Solo la cima.
      if (step.at && saved?.top != null) step.from = Math.min(step.from ?? saved.top, saved.top);
      // Si todo lo guardaron comandos que anotan su entrada (`splice`, un `J` o un `:m`, y nada cambió más arriba sin
      // guardar), `<C-r>` sigue sus entradas una por una, como Vim, que no compara el cursor de antes con el cambio entero:
      // `5G:5t0|co4<CR>u<C-r>` sobre «ab cd», «ef», «», «gh», «ij kl», «m» vuelve a la 0, no a la 4.
      const entries = !first ? (saved?.entries ?? null) : null;
      if (entries && entries.length > 1) {
        let changed = 0;
        while (changed < before.lines.length && before.lines[changed] === this.lines[changed]) changed++;
        const top = Math.min(...entries.map((e) => e.top));
        const uh = step.at ?? step.cursor;
        const row = changed >= top ? redoEntriesRow(entries, uh[0], this.last) : null;
        if (row !== null) step.redoRow = row;
        // `u` también las sigue, de la última a la primera: `6G:.m0|+1m-1<CR>u` sobre «ab cd», «ef», «», «a», «ef», «  c»
        // vuelve a la 2, no a donde lo dejaba el primer `:m` (la 5). El cursor de antes queda para `<C-r>` (`at`).
        // Sin un `:g`, que guarda desde la línea donde corre, ni un texto que queda vacío (`UH_EMPTYBUF`), que Vim deshace
        // de otra forma (`3G:d|d|d<CR>u` sobre «», «ef», «e» vuelve a la 2).
        const undoAt = changed >= top && !ranGlobal && !this.bufEmpty() ? undoEntriesCursor(entries, uh, before.lines) : null;
        if (undoAt && cmpPos(undoAt, step.cursor) !== 0) {
          step.at = uh;
          step.cursor = undoAt;
        }
      }
    } else if (first?.from !== undefined) {
      step.from = first.from;
      step.fromSize = first.fromSize;
    }
    // Un `:m` que es todo el cambio de la línea sabe dónde lo deja `<C-r>`.
    if (!first && exMove && sameLines(exMove.pre, before.lines) && sameLines(exMove.post, this.lines)) step.redoRow = exMove.row;
    if (!sameLines(before.lines, this.lines)) this.pushUndo(step);
    // Cambiar algo por lo mismo (`:s/a/a/`, `:sort` de lo que ya estaba en orden) también deja su paso.
    else if (at) this.pushUndo(step);
  }

  /**
   * El paso de un comando de `:`: `u` deja el cursor en `undoAt` (el `exUndoAt` que calculó el comando). Si el comando
   * guardó otro cursor para `<C-r>` (`redoAt`, el `uh_cursor` de `:m` y `:t`), va aparte.
   */
  private exStep(before: Snapshot, undoAt: Pos | null, redoAt: Pos | null): Snapshot {
    if (!undoAt) return before;
    const step: Snapshot = { ...before, cursor: undoAt };
    if (redoAt && cmpPos(redoAt, undoAt) !== 0) step.at = redoAt;
    return step;
  }

  /** El `:m` que anotó la línea de `:` (`exMove`). Leerlo en un método evita que TypeScript lo dé por `undefined`. */
  private takeExMove(): MoveRedo | null | undefined {
    return this.exMove;
  }

  /** Anota el cursor de `u` y el de `<C-r>` del primer cambio de `:m` o `:t`, que guardan sin mover el cursor. */
  private noteExUndo(undoAt: Pos): void {
    if (this.exUndoAt) return;
    this.exUndoAt = undoAt;
    this.exRedoAt = this.cursor;
  }

  private parseAddress(s: string, i: number): [number | null, number] {
    let row: number | null = null;
    const base = this.exRow ?? this.row;
    // Como `get_address`, salta los espacios de delante: `:2, 4d` y `:1;  +1d`.
    while (s[i] === ' ' || s[i] === '\t') i++;
    const ch = s[i];
    if (ch !== undefined && /[0-9]/.test(ch)) {
      let num = '';
      while (i < s.length && /[0-9]/.test(s[i])) num += s[i++];
      row = Number(num) - 1;
    } else if (ch === '.') {
      row = base;
      i++;
    } else if (ch === '$') {
      row = this.last;
      i++;
    } else if (ch === "'" && i + 1 < s.length) {
      const m = s[i + 1];
      const vis = this.lastVisual;
      // Sin una de sus puntas (`:delm <`), las dos son la que queda: `markPos` lo resuelve.
      if (m === '<' && vis && !vis.noStart && !vis.noEnd) row = Math.min(vis.start[0], vis.end[0]);
      else if (m === '>' && vis && !vis.noStart && !vis.noEnd) row = Math.max(vis.start[0], vis.end[0]);
      else row = this.markPos(m)?.[0] ?? Infinity;
      i += 2;
    }
    // Como `get_address` de Vim, en vueltas: la línea siguiente (o anterior) con un patrón, dando la vuelta, desde el
    // cursor o desde la dirección de antes (`0/dos/`, `/ana//dos/`), y después los desplazamientos, con espacios
    // delante y un número solo valiendo por `+número` (`/ana/ +1`, `.2`). Otro patrón después de un desplazamiento
    // busca desde ahí (`/ana/+/dos/`). Cada patrón queda como la última búsqueda.
    do {
      for (let ch = s[i]; (ch === '/' || ch === '?') && row !== Infinity; ch = s[i]) {
        // En una dirección, Vim no mira los `[]`: `:/[/]/d` corta en la segunda `/` (`skip_range`).
        const end = skipEscaped(s, i + 1, ch);
        const pattern = rawPattern(s.slice(i + 1, end), ch) || this.lastSearch?.pattern;
        i = Math.min(s.length, end + 1);
        if (pattern) {
          this.lastSearch = { pattern, forward: ch === '/' };
          this.searchPattern = pattern;
        }
        // Con una dirección de antes en la línea 0 o más arriba, busca desde el cursor (`/dos/-9/ana/`). Después de un
        // `;` que cayó antes de la primera línea, el cursor está ahí: `/` empieza en la primera y `?` da la vuelta.
        const start = row !== null && row >= 0 ? Math.min(row, this.last) : base;
        const from: Pos =
          start < 0 ? (ch === '/' ? [this.last, Infinity] : [0, 0]) : [start, ch === '/' ? Infinity : 0];
        const found = pattern ? this.searchFrom(pattern, ch === '/', 1, from) : null;
        if (!found) return [NaN, i];
        row = found[0];
        // Lo que va pegado al patrón es el desplazamiento de la búsqueda (`do_search` de Vim): queda dentro del archivo
        // (`:/dos/-3d` borra la primera línea), a diferencia de los que vienen después de un espacio o de otro signo.
        if (s[i] === '+' || s[i] === '-' || /[0-9]/.test(s[i] ?? '')) {
          const sign = s[i] === '-' ? -1 : 1;
          if (s[i] === '+' || s[i] === '-') i++;
          let num = '';
          while (i < s.length && /[0-9]/.test(s[i])) num += s[i++];
          const by = sign * (num ? Number(num) : 1);
          row = Math.min(this.last, Math.max(0, row + by));
          this.lastSearch = { ...this.lastSearch!, offset: { line: true, end: false, by } };
        }
      }
      for (;;) {
        let j = i;
        while (s[j] === ' ' || s[j] === '\t') j++;
        const sign = s[j] === '-' ? -1 : 1;
        if (s[j] !== '+' && s[j] !== '-' && !(row !== null && /[0-9]/.test(s[j] ?? ''))) {
          i = j;
          break;
        }
        i = s[j] === '+' || s[j] === '-' ? j + 1 : j;
        let num = '';
        while (i < s.length && /[0-9]/.test(s[i])) num += s[i++];
        row = (row ?? base) + sign * (num ? Number(num) : 1);
      }
    } while ((s[i] === '/' || s[i] === '?') && row !== Infinity);
    return [row, i];
  }

  /**
   * Una línea de `:`: sus comandos, separados por `|`, hasta el primero que falla o hasta uno que pregunta,
   * que se guarda lo que sigue. `first` es un comando ya leído que va antes (el rango que se dio vuelta).
   */
  private ex(input: string | null, first?: () => void): void {
    const outer = this.failed;
    this.failed = false;
    this.exFailed = false;
    let beeped = false;
    let rest: string | null = input;
    let step = first;
    while ((step || rest !== null) && !this.failed && !this.exFailed) {
      let next = rest;
      // Otro comando después de un `:m` puede guardar deshacer sin cambiar el texto (`:1m3|norm x` en una línea vacía), y
      // en Vim esa entrada también cuenta para `<C-r>`: el `:m` ya no es todo el paso.
      if (this.exMove) this.exMove = null;
      this.exRan++;
      if (step) {
        step();
        step = undefined;
      } else {
        let command: string;
        [command, next] = splitBar(rest!);
        this.exCommand(command);
      }
      if (this.beeped) this.failed = false;
      beeped ||= this.beeped;
      this.beeped = false;
      if (this.question && this.question.rest === undefined) {
        this.question.rest = next;
        break;
      }
      rest = next;
    }
    this.failed ||= outer || beeped;
    if (this.exFailed) this.errored = true;
  }

  private exCommand(input: string): void {
    const s = input.replace(/^\s+/, '');
    if (s.trim() === '') return;
    let i = 0;
    let r1: number | null = null;
    let r2: number | null = null;
    if (s[0] === '%') {
      r1 = 0;
      r2 = this.last;
      i = 1;
    } else {
      [r1, i] = this.parseAddress(s, 0);
      // Con más de dos direcciones, valen las dos últimas.
      while (s[i] === ',' || s[i] === ';') {
        const prev: number = r2 ?? r1 ?? this.exRow ?? this.row;
        if (Number.isNaN(prev) || prev === Infinity) break;
        // Con `;`, la que sigue se cuenta desde esta, y el cursor va ahí aunque después algo falle (`:2;-9`). Una
        // después de la última lo deja en la última; una antes de la primera, en la primera, pero lo que sigue se
        // cuenta desde la que se pidió (`:-9;+2` falla con E16).
        if (s[i] === ';') {
          this.exRow = prev < 0 ? prev : null;
          this.setCursor([Math.min(this.last, Math.max(0, prev)), this.col]);
        }
        r1 = prev;
        [r2, i] = this.parseAddress(s, i + 1);
        r2 ??= this.exRow ?? this.row;
      }
      this.exRow = null;
    }
    // El patrón de una dirección no está: `searchFrom` ya avisó.
    if (Number.isNaN(r1) || Number.isNaN(r2)) {
      this.exFailed = true;
      this.fail();
      return;
    }
    if (r1 === Infinity || r2 === Infinity) {
      this.message = 'Esa marca no está puesta';
      this.exFailed = true;
      this.fail();
      return;
    }
    this.exRange(s, i, r1, r2);
  }

  /** La respuesta a lo que preguntó `:`. Una tecla que no vale se come y la pregunta sigue. */
  private answer(key: string): void {
    const question = this.question!;
    if (!question.keys.includes(key)) return;
    question.unshow?.();
    this.runEx(() => {
      const then = question.answer(key);
      if (then === 'otra') return;
      this.question = null;
      this.message = '';
      if (then) this.ex(question.rest ?? null, then);
    });
    if (this.question === question) question.show?.();
  }

  /**
   * `:delmarks`, como `ex_delmarks` de Vim: letras sueltas, rangos (`a-d`, `A-Z`, `0-9`) y las marcas `^ . [ ] < > "`,
   * con o sin espacios. Lo que no se entiende corta ahí, con lo de antes ya borrado. `:delm!` borra las de minúscula, `^`,
   * `.`, `[`, `]` y la lista de cambios (`g;`), pero no las de mayúscula ni `<` y `>`.
   */
  private deleteMarks(bang: boolean, arg: string): void {
    const gone = new Set<string>();
    const bad = (msg: string) => {
      this.marks = Object.fromEntries(Object.entries(this.marks).filter(([name]) => !gone.has(name)));
      this.message = msg;
      this.exFailed = true;
      this.fail();
    };
    if (bang) {
      if (arg !== '') return bad('Con ! no van marcas: :delm! las borra todas');
      this.marks = Object.fromEntries(Object.entries(this.marks).filter(([name]) => !/^[a-z]$/.test(name)));
      this.insertMark = null;
      this.lastEdit = null;
      this.span = null;
      this.edits = [];
      this.editAt = 0;
      return;
    }
    if (arg === '') return bad('Falta qué marcas borrar: :delm a');
    const kind = (c: string | undefined) => (c === undefined ? null : /[a-z]/.test(c) ? 'a' : /[A-Z]/.test(c) ? 'A' : /[0-9]/.test(c) ? '0' : null);
    for (let i = 0; i < arg.length; i++) {
      const c = arg[i];
      const k = kind(c);
      if (k) {
        let to = c;
        if (arg[i + 1] === '-') {
          to = arg[i + 2];
          if (kind(to) !== k || to < c) return bad(`Esas marcas no se entienden: ${arg.slice(i)}`);
          i += 2;
        }
        for (let code = c.charCodeAt(0); code <= to.charCodeAt(0); code++) gone.add(String.fromCharCode(code));
      } else if (c === '^') this.insertMark = null;
      else if (c === '.') this.lastEdit = null;
      else if (c === '[' || c === ']') {
        if (this.span) this.span = c === '[' ? [null, this.span[1]] : [this.span[0], null];
      } else if (c === '<' || c === '>') {
        if (this.lastVisual) this.lastVisual = { ...this.lastVisual, [c === '<' ? 'noStart' : 'noEnd']: true };
      }
      // `"` es dónde estaba el cursor al salir del archivo: aquí no hay archivo, y no hace nada.
      else if (c !== ' ' && c !== '"') return bad(`Esas marcas no se entienden: ${arg.slice(i)}`);
    }
    this.marks = Object.fromEntries(Object.entries(this.marks).filter(([name]) => !gone.has(name)));
  }

  /** Un comando de `:` con su rango ya leído: `s` es el comando entero e `i`, dónde termina el rango. */
  private exRange(s: string, i: number, r1: number | null, r2: number | null): void {
    const hasRange = r1 !== null;
    if (r2 === null) r2 = r1;
    const clamp = (r: number) => Math.min(this.last, Math.max(0, r));
    let from = clamp(r1 ?? this.row);
    let to = clamp(r2 ?? this.row);
    if (from > to) [from, to] = [to, from];
    // `:normal`, `:s` y `:g` conservan los espacios del final (`:s/,/, ` los pone); los demás comandos no los miran.
    const restRaw = s.slice(i).replace(/^\s+/, '');
    const rest = restRaw.trimEnd();

    // Solo un rango: va a la segunda dirección, aunque el rango esté al revés (`:5,2`, como en Vim, sin preguntar).
    // Una después de la última vale por la última y la línea 0 por la 1, pero una antes de la 0 falla con E16 sin
    // mover el cursor (`:-9`); la primera dirección no se mira (`:-9,2` va a la 2).
    if (rest === '') {
      if (hasRange) {
        if ((r2 ?? this.row) < -1) {
          this.message = 'Rango inválido: esa línea no existe';
          this.exFailed = true;
          this.fail();
          return;
        }
        const row = clamp(r2 ?? this.row);
        this.setCursor([row, this.fnb(row)]);
      }
      return;
    }
    // Un rango al revés dentro de `:g` es un error que corta el `:g`, como en Vim (`:g/dos/;/ana/d`). Afuera, si el
    // comando existe, pregunta si lo da vuelta antes de mirar si las líneas existen (`:9,2d` da E16 después del `y`).
    if (r1 !== null && r2 !== null && r1 > r2) {
      if (this.inGlobal) {
        this.message = 'Rango al revés: pon primero la línea de más arriba';
        this.exFailed = true;
        this.fail();
        return;
      }
      if (takesRange(rest, restRaw)) {
        // El comando ya se leyó: sus direcciones no se vuelven a buscar. Con `n`, tampoco corre lo que sigue al `|`.
        this.question = { keys: ['y', 'n', 'Esc', 'C-c'], answer: (key) => (key === 'y' ? () => this.exRange(s, i, r2, r1) : null) };
        this.message = 'Rango al revés: ¿lo doy vuelta? (y/n)';
        return;
      }
    }
    // Una línea que no existe no se recorta si después viene un comando: `:1,9d` en tres líneas falla con E16, como
    // en Vim, y `2:` en la última línea (`:.,.+1`) también. La línea 0 vale por la 1 (`:0d`, `:.-1d` en la primera).
    const outside = (r: number | null) => r !== null && (r > this.last || r < -1);
    if (outside(r1) || outside(r2)) {
      this.message = 'Rango inválido: esa línea no existe';
      this.exFailed = true;
      this.fail();
      return;
    }
    if (/^(w|q|wq|x|q!|wq!|wa|qa|qa!|wqa)$/.test(rest)) {
      this.message = 'Aquí no hay archivo que guardar ni ventana que cerrar: ¡sigue practicando!';
      return;
    }
    if (/^noh(lsearch)?$/.test(rest)) return;
    const delm = EX_DELMARKS.exec(rest);
    if (delm) {
      if (hasRange) {
        this.message = ':delmarks no lleva rango';
        this.exFailed = true;
        this.fail();
        return;
      }
      this.deleteMarks(delm[1] === '!', delm[2]);
      return;
    }
    const sub = EX_SUB.exec(restRaw);
    if (sub) {
      const range: [number, number] = [from, to];
      this.substitute(sub[1], sub[2], range);
      return;
    }
    // `:s` y `:&` solos, con otras opciones o con una cuenta, repiten la última sustitución.
    const again = EX_AGAIN.exec(rest);
    if (again) {
      if (!this.lastSub) {
        this.message = 'Todavía no hay una sustitución que repetir';
        this.exFailed = true;
        this.fail();
        return;
      }
      // Como `do_sub`, tras `:s` (no `:&` ni `:~`) una letra que no es opción abre un patrón nuevo con ella de separador,
      // y una letra no puede serlo (E146): falla sin guardar nada. `:s z` no borra las opciones de `:&&`.
      if (/^s/.test(rest) && /^[a-zA-Z]/.test(again[1]) && !/^[cegriIp]/.test(again[1])) {
        this.message = 'Un separador de «:s» no puede ser una letra';
        this.exFailed = true;
        this.fail();
        return;
      }
      const options = rest.startsWith('~') ? again[1].replace(/^&?/, (amp) => amp + 'r') : again[1];
      this.runSubstitute(this.lastSub.pattern, this.lastSub.replacement, options, [from, to], true);
      return;
    }
    // `:g` lee `restRaw` y al comando solo le quita los espacios del principio: si es un `:normal`, los del final
    // son teclas (`:g/x/norm I- ` inserta "- "). Los demás comandos los vuelven a recortar al pasar por `ex`.
    const glob = EX_GLOBAL.exec(restRaw);
    if (glob) {
      // `\/` y `\?` reusan la última búsqueda y `\&` la última sustitución, como `ex_global` de Vim: no hay patrón que leer.
      const reuse = glob[3].length === 2 ? (glob[3][1] === '&' ? 'substitute' : 'search') : 'last';
      const { pattern, next } = reuse === 'last' ? readPattern(glob[4], 0, glob[3]) : { pattern: '', next: 0 };
      const all = !hasRange;
      const cmd = glob[4].slice(next).replace(/^\s+/, '');
      const invert = glob[1] === undefined || glob[2] === '!';
      // Un `:g` dentro de otro (`:v/x/d|g/e/t$`) mira solo la línea del cursor, como `ex_global` de Vim con
      // `global_busy`; con un rango que no sea el texto entero es E147, que corta el de afuera. Recorrer todo el texto
      // en cada vuelta lo hacía crecer sin fin con `@:` y le congelaba la pestaña a quien juega.
      if (this.inGlobal) {
        if (hasRange && (from !== 0 || to !== this.last)) {
          this.message = 'Un :g dentro de otro no lleva rango: mira solo la línea en que está';
          this.exFailed = true;
          this.fail();
          return;
        }
        this.globalOne(pattern, reuse, cmd, invert);
        return;
      }
      this.exGlobal = true;
      try {
        this.globalDepth++;
        try {
          this.global(pattern, reuse, cmd, invert, all ? 0 : from, all ? this.last : to);
        } finally {
          this.globalDepth--;
        }
      } finally {
        this.inGlobal = false;
      }
      return;
    }
    const lineCommand = parseLineCommand(rest);
    if (lineCommand) {
      // La línea 0 solo vale como tal para `:0pu`, que pone antes de la primera.
      this.lineCommand(lineCommand, from, to, { given: s[0] === '%' || s.slice(0, i).includes(',') ? 2 : hasRange ? 1 : 0, zero: r2 === -1 });
      return;
    }
    // `:<` y `:>`, repetidos para correr más de una vez (`:>>`) y con una cuenta de líneas desde la última del rango
    // (`:> 3`). Como `ex_operators` de Vim, guardan el deshacer antes de mirar si algo cambia, con el cursor en el
    // primer no blanco de la primera línea (#201), y dejan el cursor en el de la última.
    const shift = EX_SHIFT.exec(rest);
    if (shift) {
      let [top, bottom] = [from, to];
      if (shift[3] !== '') {
        const n = Number(shift[3]);
        if (n === 0) {
          this.message = 'Hace falta una cuenta mayor que cero';
          this.fail();
          return;
        }
        [top, bottom] = [to, Math.min(this.last, to + n - 1)];
      }
      this.pushUndo({ ...this.snapshot(), cursor: [top, this.fnb(top)] });
      this.setJump();
      this.shiftLines(shift[1], top, bottom, 1 + shift[2].length);
      this.noteChange([top, 0], [bottom, Infinity]);
      this.setCursor([bottom, this.fnb(bottom)]);
      return;
    }
    // Como `:normal u`: lo de antes en la misma línea es un cambio, y lo de después, otro.
    if (!hasRange && /^(u|un|und|undo|redo?)$/.test(rest)) {
      this.exHistory(rest.startsWith('u'));
      return;
    }
    const align = EX_ALIGN.exec(rest);
    if (align) {
      this.align(align[1].slice(0, 2) as 'le' | 'ri' | 'ce', Math.max(0, Number(align[2])), from, to);
      return;
    }
    const norm = EX_NORMAL.exec(restRaw);
    if (norm) {
      // Sin teclas, `:normal` es un error (E471, pide un argumento): corta la macro, el `:normal` o el `:g` que lo corre.
      if (!norm[1]) {
        this.message = 'Falta un argumento';
        this.exFailed = true;
        this.errored = true;
        this.fail();
        return;
      }
      // Lo escrito en la línea son caracteres, no notación: `<Esc>` son cinco letras y un `^A` de `<C-v><C-a>` es Ctrl+a.
      const keys = textToKeys(norm[1]);
      // Lo que cambió antes en la misma línea se anota ya, para que un `u` de adentro lo encuentre (`:d|norm u`).
      const { before, depth } = this.exStart;
      if (this.undoStack.length === depth && (this.exUndoAt || !sameLines(before.lines, this.lines))) {
        this.pushUndo(this.exStep(before, this.exUndoAt, this.exRedoAt));
        this.exUndoAt = null;
        this.exRedoAt = null;
      }
      const cutBefore = this.macroCut;
      this.macroCut = null;
      // Como `ex_normal` de Vim (`save_current_state`): un `<C-o>` de afuera espera a que termine, y uno de adentro no
      // pasa de su línea.
      const outerRestart = this.restartEdit;
      this.restartEdit = null;
      const top = hasRange ? from : this.row;
      const bottom = hasRange ? to : this.row;
      const outerErrored = this.errored;
      this.errored = false;
      for (let r = top; r <= bottom; r++) {
        // Como `ex_normal` de Vim: con rango, cada línea empieza en su columna 0; sin rango, las teclas corren
        // desde donde está el cursor (`lx:norm lx` borra la tercera letra, no la segunda). `:g` siempre pasa el rango.
        // Vim no corrige el rango si las teclas borran o unen líneas: una fila que ya no existe se recorta a la
        // última, que corre las teclas otra vez (`:%normal J` en cuatro líneas prueba `J` dos veces en la segunda).
        // Sin pedir la columna deseada (`toLineStart`): tras `/o` en «uno», `:2norm j` llega a la columna 2 de la tercera.
        if (hasRange) this.toLineStart(Math.min(r, this.last));
        // Como `ex_normal` de Vim, una selección que dejó la línea anterior sigue abierta: `:2,4norm v` la abre en la 2,
        // la cierra en la 3 y la abre otra vez en la 4, y en `:g/o/norm gn` cada `gn` la estira hasta lo siguiente.
        if (!this.mode.startsWith('visual')) this.mode = 'normal';
        this.pending = [];
        this.failed = false;
        // Como `exec_normal` de Vim, lo que deja un `:put .` de adentro se escribe ahí mismo, también dentro de un `:g`.
        const outerGlobal = this.globalDepth;
        this.globalDepth = 0;
        try {
          for (const k of keys) {
            this.process(k);
            if (this.failed) break;
          }
        } finally {
          this.globalDepth = outerGlobal;
        }
        // `process` puede haber cambiado el modo: TypeScript no lo sabe.
        const mode = this.mode as Mode;
        if (mode === 'insert' || mode === 'replace') this.finishInsert();
        else if (mode === 'cmdline') {
          // Una búsqueda a medias queda en el historial, como la que se deja con Esc, y vuelve al visual del que salió
          // (`:norm v/x` deja la selección). Una línea de `:` a medias vuelve a normal.
          if (this.cmdline) this.remember(this.cmdline);
          if (!this.cmdlineReturn.startsWith('visual')) this.cmdlineReturn = 'normal';
          this.closeCmdline();
        }
        // Lo que no hace es cerrar la selección: en Vim, `:norm gn` deja el visual abierto, y lo que se teclea después
        // trabaja sobre ella (`:norm gn<CR>d` borra lo encontrado). Solo una cuenta a medias (`:norm v2`, `v"a2`) lee
        // el Esc con que Vim completa lo que falta, y ese Esc la cierra (`nv_esc`); un registro solo (`v"a`) no lo lee.
        else if (mode.startsWith('visual') && countTail(this.pending)) this.visualKey('Esc');
        // Lo que quedó a medias se descarta, también un operador que esperaba su búsqueda (`:normal d/x`), un `<C-o>`
        // que esperaba su comando y una pregunta, que sin teclas se responde con Esc.
        if (this.question) this.answer('Esc');
        this.pending = [];
        this.searchOp = null;
        this.restartEdit = null;
      }
      this.restartEdit = outerRestart;
      this.failed = false;
      // Como `update_topline_cursor` al final de `ex_normal`: la columna deseada queda resuelta donde quedó el cursor, y
      // la vuelta siguiente de un `:g` la conserva (`:g/o/norm jx` baja a la columna que dejó la `x` de antes).
      this.wantPending = false;
      // Tras un `u` de adentro, lo que sigue en un `:g` (`:g/a/d|norm u`) se cuenta desde ahí.
      if (this.macroCut !== null) {
        const at = Math.max(0, this.macroCut - this.undoShifted);
        this.exStart = { before: this.undoStack[at] ?? this.snapshot(), depth: at, moved: true };
      } else this.macroCut = cutBefore;
      // Un error de adentro (no un pitido) corta el `:g` de afuera, como `emsg` de Vim con `global_busy`:
      // `:g/o/norm :foo^M` corre en la primera línea y para. Fuera de un `:g`, no corta nada más.
      this.exFailed = this.inGlobal && this.errored;
      this.errored ||= outerErrored;
      return;
    }
    const sort = EX_SORT.exec(rest);
    if (sort && /^[iun]*$/.test(sort[2])) {
      const top = hasRange ? from : 0;
      const bottom = hasRange ? to : this.last;
      const sorted = sortLines(this.lines.slice(top, bottom + 1), sort[2], sort[1] === '!');
      if (top === bottom) return;
      this.exUndoAt ??= this.undoCursor(top, bottom - top + 1);
      this.splice(top, bottom + 1 - top, ...sorted);
      this.noteEdit([top, 0]);
      this.setCursor([top, this.fnb(top)]);
      return;
    }
    this.message = `No es un comando del editor: ${rest}`;
    this.exFailed = true;
    this.fail();
  }

  /** `:left`, `:right` y `:center` (`ex_align` de Vim): la sangría de cada línea, para `arg` columnas de margen o de ancho. */
  private align(kind: 'le' | 'ri' | 'ce', arg: number, from: number, to: number): void {
    const width = arg || 80;
    this.exUndoAt ??= this.undoCursor(from, to - from + 1);
    for (let r = from; r <= to; r++) {
      const text = this.lines[r].replace(/^[ \t]+/, '');
      if (kind !== 'le' && text === '') continue;
      // Como `linelen` de Vim, el largo se mide con la sangría que había: un tabulador en medio ocupa según dónde cae.
      const line = this.lines[r].trimEnd();
      const free = width - screenAt(line, line.length) + screenAt(line, line.length - text.trimEnd().length);
      let indent = kind === 'le' ? arg : Math.max(0, kind === 'ri' ? free : Math.floor(free / 2));
      // Y en `:right`, al moverlo puede ocupar otra cosa: la sangría se ajusta hasta que calce.
      if (kind === 'ri' && text.includes('\t')) {
        const ends = (n: number) => screenAt(' '.repeat(n) + text.trimEnd(), n + text.trimEnd().length);
        while (indent > 0 && ends(indent) > width) indent--;
        while (indent > 0 && ends(indent + 1) <= width) indent++;
      }
      this.lines[r] = ' '.repeat(indent) + text;
    }
    this.noteEdit([from, 0]);
    this.setCursor([this.row, this.fnb()]);
  }

  /** `:undo` y `:redo`. Lo que cambió antes en la misma línea (`:d|u`) todavía no es un paso: se anota primero. */
  private exHistory(back: boolean): void {
    const { before, depth } = this.exStart;
    if (this.exUndoAt || !sameLines(before.lines, this.lines)) {
      this.undoStack.splice(depth);
      this.pushUndo(this.exStep(before, this.exUndoAt, this.exRedoAt));
      this.exUndoAt = null;
      this.exRedoAt = null;
    }
    this.failed = false;
    if (back) this.undo();
    else this.redo();
    // Sin nada que deshacer o rehacer, avisa y no falla: lo que sigue al `|` corre.
    if (this.failed) this.beep();
    this.exStart = { before: this.snapshot(), depth: this.undoStack.length, moved: true };
  }

  /**
   * Los comandos que trabajan con líneas enteras: `:d`, `:y`, `:m`, `:t` (o `:co`), `:j`, `:pu` y `:k` (o `:ma`). `given`
   * es cuántas direcciones se escribieron: sin ninguna, o con una sola, `:j` une también la siguiente.
   */
  private lineCommand(cmd: LineCommand, from: number, to: number, range: { given: number; zero: boolean }): void {
    const bad = (message: string) => {
      this.message = message;
      this.exFailed = true;
      this.fail();
    };
    let { given } = range;
    let arg = cmd.arg;
    let reg: string | null = null;
    if (cmd.name === 'd' || cmd.name === 'y') {
      // El registro va antes de la cuenta: `:d a 3`.
      const named = /^([a-zA-Z"_-])\s*(?=\d|$)/.exec(arg);
      if (named) {
        reg = named[1];
        arg = arg.slice(named[0].length);
      }
    }
    if (cmd.name === 'd' || cmd.name === 'y' || cmd.name === 'j') {
      if (arg !== '') {
        // Una cuenta son las líneas desde la última del rango, y la que se pasa del final se recorta.
        if (!/^\d+$/.test(arg)) return bad(`Sobra algo al final del comando: ${arg}`);
        if (Number(arg) === 0) return bad('Hace falta una cuenta mayor que cero');
        [from, to] = [to, Math.min(this.last, to + Number(arg) - 1)];
        given++;
      }
    }
    switch (cmd.name) {
      case 'd':
        // En el buffer vacío, `op_delete` sale antes de todo: ni registro ni paso de deshacer.
        if (this.bufEmpty()) return;
        this.exUndoAt ??= [from, this.fnb(from)];
        this.setJump();
        this.store(reg, this.lines.slice(from, to + 1).join('\n'), true, 'delete');
        this.deleteLines(from, to);
        this.noteChange([from, 0], [from, 0]);
        return;
      case 'y':
        this.store(reg, this.lines.slice(from, to + 1).join('\n'), true, 'yank');
        // `:y _`, como `"_y`, no mueve `'[` ni `']`: `:yank` también pasa por `op_yank`.
        if (regName(reg) !== '_') this.span = [[from, 0], [to, Infinity]];
        return;
      case 'j': {
        this.setCursor([from, this.col]);
        if (from === to) {
          if (given >= 2) return;
          if (from === this.last) return this.beep();
          to++;
        }
        this.exUndoAt ??= this.cursor;
        this.join(to - from + 1, cmd.bang);
        this.setCursor([from, this.fnb(from)]);
        return;
      }
      case 'k':
        if (!/^[a-zA-Z]$/.test(arg)) return bad('La marca es una letra: :k a');
        this.marks = { ...this.marks, [arg]: [to, this.fnb(to)] };
        return;
      case 'pu': {
        if (arg.length > 1) return bad(`Sobra algo al final del comando: ${arg}`);
        // `:put .` es `".p` (o `".P` con `!` o en la línea 0), como `do_put` de Vim: lo escrito se mete detrás de la
        // línea de comandos, y se escribe en la columna del cursor cuando ella termina (`:put .|s/x/y/` cambia primero).
        if (arg === '.') {
          const row = range.zero ? 0 : to;
          this.setCursor([row, this.byteColIn(row)]);
          if (this.lastInserted.length === 0) return bad('Todavía no escribiste nada que poner');
          this.stuffedPuts.push(cmd.bang || range.zero);
          return;
        }
        const val = this.readRegister(arg.toLowerCase() || '"');
        this.setCursor([to, this.col]);
        if (!val) return bad(`El registro ${arg || '"'} está vacío`);
        const added = val.text.split('\n');
        const at = cmd.bang || range.zero ? to : to + 1;
        this.exUndoAt ??= this.undoCursor(at, 0);
        this.adjustVisual(at, Infinity, added.length, 0);
        this.splice(at, 0, ...added);
        const end = at + added.length - 1;
        this.noteChange([at, 0], [end, 0]);
        this.setCursor([end, this.fnb(end)]);
        return;
      }
      case 'p': {
        // Como `ex_print` de Vim: una cuenta son las líneas desde la última del rango (recortadas al final), después
        // las opciones `l`, `#` y `p`, que solo cambian cómo se muestra. El cursor va al primer no blanco de la última
        // línea mostrada (`beginline`), que fija también la columna deseada; el texto no cambia ni hay paso de deshacer.
        if (cmd.bang) return;
        const f = /^(\d*)\s*[l#p]*\s*(?:".*)?$/.exec(arg);
        if (!f) return bad(`Sobra algo al final del comando: ${arg}`);
        if (f[1] !== '') {
          if (Number(f[1]) === 0) return bad('Hace falta una cuenta mayor que cero');
          to = Math.min(this.last, to + Number(f[1]) - 1);
        }
        // `ex_print` fija la marca de salto antes de mover (`''` vuelve), salvo dentro de un `:g`.
        this.setJump();
        this.setCursor([to, this.fnb(to)]);
        return;
      }
      case 'm':
      case 't': {
        const [row, next] = this.parseAddress(arg, 0);
        if (row === Infinity) return bad('Esa marca no está puesta');
        if (row === null || next !== arg.length || row > this.last || row < -1) return bad('Falta decir después de qué línea: una que exista, o 0 para el principio');
        if (cmd.name === 't') {
          const copied = this.lines.slice(from, to + 1);
          this.noteExUndo(this.undoCursor(row + 1, 0));
          this.adjustVisual(row + 1, Infinity, copied.length, 0);
          this.splice(row + 1, 0, ...copied);
          this.kept = null;
          this.setCursor([row + copied.length, this.fnb(row + copied.length)]);
          this.noteChange([row + 1, 0], [row + copied.length, 0]);
          return;
        }
        if (row >= from && row < to) return bad('No se puede mover un tramo adentro de sí mismo');
        this.moveLines(from, to, row + 1);
        return;
      }
    }
  }

  /**
   * Dónde queda el cursor al deshacer un cambio de `n` líneas en la fila `at` (`u_undoredo` de Vim): donde estaba, si era
   * en ellas o al lado, y si no, en la primera.
   */
  private undoCursor(at: number, n: number): Pos {
    if (this.row >= at - 1 && this.row <= at + n) return this.cursor;
    if (at <= this.last) return [at, this.fnb(at)];
    // Pasada la última línea, Vim la trae a la última y, si el cursor de antes estaba justo encima, vuelve a él (el
    // «off by one» de `u_undoredo`): `:1t$<CR>u` desde la penúltima vuelve a ella; desde otra, al primer no blanco de la última.
    return this.row + 1 === this.last ? this.cursor : [this.last, this.fnb(this.last)];
  }

  /**
   * La fila donde `<C-r>` deja el cursor después de pasar `n` líneas desde `from` a quedar antes de la fila `at`, como
   * `u_undoredo` de Vim con las dos entradas de `do_move`, que rehace en el orden en que se guardaron. La primera es
   * donde entran (`u_save(dest, dest + 1)`): el cursor de antes vuelve si cae en ellas o al lado; si no, va a la primera
   * que entró, contada antes de borrar las de origen. La segunda, de donde salen, solo cuenta hacia abajo (hacia arriba
   * queda debajo de la fila que ya eligió la primera), y solo con el cursor en la de encima o la primera que sale.
   * `G:1m3<CR>u<C-r>` sobre «a», «», «b», «», «c», «» deja la fila 3.
   */
  private moveRedoRow(from: number, n: number, at: number, down: boolean): number {
    const row = this.row;
    const near = (row >= at - 1 && row <= at + n) || (down && row >= from - 1 && row <= from);
    // Con el destino al final, la primera que entró queda pasada la última línea, y Vim la trae a la última antes de
    // mirar si cayó a una fila del cursor de antes (`G:1,2m$<CR>u<C-r>` desde la 2 de tres líneas vuelve a la 2).
    let target = Math.min(near ? row : at, this.lines.length - 1);
    // Como Vim al final de `u_undoredo`: a una fila del cursor de antes, vuelve a la suya.
    if (target === row + 1) target = row;
    return target;
  }

  /** `:m`: pasa las líneas `from` a `to` a quedar antes de la fila `at`, con sus marcas y la última selección. */
  private moveLines(from: number, to: number, at: number): void {
    const n = to - from + 1;
    const down = at > to;
    const by = down ? at - 1 - to : at - from;
    this.kept = null;
    if (by !== 0) {
      // Hacia arriba, deshacer pasa por las líneas donde quedaban las viejas, corridas por las nuevas.
      const nearOld = this.row >= from + n - 1 && this.row <= from + 2 * n;
      const nearNew = this.row === at - 1 || this.row === at;
      const old = Math.min(from + n, this.last);
      const pre = this.exMove === undefined ? [...this.lines] : null;
      const redoRow = this.moveRedoRow(from, n, at, down);
      this.noteExUndo(down ? this.undoCursor(from, n) : nearOld || nearNew ? this.cursor : [old, this.fnb(old)]);
      // Como `do_move`, guarda primero donde entran (`u_save(dest, dest + 1)`: ninguna línea vieja, `n` nuevas), que es
      // lo primero que mira `<C-r>`, y después de donde salen, ya corridas si entraron arriba (`newsize` 0). Hacia abajo
      // no corre el rango guardado del paso: solo suma las entradas.
      this.noteSaved(at, n, false, 0, !down, undefined, 0);
      this.noteSaved(down ? from : from + n, 0, false, 0, false, undefined, n);
      const moved = this.lines.splice(from, n);
      this.lines.splice(from + by, 0, ...moved);
      this.exMove = pre ? { row: redoRow, pre, post: [...this.lines] } : null;
      const move = ([r, c]: Pos): Pos => {
        if (r >= from && r <= to) return [r + by, c];
        if (down ? r > to && r < at : r >= at && r < from) return [down ? r - n : r + n, c];
        return [r, c];
      };
      this.moveMarks(move);
      const v = this.lastVisual;
      if (v) {
        if (this.visualBeforeChange === undefined) this.visualBeforeChange = v;
        this.lastVisual = { ...v, start: move(v.start), end: move(v.end) };
      }
    }
    this.setCursor([to + by, this.fnb(to + by)]);
    this.noteChange([from + by, 0], [to + by, 0], [Math.min(from, from + by), 0]);
  }

  private substitute(delim: string, spec: string, range: [number, number]): void {
    const { pattern, next } = readPattern(spec, 0, delim);
    const end = skipEscaped(spec, next, delim);
    this.runSubstitute(pattern || this.lastSearch?.pattern || '', spec.slice(next, end), spec.slice(end + 1), range);
  }

  /** `:s` con el patrón y el reemplazo ya resueltos: las opciones (`&` primero conserva las de antes) y la cuenta. */
  private runSubstitute(pattern: string, replacement: string, options: string, [from, to]: [number, number], again = false): void {
    // Como `do_sub` de Vim, las opciones van pegadas a la última barra de un `:s` nuevo (al repetir, `:& g`, el espacio
    // ya se saltó); después vienen la cuenta y un `"`, que es un comentario.
    const head = (again ? /^\s*(&?)([cegiInpr#l]*)/ : /^(&?)([cegiInpr#l]*)/).exec(options) ?? ['', '', ''];
    const opt = /^\s*(\d*)\s*(?:"[^]*)?$/.exec(options.slice(head[0].length));
    const fl = (head[1] ? (this.lastSub?.flags ?? '') : '') + head[2];
    // Cada `e` da vuelta el aviso, como `sub_parse_flags` de Vim: con `ee` vuelve a avisar.
    const quiet = (fl.match(/e/g)?.length ?? 0) % 2 === 1;
    // Con `e`, una cuenta 0 no es E939: el rango queda vacío y no cambia nada, pero lo demás se guarda (`do_sub`).
    if (!opt || (opt[1] !== '' && Number(opt[1]) === 0 && !quiet)) {
      // `do_sub` ya guardó el reemplazo y las opciones que leyó hasta el error: `:&&` y `:~` los usan con el patrón de
      // antes (el de un `:g`, si no hubo otro). La última búsqueda y el `~` del reemplazo no cambian.
      const kept = this.lastSub?.pattern ?? this.substitutePattern ?? '';
      this.lastSub = { pattern: kept, replacement, flags: fl.replace(/r/g, '') };
      const extra = options.slice(head[0].length).trim();
      this.message = opt
        ? 'La cuenta tiene que ser mayor que cero'
        : !again && head[0] === '' && /^[&cegiInpr#l]/.test(extra)
          ? `Las opciones de «:s» van pegadas a la última barra: ${extra}`
          : `Opciones que «:s» no conoce: ${extra}`;
      this.exFailed = true;
      this.fail();
      return;
    }
    // Con una cuenta, son esas líneas desde la última del rango.
    if (opt[1]) [from, to] = [to, Math.min(this.last, to + Number(opt[1]) - 1)];
    // Como `do_sub`, `r` solo elige el patrón al repetir (`:&r`, `:sr`, `:~`): uno escrito en `:s/b/X/r` manda.
    const pat = again && fl.includes('r') ? (this.lastSearch?.pattern ?? pattern) : pattern;
    this.lastSub = { pattern: pat, replacement, flags: fl.replace(/r/g, '') };
    if (pat) this.substitutePattern = pat;
    // Sin patrón, `do_sub` falla antes de leer el `~` (`regtilde`): sigue siendo el de antes.
    if (!pat) {
      this.message = 'Todavía no buscaste nada: falta el patrón';
      this.exFailed = true;
      this.fail();
      return;
    }
    // Vim no reemplaza con `:s/\\n//`: une las líneas del rango con la que sigue, como `gJ`.
    if (pat === '\\n' && replacement === '' && !head[1] && !opt[1] && /^[glp#]?$/.test(head[2]) && !again) {
      this.lastSearch = { ...this.lastSearch, pattern: pat, forward: this.lastSearch?.forward ?? true };
      this.remember('\0' + pat);
      this.setCursor([from, this.col]);
      const count = to - from + (to < this.last ? 2 : 1);
      if (count === 1) return;
      this.exUndoAt ??= this.cursor;
      this.join(count, true);
      return;
    }
    // Como `search_regcomp` de Vim, el patrón queda en el historial y como última búsqueda antes de compilarlo: uno que
    // no compila también (`n` lo vuelve a usar y falla).
    if (!again) {
      this.lastSearch = { ...this.lastSearch, pattern: pat, forward: this.lastSearch?.forward ?? true };
      // Un patrón escrito en `:s` también queda en el historial de búsquedas, sin un signo suyo.
      if (pattern !== '') this.remember('\0' + pattern);
    }
    // Entre `i` e `I` manda la última, como en `do_sub` (`:siI` no ignora mayúsculas).
    const compiled = compilePattern(pat, true, fl.replace(/[^iI]/g, '').endsWith('i'));
    if (!compiled) {
      this.message = `Patrón inválido: ${pat}`;
      this.exFailed = true;
      this.fail();
      return;
    }
    // Un `~` en el reemplazo es el reemplazo anterior, también al repetir; `\~`, una tilde (`regtilde` de Vim). Unir con
    // `:s/\\n//` no lo lee, y un patrón que no compila lo deja como estaba.
    const before = this.lastReplacement;
    this.lastReplacement = replacement.replace(/\\[^]|~/g, (x) => (x === '~' ? before : x));
    // Repetir un reemplazo con dos `~` lo duplica cada vez.
    if (this.lastReplacement.length > MAX_REPLACEMENT) {
      this.lastReplacement = before;
      this.message = 'Ese reemplazo ya quedó demasiado largo';
      this.exFailed = true;
      this.fail();
      return;
    }
    // Una cuenta 0 con `e`: no hay líneas que mirar.
    if (to < from) return;
    const parts = compileReplacement(this.lastReplacement);
    // Dos `g` se anulan: `:s/a/b/g` y después `:&&g` cambia solo la primera de cada línea.
    const global = (fl.match(/g/g)?.length ?? 0) % 2 === 1;
    const asks = (fl.match(/c/g)?.length ?? 0) % 2 === 1 && !this.inGlobal;
    if (fl.includes('n')) {
      const counts = compiled.joined
        ? countJoined(this.lines, compiled.regex, [from, to], global)
        : this.lines.slice(from, to + 1).map((line) => substituteSpans(line, compiled.regex, global).length).filter((n) => n > 0);
      const [hits, rows] = [counts.reduce((a, b) => a + b, 0), counts.length];
      this.message = hits > 0 ? `${hits} ${hits === 1 ? 'coincidencia' : 'coincidencias'} en ${rows} ${rows === 1 ? 'línea' : 'líneas'}` : `Patrón no encontrado: ${pat}`;
      if (hits > 0) {
        this.setCursor([this.row, this.fnb()]);
        if (this.inGlobal) this.globalBeginline = true;
        // Contar también mueve `'[` y `']`, sin ser un cambio.
        this.span = [[from, 0], [to, 0]];
      } else if (!quiet) this.fail();
      return;
    }
    // Dos `c` se anulan. Dentro de un `:g` no pregunta: cambia todo.
    if (asks) {
      if (compiled.joined) {
        this.message = 'Aquí `:s` con `c` no pregunta por un patrón que pasa de línea';
        this.exFailed = true;
        this.fail();
        return;
      }
      if (this.askSubstitute(compiled.regex, parts, global, from, to) || quiet) return;
      this.message = `Patrón no encontrado: ${pat}`;
      this.fail();
      return;
    }
    let changedRow = -1;
    let firstRow = -1;
    let total = 0;
    if (compiled.joined) {
      const { lines } = this;
      let moved = 0;
      for (const part of substituteJoined([...lines], compiled.regex, [from, to], global, (m) => expandReplacement(parts, m))) {
        const row = part.from + moved;
        const newLines = part.text.split('\n');
        this.exUndoAt ??= [row, 0];
        if (total === 0) {
          this.setJump();
          firstRow = row;
        }
        total += part.count;
        this.splice(row, part.to - part.from + 1, ...newLines);
        moved += newLines.length - (part.to - part.from + 1);
        changedRow = row + newLines.length - 1;
      }
      to = Math.max(0, to + moved);
    }
    for (let r = compiled.joined ? to + 1 : from; r <= to; r++) {
      const line = this.lines[r];
      let out = '';
      let lastIdx = 0;
      const spans = substituteSpans(line, compiled.regex, global);
      for (const m of spans) {
        out += line.slice(lastIdx, m.index) + expandReplacement(parts, [...m].map((x) => x ?? ''));
        lastIdx = m.index + m[0].length;
      }
      const n = spans.length;
      if (n === 0) continue;
      this.exUndoAt ??= [r, 0];
      if (total === 0) {
        this.setJump();
        firstRow = r;
      }
      out += line.slice(lastIdx);
      total += n;
      const newLines = out.split('\n');
      this.splice(r, 1, ...newLines);
      to += newLines.length - 1;
      r += newLines.length - 1;
      changedRow = r;
    }
    if (total === 0) {
      // Dentro de un `:g`, una línea sin el patrón no corta lo que sigue al `|` (`global_busy` de Vim).
      if (quiet || this.inGlobal) return;
      this.message = `Patrón no encontrado: ${pat}`;
      this.fail();
      return;
    }
    this.unkept = true;
    // Dentro de un `:g` queda en la columna 0, y el primer no blanco llega al terminar el `:g` (`global_busy` de Vim).
    this.setCursor([changedRow, this.inGlobal ? 0 : this.fnb(changedRow)]);
    this.noteChange([from, 0], [to, 0], [firstRow, 0]);
    if (this.inGlobal) this.globalBeginline = true;
  }

  /**
   * `:s///c`: pregunta en cada coincidencia, con el cursor en ella (`y` la cambia, `n` no, `a` esta y todas las que
   * quedan, `l` esta y termina; `q`, Esc y Ctrl-c terminan). Devuelve si había alguna. Lo que cambia entre dos teclas es
   * un paso de deshacer, como en Vim, y una línea cambia entera al dejarla: hasta entonces solo se ve lo que lleva.
   */
  private askSubstitute(re: RegExp, parts: ReplPart[], global: boolean, from: number, last: number): boolean {
    let to = last;
    let row = from;
    let spans: RegExpExecArray[] = [];
    let k = 0;
    /** La línea hasta lo último que se cambió, ya cambiada, y desde dónde sigue la original. */
    let out = '';
    let rest = 0;
    let firstRow = -1;
    let changedRow = -1;
    /** El buffer de verdad mientras se muestra una línea a medio cambiar. */
    let real: string[] | null = null;
    let at: Pos = this.cursor;
    /** La columna que buscan `j` y `k`: ir a una coincidencia no la cambia. */
    const { want } = this;

    const seek = (): boolean => {
      for (; row <= to; row++) {
        spans = substituteSpans(this.lines[row], re, global);
        if (spans.length > 0) break;
      }
      [k, out, rest] = [0, '', 0];
      return row <= to;
    };
    const take = (): void => {
      const m = spans[k++];
      out += this.lines[row].slice(rest, m.index) + expandReplacement(parts, [...m].map((x) => x ?? ''));
      rest = m.index + m[0].length;
      if (firstRow < 0) firstRow = row;
      changedRow = row;
    };
    /** Deja la línea y anota lo que cambió: al deshacer, el cursor vuelve a la última pregunta que no la cambió. */
    const leaveLine = (col: number): void => {
      if (changedRow === row) {
        this.exUndoAt ??= [row, col];
        const lines = (out + this.lines[row].slice(rest)).split('\n');
        this.splice(row, 1, ...lines);
        row += lines.length - 1;
        to += lines.length - 1;
        changedRow = row;
      }
      row++;
    };
    const show = (): void => {
      const m = spans[k];
      const before = (out + this.lines[row].slice(rest, m.index)).split('\n');
      at = [row + before.length - 1, before[before.length - 1].length];
      if (changedRow === row) {
        real = this.lines;
        this.lines = [...real.slice(0, row), ...(out + real[row].slice(rest)).split('\n'), ...real.slice(row + 1)];
      }
      this.setCursor(at);
      const now = expandReplacement(parts, [...m].map((x) => x ?? ''));
      const short = (text: string) => showControl(text.length > 24 ? `${[...text].slice(0, 23).join('')}…` : text);
      this.message = `¿Cambio «${short(m[0])}» por «${short(now)}»? y: sí · n: no · a: todas · l: esta y fin · q: fin`;
    };

    if (!seek()) return false;
    this.setJump();
    show();
    this.question = {
      keys: ['y', 'n', 'a', 'l', 'q', 'Esc', 'C-c'],
      show,
      unshow: () => {
        this.lines = real ?? this.lines;
        real = null;
      },
      answer: (key) => {
        const stop = !'yna'.includes(key);
        if (key === 'n') k++;
        else if (key === 'y' || key === 'a' || key === 'l') take();
        while (key === 'a' && k < spans.length) take();
        if (!stop && k < spans.length) {
          return 'otra';
        }
        leaveLine('yal'.includes(key) ? 0 : at[1]);
        while (!stop && seek()) {
          if (key !== 'a') return 'otra';
          while (k < spans.length) take();
          leaveLine(0);
        }
        return () => {
          if (changedRow >= 0) this.noteChange([from, 0], [to, 0], [firstRow, 0]);
          if (key === 'a') this.setCursor([changedRow, this.fnb(changedRow)]);
          else if (key === 'y' || key === 'l') this.setCursor([changedRow, 0]);
          else {
            this.setCursor(at);
            this.want = want;
          }
        };
      },
    };
    return true;
  }

  /**
   * El patrón de un `:g`, que queda como la última búsqueda; `null` si no hay o no se pudo leer. Vacío, toma el último
   * usado (`//`), el de la última búsqueda (`\/`, `\?`) o el de la última sustitución (`\&`).
   */
  private globalPattern(pattern: string, reuse: GlobalReuse): { pat: string; compiled: CompiledPattern } | null {
    const pat =
      pattern || (reuse === 'search' ? this.searchPattern : reuse === 'substitute' ? this.substitutePattern : this.lastSearch?.pattern);
    if (!pat) {
      // Sin patrón y sin una búsqueda anterior es E35 (`emsg` en `ex_global` de Vim), y sin una sustitución anterior, E33:
      // corta la macro y lo que sigue.
      this.message = reuse === 'substitute' ? 'No hay una sustitución anterior' : 'No hay una búsqueda anterior';
      this.exFailed = true;
      this.fail();
      return null;
    }
    const compiled = compilePattern(pat, false);
    if (!compiled) {
      this.message = `Patrón inválido: ${pat}`;
      this.exFailed = true;
      this.fail();
      return null;
    }
    // Queda como la última búsqueda y como el patrón de la última sustitución (`RE_BOTH` de Vim): lo toman `n`, un `//`
    // de adentro y `&`.
    this.lastSearch = { ...this.lastSearch, pattern: pat, forward: this.lastSearch?.forward ?? true };
    this.searchPattern = pat;
    this.substitutePattern = pat;
    if (pattern !== '') this.remember('\0' + pattern);
    if (this.lastSub) this.lastSub = { ...this.lastSub, pattern: pat };
    return { pat, compiled };
  }

  /** Un `:g` dentro de otro: corre el comando en la línea del cursor si calza, como `global_exe_one` de Vim. */
  private globalOne(pattern: string, reuse: GlobalReuse, command: string, invert: boolean): void {
    const found = this.globalPattern(pattern, reuse);
    if (!found) return;
    const { pat, compiled } = found;
    const row = this.row;
    const match = compiled.joined ? joinedRows(this.lines, compilePattern(pat)!.regex).has(row) : compiled.regex.test(this.lines[row]);
    if (match === invert) return;
    this.toLineStart(row);
    if (command.trim() === '') this.setCursor([row, this.fnb(row)]);
    else this.ex(command);
  }

  private global(pattern: string, reuse: GlobalReuse, command: string, invert: boolean, from: number, to: number): void {
    const found = this.globalPattern(pattern, reuse);
    if (!found) return;
    const { pat, compiled } = found;
    const rows: number[] = [];
    const joined = compiled.joined ? joinedRows(this.lines, compilePattern(pat)!.regex) : null;
    for (let r = from; r <= to; r++) if ((joined ? joined.has(r) : compiled.regex.test(this.lines[r])) !== invert) rows.push(r);
    if (rows.length === 0) {
      // Sin líneas marcadas no es un error: `ex_global` de Vim lo dice con `smsg`, no con `emsg`, así que no corta la
      // macro, el `:normal` ni lo que sigue (`qa:g/z/d<CR>jq@a` baja dos líneas).
      this.message = invert ? `El patrón está en todas las líneas: ${pat}` : `Patrón no encontrado: ${pat}`;
      return;
    }
    this.setJump();
    this.inGlobal = true;
    if (/^d(elete)?$/.test(command.trimEnd())) {
      // Como un `:d` por cada línea, de arriba hacia abajo: cada una corre los registros numerados y queda en `"1` la
      // última (`:g/o/d` deja la última borrada en `""` y en `"1`, y la anterior en `"2`).
      // En el buffer vacío cada `:d` sale antes de todo: ni registro ni paso de deshacer.
      if (this.bufEmpty()) return;
      this.exUndoAt ??= [rows[0], this.fnb(rows[0])];
      for (const r of rows) this.store(null, this.lines[r], true, 'delete');
      for (const r of [...rows].reverse()) this.splice(r, 1);
      if (this.lines.length === 0) {
        this.lines = [''];
        this.emptyBuf = true;
      }
      // El cursor queda donde lo deja el último `:d`: en la línea que ocupó el lugar de la última borrada.
      const at = rows[rows.length - 1] - (rows.length - 1);
      this.noteChange([at, 0], [at, 0]);
      const r = Math.min(at, this.last);
      this.setCursor([r, this.fnb(r)]);
      return;
    }
    // Cualquier otro comando (`s/…`, `normal …`) se corre en cada línea marcada, como `global_exe` de Vim: en cada
    // vuelta, la primera línea que siga marcada. La marca va con la línea, no con su número: una línea que el
    // comando cambia (`x`, `A`, la primera de un `J`) la conserva, y una que borra (`dd`, la segunda de un `J`) la
    // pierde, como `ml_replace` y `ml_delete` (#199). Para eso, mientras corre, cada línea lleva un id
    // (`trackLines`). Si el comando reemplaza el arreglo entero (deshacer), se vuelve a comparar el buffer de antes
    // y el de después (`remapRows`).
    this.globalBeginline = false;
    try {
      this.globalEach(rows, command);
    } finally {
      // Como al final de `global_exe` de Vim: si un `:s` cambió algo, el cursor queda en el primer no blanco de su
      // línea, también si un comando de después falló (`:g/dos/;/ana/s/^/X/`).
      if (this.globalBeginline) this.setCursor([this.row, this.fnb(this.row)]);
      this.globalBeginline = false;
    }
  }

  /** Corre el comando de un `:g` en cada línea marcada, hasta el primero que falla. */
  private globalEach(rows: number[], command: string): void {
    const ids = this.lines.map((_, i) => i);
    const fresh = { next: this.lines.length };
    let pending = new Set(rows);
    // Las líneas no cambian de orden (solo se borran o se agregan): la siguiente marcada está después de las que
    // seguían antes de la anterior, y se busca desde ahí. Recorrer desde 0 cada vez hacía cuadrático un `:g` largo.
    let scan = 0;
    while (pending.size > 0) {
      let r = -1;
      for (let i = scan; i < ids.length; i++) {
        if (pending.has(ids[i])) {
          r = i;
          break;
        }
      }
      if (r < 0) break;
      pending.delete(ids[r]);
      this.exFailed = false;
      const raw = this.lines;
      const log: TrackLog = { lines: null, ids: null, removed: 0 };
      const untrack = trackLines(raw, ids, fresh, log);
      try {
        // Como `global_exe` de Vim, sin pedir la columna deseada (`toLineStart`): tras `/o` en «uno», `:g/o/norm j`
        // deja el cursor en la columna 2 de la línea de abajo, no en la 0.
        this.toLineStart(r);
        if (command.trim() === '') this.setCursor([r, this.fnb(r)]);
        else this.ex(command);
      } finally {
        untrack();
      }
      if (this.exFailed) break;
      // Si el comando reemplazó el arreglo (deshacer) o lo alargó por un costado (una fila más allá del final), los ids
      // ya no alcanzan: se compara el buffer.
      if (this.lines === raw && ids.length === raw.length) {
        scan = Math.max(0, r - log.removed);
        continue;
      }
      // El arreglo se reemplazó: las marcas que quedan se buscan por el tramo que cambió, desde las filas de antes del
      // comando, y los ids se renumeran.
      const rest = (log.ids ?? ids).flatMap((id, i) => (pending.has(id) ? [i] : []));
      const moved = remapRows(log.lines ?? raw, this.lines, rest);
      scan = 0;
      ids.length = 0;
      for (let i = 0; i < this.lines.length; i++) ids.push(fresh.next++);
      pending = new Set(moved.map((i) => ids[i]));
    }
  }
}

/** Un comando de líneas enteras, ya reconocido por cualquiera de sus formas cortas. */
interface LineCommand {
  name: 'd' | 'y' | 'm' | 't' | 'j' | 'pu' | 'k' | 'p';
  bang: boolean;
  arg: string;
}

/** El nombre entero y desde cuántas letras vale, como en Vim: `:m`, `:mo`, `:mov` y `:move`. */
const LINE_COMMANDS: [string, number, LineCommand['name']][] = [
  ['delete', 1, 'd'],
  ['yank', 1, 'y'],
  ['move', 1, 'm'],
  ['copy', 2, 't'],
  ['t', 1, 't'],
  ['join', 1, 'j'],
  ['put', 2, 'pu'],
  ['mark', 2, 'k'],
  // `:p`, `:P`, `:nu`, `:#` y `:l` muestran líneas, y el editor no tiene dónde: queda lo que hacen con el cursor.
  ['print', 1, 'p'],
  ['Print', 1, 'p'],
  ['number', 2, 'p'],
  ['list', 1, 'p'],
];

function indentedLike(val: Register, model: string): Register {
  return { ...val, text: likeIndent(val.text.split('\n'), model).join('\n') };
}

/** Las líneas con la sangría de `model`, y entre ellas la misma diferencia que tenían (`]p`: `PUT_FIXINDENT` de Vim). */
function likeIndent(lines: string[], model: string): string[] {
  const width = (line: string) => screenAt(line, /^[ \t]*/.exec(line)![0].length);
  let shift: number | null = null;
  return lines.map((line) => {
    if (line === '') return line;
    shift ??= width(model) - width(line);
    return ' '.repeat(Math.max(0, width(line) + shift)) + line.replace(/^[ \t]*/, '');
  });
}

/**
 * Lo que cambia `:s` en una línea. Como `do_sub` de Vim: con `g`, algo vacío pegado al final de lo anterior no cuenta, y
 * si lo anterior llegó al final de la línea, tampoco lo que queda ahí (cambiar por `-` cada `x*` de `axb` da `-a-b`).
 */
function substituteSpans(line: string, re: RegExp, global: boolean): RegExpExecArray[] {
  const out: RegExpExecArray[] = [];
  let from = 0;
  let prev = -1;
  while (out.length === 0 || from < line.length) {
    re.lastIndex = from;
    const m = re.exec(line);
    if (!m) break;
    const end = m.index + m[0].length;
    if (end === from && prev === from) {
      from = nextIndex(line, from);
      continue;
    }
    out.push(m);
    if (!global) break;
    from = prev = end;
  }
  return out;
}

/** `:sort`: `i` no distingue mayúsculas, `n` mira el primer número de cada línea y `u` deja una de cada una. */
function sortLines(lines: string[], opts: string, reverse: boolean): string[] {
  const fold = (s: string) => (opts.includes('i') ? s.toLowerCase() : s);
  const num = (s: string) => {
    const m = /-?\d+/.exec(s);
    return m ? Number(m[0]) : -Infinity;
  };
  const compare = (a: string, b: string) => {
    const [x, y] = opts.includes('n') ? [num(a), num(b)] : [fold(a), fold(b)];
    return x < y ? -1 : x > y ? 1 : 0;
  };
  const sorted = [...lines].sort(compare);
  if (reverse) sorted.reverse();
  // `u` compara el texto entero, también con `n`: dos líneas con el mismo número quedan las dos.
  return opts.includes('u') ? sorted.filter((l, i) => i === 0 || fold(sorted[i - 1]) !== fold(l)) : sorted;
}

function byteLen(s: string): number {
  return new TextEncoder().encode(s).length;
}

/** La columna (en UTF-16) del carácter donde cae el byte `bytes` de la línea, como `mb_adjust_cursor` de Vim. */
function colAtByte(line: string, bytes: number): number {
  let col = 0;
  for (const ch of line) {
    bytes -= byteLen(ch);
    if (bytes < 0) return col;
    col += ch.length;
  }
  return col;
}

// Los comandos de `:` que llevan rango, como los reconoce `exRange`. Un registro pegado con `<C-r>` puede traer `\r`.
// Como `do_sub` de Vim, `:s[ubstitute]` se abrevia hasta `:s`, los blancos tras el nombre se saltan (`:s /a/X/`) y no
// separan un blanco, una letra (`check_regexp_delim`, E146), un dígito, `|` ni `"`: un dígito es la cuenta y `"` empieza
// un comentario (`:s"a"X"` repite la última sustitución). Un `_` y un `&` sí separan.
const SUB_NAME = String.raw`s(?:u(?:b(?:s(?:t(?:i(?:t(?:u(?:te?)?)?)?)?)?)?)?)?\s*`;
const EX_SUB = new RegExp(String.raw`^${SUB_NAME}([^a-zA-Z0-9\s"|])(.*)$`, 's');
// Solo `:s` lleva una opción pegada (`:sg`): `:substituteg` no es un comando. Como en `find_ex_command` de Vim, son `:s`
// con su opción `:sg`, `:sI`, `:si` (no `:sim`, `:sil` ni `:sig`), `:sr` (no `:sre`) y `:sc` (no `:scs`, `:scr` ni
// `:scrip…`); `:se`, `:sn`, `:sp` y `:sl` son otros comandos.
const S_OPTION = String.raw`g|I|i(?![mlg])|r(?!e)|c(?:$|(?![sr])[^](?:$|(?!i)[^](?!p)))`;
// `:s` solo repite la última sustitución, y también sus abreviaturas: `:sub`, `:su 2`, `:substitut`. `:&` igual, y `:~`
// con la última búsqueda, como si llevara `r`. Como en `do_sub`, un `"` tras las opciones y la cuenta empieza un
// comentario (`:s"…`, `:s g2"…`, `:si"…`), que `splitBar` deja entero.
const EX_AGAIN = new RegExp(
  String.raw`^(?:s(?=$|\s|\d|"|${S_OPTION})|su(?:b(?:s(?:t(?:i(?:t(?:u(?:te?)?)?)?)?)?)?)?(?=$|\s|\d|")|&|~)\s*(&?[a-zA-Z#]*\s*\d*\s*(?:"[^]*)?)$`,
);
/** El nombre de un `:s` que repite, sin patrón nuevo: hasta dónde llega su comentario lo decide `splitBar`. */
const EX_AGAIN_NAME = new RegExp(String.raw`^(?:s(?:u(?:b(?:s(?:t(?:i(?:t(?:u(?:te?)?)?)?)?)?)?)?)?(?![a-zA-Z])|s(?=${S_OPTION})|&|~)`);
// Como en la tabla de Vim, `:g[lobal]` lleva `!` y `:v[global]` no (E477), y como en `find_ex_command` el nombre termina
// en la primera no letra: `:gl` y `:vg` son `:global` y `:vglobal`, `:vlobal` y `:globall` no son comandos y `:g!lobal`
// es `:g!` con una letra por separador (E146). Como en `do_one_cmd`, los blancos tras el nombre se saltan (`:g /x/d`).
// Grupos: 1 el nombre `g…`, 2 su `!` (si lo hay, el `!` es siempre el del nombre, nunca el separador), 3 el separador y
// 4 lo que sigue. Sin el grupo 1, es `:v`. Como `check_regexp_delim`, solo una letra no separa (E146): un dígito o un `_`
// sí (`:g1ab1d`). Una `\` no separa: va con `/`, `?` o `&`, que reusan un patrón anterior, y con otra cosa es E10.
const GLOBAL_NAME = String.raw`(?:(g(?:l(?:o(?:b(?:al?)?)?)?)?)(?![a-zA-Z])(!|(?!!))|v(?:g(?:l(?:o(?:b(?:al?)?)?)?)?)?(?![a-zA-Z!]))\s*`;
const GLOBAL_SEP = String.raw`\\[/?&]|[^a-zA-Z\s\\]`;
const EX_GLOBAL = new RegExp(String.raw`^${GLOBAL_NAME}(${GLOBAL_SEP})(.*)$`, 's');
/** De dónde sale el patrón vacío de un `:g`: el último usado (`//`), la última búsqueda (`\/`) o la última sustitución (`\&`). */
type GlobalReuse = 'last' | 'search' | 'substitute';
/** Los comandos que se quedan con el resto de la línea, `|` incluido: `:g`, `:v` y `:normal`. */
const EX_WHOLE_LINE = new RegExp(String.raw`^(?:${GLOBAL_NAME}(?:${GLOBAL_SEP})|norm(?:al?)?(?![a-zA-Z]))`);
const EX_SHIFT = /^([<>])\s*(\1*)\s*(\d*)$/;
const EX_ALIGN = /^(le|lef|left|ri|rig|righ|right|ce|cen|cent|cente|center)(?![a-z])\s*(-?\d*)/;
// Como `do_one_cmd` de Vim, los blancos antes de las teclas se saltan (`:norm  x` es `:norm x`), y sin teclas es E471. Como
// `find_ex_command`, el nombre (`:norm`, `:norma` o `:normal`) termina en la primera no letra: `:norm!x` y `:norm|x`
// corren `x` y `|x`, y `:normaa` no es un comando.
const EX_NORMAL = /^norm(?:al?)?(?![a-zA-Z])!?[ \t]*(.*)$/s;
const EX_SORT = /^sort?(?:(!)\s*|\s+|$)([a-z]*)$/;
// `:delm`, `:delma`, …, `:delmarks`, con `!` o con las marcas (`:delm"` vale: el nombre termina en la primera no letra).
const EX_DELMARKS = /^delm(?:a(?:r(?:ks?)?)?)?(?![a-zA-Z])(!?)\s*(.*)$/;

/**
 * Si el comando lleva rango, y entonces un rango al revés pregunta: Vim no pregunta por un comando que no existe
 * (`:4,2foo` da E492).
 */
function takesRange(rest: string, restRaw: string): boolean {
  const sort = EX_SORT.exec(rest);
  return (
    [EX_AGAIN, EX_SHIFT, EX_ALIGN].some((re) => re.test(rest)) ||
    EX_SUB.test(restRaw) ||
    EX_GLOBAL.test(restRaw) ||
    EX_NORMAL.test(restRaw) ||
    parseLineCommand(rest) !== null ||
    (sort !== null && /^[iun]*$/.test(sort[2]))
  );
}

function parseLineCommand(text: string): LineCommand | null {
  // `:ka` es `:k a`: la marca va pegada.
  const k = /^k\s*([a-zA-Z]?)$/.exec(text);
  if (k) return { name: 'k', bang: false, arg: k[1] };
  // `:#!` es un comentario, como la primera línea de un guion: no mueve nada y se queda con el resto, `|` incluido.
  if (text.startsWith('#!')) return { name: 'p', bang: true, arg: '' };
  // `:#` es `:number`, y la cuenta puede ir pegada: `:#2`.
  const hash = /^#\s*(.*)$/.exec(text);
  if (hash) return { name: 'p', bang: false, arg: hash[1] };
  // Un nombre con mayúscula sigue con letras y cifras, como el de un comando del usuario en `find_ex_command` de Vim:
  // `:P2` es `:P`, y el `2` no es una cuenta.
  const m = /^([A-Z][a-zA-Z]*)[a-zA-Z0-9]*(!?)\s*(.*)$/.exec(text) ?? /^([a-z]+)(!?)\s*(.*)$/.exec(text);
  if (!m) return null;
  const found = LINE_COMMANDS.find(([name, min]) => m[1].length >= min && name.startsWith(m[1]));
  if (!found) return null;
  const name = found[2];
  if (m[2] === '!' && name !== 'j' && name !== 'pu') return null;
  return { name, bang: m[2] === '!', arg: m[3] };
}

/** Lo que cambió un comando de `:g`: las líneas y los ids de antes del primer cambio, y cuántas líneas borró. */
interface TrackLog {
  lines: string[] | null;
  ids: number[] | null;
  removed: number;
}

/**
 * Hace que `ids` siga a las líneas mientras corre el comando de un `:g`, y devuelve cómo dejar de seguirlas. Asignar
 * una fila la reemplaza y conserva su id; `splice` conserva los ids de las primeras filas que reemplaza (las que quita
 * y vuelve a poner), quita los de las que borra y da ids nuevos a las que agrega; `push` y `pop`, igual. Se tapan solo
 * esos tres métodos en el mismo arreglo (no un Proxy): leer una fila cuesta lo de siempre, y un `:g` de miles de
 * líneas no se vuelve diez veces más lento.
 */
function trackLines(lines: string[], ids: number[], fresh: { next: number }, log: TrackLog): () => void {
  // Antes del primer cambio se copian las líneas y los ids, por si el comando reemplaza el arreglo y hay que comparar.
  const touch = () => {
    if (log.lines) return;
    log.lines = [...lines];
    log.ids = [...ids];
  };
  const own = lines as string[] & Record<'splice' | 'push' | 'pop', unknown>;
  own.splice = (start: number, deleteCount?: number, ...items: string[]): string[] => {
    touch();
    const len = lines.length;
    const s = start < 0 ? Math.max(0, len + start) : Math.min(start, len);
    const del = deleteCount === undefined ? len - s : Math.min(Math.max(0, deleteCount), len - s);
    const keep = Math.min(del, items.length);
    log.removed += del - keep;
    ids.splice(s + keep, del - keep, ...items.slice(keep).map(() => fresh.next++));
    return Array.prototype.splice.call(lines, s, del, ...items) as string[];
  };
  own.push = (...items: string[]): number => {
    touch();
    for (let i = 0; i < items.length; i++) ids.push(fresh.next++);
    return Array.prototype.push.apply(lines, items);
  };
  own.pop = (): string | undefined => {
    touch();
    if (lines.length > 0) log.removed += 1;
    ids.pop();
    return Array.prototype.pop.call(lines) as string | undefined;
  };
  return () => {
    for (const m of ['splice', 'push', 'pop']) Reflect.deleteProperty(lines, m);
  };
}

/**
 * A dónde fueron a parar unas filas después de un cambio. Se busca el tramo que cambió (lo que no es prefijo
 * ni sufijo común): las filas de antes siguen en su lugar, las de después se corren lo que creció o encogió
 * el buffer, y las de dentro del tramo se mantienen si el tramo sigue teniendo esa fila o se dan por borradas.
 */
function remapRows(before: string[], after: string[], rows: number[]): number[] {
  let prefix = 0;
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix++;
  let suffix = 0;
  while (
    suffix < before.length - prefix &&
    suffix < after.length - prefix &&
    before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
  )
    suffix++;
  const oldEnd = before.length - suffix;
  const newEnd = after.length - suffix;
  const out: number[] = [];
  for (const r of rows) {
    if (r < prefix) out.push(r);
    else if (r >= oldEnd) out.push(r + (newEnd - oldEnd));
    else if (r < newEnd) out.push(r);
  }
  return out;
}

function toggleCase(ch: string): string {
  const up = ch.toUpperCase();
  return ch === up ? ch.toLowerCase() : up;
}

/** Como `swapchar` de Vim: rot13 solo mueve las letras ASCII; una «ñ» o una «Á» quedan como están. */
function rot13(s: string): string {
  return s.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
}

/** Lo que hace cada operador de la familia de `~` con un texto: `u` minúsculas, `U` mayúsculas, `?` rot13 y `~` invierte. */
function changeCase(kind: string, s: string): string {
  if (kind === 'u') return s.toLowerCase();
  if (kind === 'U') return s.toUpperCase();
  if (kind === '?') return rot13(s);
  return [...s].map(toggleCase).join('');
}

/**
 * Parte una línea de `:` en su primer comando y lo que sigue al `|`. `:g` y `:normal` se quedan con todo; en `:s`, el del
 * patrón o el reemplazo es una letra más, y en los otros `\\|` es una barra. En `:s`, un `"` después del reemplazo (o
 * del nombre, si repite) empieza un comentario que se queda con el resto, `|` incluido, como en `do_sub` de Vim.
 */
function splitBar(line: string): [string, string | null] {
  const start = /^(?:'.|[\s%.$+\-,;\d]|\/(?:\\.|[^\\/])*(?:\/|$)|\?(?:\\.|[^\\?])*(?:\?|$))*/.exec(line)![0].length;
  const rest = line.slice(start);
  if (EX_WHOLE_LINE.test(rest) || rest.startsWith('#!')) return [line, null];
  let i = start;
  const sub = new RegExp(String.raw`^${SUB_NAME}([^a-zA-Z0-9\s"|])`).exec(rest);
  if (sub) {
    i = readPattern(line, i + sub[0].length, sub[1]).next;
    i = Math.min(line.length, skipEscaped(line, i, sub[1]) + 1);
  }
  // En `:p` y los suyos, un `"` también empieza un comentario que se queda con el `|`, como en `do_one_cmd` de Vim.
  const comment = sub !== null || EX_AGAIN_NAME.test(rest) || parseLineCommand(rest)?.name === 'p';
  let command = line.slice(0, i);
  for (; i < line.length; i++) {
    if (comment && line[i] === '"') return [line, null];
    if (line[i] === '|' && line[i - 1] !== '\\') return [command, line.slice(i + 1)];
    if (line[i] === '|') command = command.slice(0, -1);
    command += line[i];
  }
  return [command, null];
}

/** Un rango por caracteres que no toma nada (`dh` en la columna 0, `x` en una línea vacía): `oap->empty` de Vim. */
function emptyRange(range: OpRange): boolean {
  return range.type === 'exclusive' && cmpPos(range.start, range.end) === 0;
}

/** Los registros que solo se leen, como `valid_yank_reg` de Vim al escribir: `:`, `/`, `.` y `%`. */
function readOnlyReg(reg: string | null): boolean {
  return reg === ':' || reg === '/' || reg === '.' || reg === '%';
}

/** El registro que se lee: sin nombre es `""`, y con mayúscula, el de la minúscula (`"Ap` pega `a`). */
function regName(reg: string | null): string {
  if (!reg) return '"';
  return /^[A-Z]$/.test(reg) ? reg.toLowerCase() : reg;
}

/**
 * Dónde termina un patrón que empieza en `from`, como `skip_regexp` de Vim: en su próximo `delim`, o al final. No cuentan
 * el que va después de una barra invertida (`\\` es una barra, y ahí sí termina) ni el que está dentro de `[]`.
 */
function skipPattern(s: string, from: number, delim: string): number {
  let i = from;
  while (i < s.length && s[i] !== delim) {
    if (s[i] === '\\') i += 2;
    else if (s[i] === '[') i = skipCollection(s, i + 1);
    else i += 1;
  }
  return Math.min(i, s.length);
}

/** Dónde sigue el patrón después de un `[…]` que empieza en `from`. Un `]` al principio es un carácter más. */
function skipCollection(s: string, from: number): number {
  let i = s[from] === '^' ? from + 1 : from;
  if (s[i] === ']') i += 1;
  while (i < s.length && s[i] !== ']') {
    const named = /^\[:[a-z]+:\]/.exec(s.slice(i, i + 13));
    if (named) i += named[0].length;
    else i += s[i] === '\\' && /[\]^\-\\nrtebdoxuU]/.test(s[i + 1] ?? '') ? 2 : 1;
  }
  return i + 1;
}

/** El patrón que empieza en `from` y dónde sigue la línea después de su delimitador (el final si no lo tiene). */
function readPattern(s: string, from: number, delim: string): { pattern: string; next: number } {
  const end = skipPattern(s, from, delim);
  return { pattern: rawPattern(s.slice(from, end), delim), next: Math.min(s.length, end + 1) };
}

/**
 * Un patrón queda como se escribió, con sus barras: `\/` ya es una `/`. Solo `\?` entre `?` pierde la suya, como en Vim,
 * porque sería un operador; dentro de `[]` la conserva.
 */
function rawPattern(raw: string, delim: string): string {
  return delim === '?' ? raw.replace(/\[(?:\\.|[^\]\\])+\]|\\[^]/g, (part) => (part === '\\?' ? '?' : part)) : raw;
}

/** El próximo `delim` sin barra invertida desde `from`, o el final: en un reemplazo, `[` es una letra más. */
function skipEscaped(s: string, from: number, delim: string): number {
  let i = from;
  while (i < s.length && s[i] !== delim) i += s[i] === '\\' ? 2 : 1;
  return Math.min(i, s.length);
}
