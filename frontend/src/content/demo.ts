// Revisa la animación de una lección (`Level.demo`): que cada paso diga algo, que lo que nombra exista y que quepa en la
// pantalla de un teléfono. La de Vim se ejecuta con el motor de los retos, así que una tecla mal escrita o un paso que
// deja el editor a medio comando se ven aquí y no recién al mirarla.

import {
  BOARD_SHAPES,
  DEMO_KINDS,
  SYNTAXES,
  type BoardDemo,
  type CodeDemo,
  type Demo,
  type DemoTable,
  type SyntaxId,
  type TableDemo,
  type TerminalDemo,
  type TypingDemo,
  type VimDemo,
} from '../core/types';
import { KEYBOARD_LAYOUTS, LAYOUT_NAME, type KeyboardLayout } from '../core/keyboardLayout';
import { planFor } from '../ui/Keyboard';
import { Vim } from '../vim/engine';
import { parseKeys } from '../vim/keys';

/** Los límites de una animación: lo que cabe en un teléfono y se alcanza a leer mientras se mueve. */
export const DEMO_LIMITS = {
  minSteps: 2,
  maxSteps: 10,
  /** Una frase por paso, que se lee en unos segundos. */
  maxSay: 180,
  vimLines: 10,
  vimWidth: 44,
  vimKeysPerStep: 30,
  typingPerStep: 60,
  codeLines: 18,
  codeWidth: 64,
  terminalOut: 10,
  tableColumns: 6,
  tableRows: 8,
  cellLength: 24,
  boardNodes: 24,
  /** En un teléfono, el tablero mide unos 300 px: con más de 4 columnas, los textos ya no caben. */
  boardCols: 4,
  boardRows: 6,
  label: 48,
  /** Una tarjeta (`note`) es para una frase: lleva más texto. */
  noteLabel: 90,
} as const;

const L = DEMO_LIMITS;

export function validateDemo(demo: Demo | undefined): string[] {
  if (demo === undefined) return ['falta la animación de la lección (demo)'];
  const errors: string[] = [];
  if (!(DEMO_KINDS as readonly string[]).includes(demo.kind)) return [`la animación «${(demo as { kind: string }).kind}» no existe (valen: ${DEMO_KINDS.join(', ')})`];
  const steps = Array.isArray(demo.steps) ? demo.steps : [];
  if (steps.length < L.minSteps || steps.length > L.maxSteps) errors.push(`la animación lleva de ${L.minSteps} a ${L.maxSteps} pasos (tiene ${steps.length})`);
  steps.forEach((step, i) => {
    const say = typeof step.say === 'string' ? step.say : '';
    if (!say.trim()) errors.push(`paso ${i + 1}: falta la frase (say)`);
    if (say.length > L.maxSay) errors.push(`paso ${i + 1}: la frase tiene ${say.length} caracteres (a lo más ${L.maxSay})`);
    if (say.includes('\n')) errors.push(`paso ${i + 1}: la frase va en una sola línea`);
  });
  const at = (i: number, msg: string) => errors.push(`paso ${i + 1}: ${msg}`);
  switch (demo.kind) {
    case 'vim':
      checkVim(demo, errors, at);
      break;
    case 'typing':
      checkTyping(demo, at);
      break;
    case 'code':
      checkCode(demo, errors, at);
      break;
    case 'terminal':
      checkTerminal(demo, at);
      break;
    case 'table':
      checkTable(demo, errors, at);
      break;
    case 'board':
      checkBoard(demo, errors, at);
      break;
  }
  return errors;
}

type At = (step: number, msg: string) => void;

function checkSyntax(syntax: SyntaxId | undefined, errors: string[]) {
  if (syntax !== undefined && !SYNTAXES.includes(syntax)) errors.push(`el resaltado «${syntax}» no existe (valen: ${SYNTAXES.join(', ')})`);
}

function checkVim(demo: VimDemo, errors: string[], at: At) {
  const lines = demo.start.split('\n');
  if (lines.length > L.vimLines) errors.push(`el texto de la animación tiene ${lines.length} líneas (a lo más ${L.vimLines})`);
  if (lines.some((l) => [...l].length > L.vimWidth)) errors.push(`una línea del texto pasa de ${L.vimWidth} caracteres: no cabría en un teléfono`);
  const [r, c] = demo.cursor ?? [0, 0];
  if (r < 0 || r >= lines.length || c < 0 || c >= Math.max([...lines[r]].length, 1)) errors.push(`el cursor [${r}, ${c}] está fuera del texto`);
  const v = new Vim(demo.start, demo.cursor ?? [0, 0]);
  demo.steps.forEach((step, i) => {
    const keys = parseKeys(step.keys ?? '');
    if (keys.length > L.vimKeysPerStep) at(i, `tiene ${keys.length} teclas (a lo más ${L.vimKeysPerStep}): pártelo en dos pasos`);
    for (const k of keys) v.feed(k);
    // Un paso que termina con un comando a medias se vería con el operador colgando, sin que pase nada.
    if (v.pendingKeys.length > 0) at(i, `termina con un comando a medias (${v.pendingKeys.join('')})`);
    if (v.lines.length > L.vimLines + 2) at(i, `el texto crece a ${v.lines.length} líneas`);
  });
  // Como en los retos: la animación termina de vuelta en modo normal, que es parte del trabajo.
  if (v.mode !== 'normal') errors.push(`la animación termina en modo ${v.mode}: el último paso vuelve al modo normal`);
}

function checkTyping(demo: TypingDemo, at: At) {
  demo.steps.forEach((step, i) => {
    const text = typeof step.text === 'string' ? step.text : '';
    if (text.length === 0 || text.length > L.typingPerStep) at(i, `el texto tiene que tener entre 1 y ${L.typingPerStep} caracteres`);
    // En las dos distribuciones del teclado de la pantalla (#238): la animación dibuja la que eligió el jugador. Lo que
    // falta en una sola lo dice con su nombre.
    const chars = [...new Set(text)];
    const missingIn = (layout: KeyboardLayout) => chars.filter((ch) => planFor(ch, layout).finger === null);
    const inAll = chars.filter((ch) => KEYBOARD_LAYOUTS.every((l) => missingIn(l).includes(ch)));
    const list = (xs: string[]) => xs.map((ch) => JSON.stringify(ch)).join(', ');
    if (inAll.length) at(i, `no se puede tipear en el teclado de la pantalla: ${list(inAll)}`);
    for (const layout of KEYBOARD_LAYOUTS) {
      const only = missingIn(layout).filter((ch) => !inAll.includes(ch));
      if (only.length) at(i, `no se puede tipear en el teclado de la pantalla (${LAYOUT_NAME[layout]}): ${list(only)}`);
    }
  });
}

function checkCode(demo: CodeDemo, errors: string[], at: At) {
  checkSyntax(demo.syntax, errors);
  const lines = demo.code.split('\n');
  if (!demo.code.trim()) errors.push('falta el código');
  if (lines.length > L.codeLines) errors.push(`el código tiene ${lines.length} líneas (a lo más ${L.codeLines})`);
  if (lines.some((l) => l.length > L.codeWidth)) errors.push(`una línea del código pasa de ${L.codeWidth} caracteres`);
  demo.steps.forEach((step, i) => {
    if (step.line !== undefined) {
      if (!Number.isInteger(step.line) || step.line < 1 || step.line > lines.length) at(i, `la línea ${step.line} no existe (el código tiene ${lines.length})`);
      else if (step.hi !== undefined && !lines[step.line - 1].includes(step.hi)) at(i, `«${step.hi}» no está en la línea ${step.line}`);
    } else if (step.hi !== undefined) at(i, '«hi» destaca un trozo de la línea del paso: falta «line»');
    for (const [name, value] of Object.entries(step.vars ?? {})) {
      if (!name.trim()) at(i, 'una variable sin nombre');
      if (value !== null && typeof value !== 'string') at(i, `el valor de «${name}» tiene que ser texto (o null para quitarla)`);
      if (typeof value === 'string' && value.length > L.cellLength * 2) at(i, `el valor de «${name}» es muy largo`);
    }
    for (const field of ['out', 'err'] as const) {
      const text = step[field];
      if (text !== undefined && (typeof text !== 'string' || !text.length)) at(i, `«${field}» tiene que ser texto, no vacío`);
    }
    if (step.line === undefined && step.vars === undefined && step.out === undefined && step.err === undefined && i > 0)
      at(i, 'el paso no muestra nada: dale una línea, variables o salida');
  });
}

function checkTerminal(demo: TerminalDemo, at: At) {
  demo.steps.forEach((step, i) => {
    if (step.cmd === undefined && step.out === undefined) at(i, 'el paso necesita un comando (cmd), una salida (out) o los dos');
    if (step.cmd !== undefined && (!step.cmd.trim() || step.cmd.includes('\n'))) at(i, 'el comando va en una sola línea, no vacía');
    if (step.cmd !== undefined && step.cmd.length > L.codeWidth) at(i, `el comando pasa de ${L.codeWidth} caracteres`);
    if (step.out !== undefined) {
      const out = step.out.split('\n');
      if (out.length > L.terminalOut) at(i, `la salida tiene ${out.length} líneas (a lo más ${L.terminalOut})`);
      if (out.some((l) => l.length > L.codeWidth)) at(i, `una línea de la salida pasa de ${L.codeWidth} caracteres`);
    }
  });
}

function tableErrors(t: DemoTable | undefined, where: string): string[] {
  if (!t || !Array.isArray(t.columns) || !Array.isArray(t.rows)) return [`${where}: una tabla lleva columns y rows`];
  const errors: string[] = [];
  if (t.columns.length < 1 || t.columns.length > L.tableColumns) errors.push(`${where}: de 1 a ${L.tableColumns} columnas`);
  if (t.rows.length > L.tableRows) errors.push(`${where}: a lo más ${L.tableRows} filas`);
  t.rows.forEach((row, r) => {
    if (!Array.isArray(row) || row.length !== t.columns.length) errors.push(`${where}: la fila ${r} no tiene ${t.columns.length} celdas`);
    else if (row.some((cell) => typeof cell !== 'string')) errors.push(`${where}: las celdas de la fila ${r} van como texto`);
  });
  if ([...t.columns, ...t.rows.flat()].some((cell) => typeof cell === 'string' && cell.length > L.cellLength))
    errors.push(`${where}: una celda pasa de ${L.cellLength} caracteres`);
  return errors;
}

function checkTable(demo: TableDemo, errors: string[], at: At) {
  checkSyntax(demo.syntax, errors);
  errors.push(...tableErrors(demo.table, 'la tabla'));
  const codeLines = demo.code === undefined ? 0 : demo.code.split('\n').length;
  if (codeLines > L.codeLines) errors.push(`el código tiene ${codeLines} líneas (a lo más ${L.codeLines})`);
  let current = demo.table;
  demo.steps.forEach((step, i) => {
    if (step.table !== undefined) {
      for (const e of tableErrors(step.table, 'la tabla')) at(i, e);
      current = step.table;
    }
    if (step.line !== undefined && (!Number.isInteger(step.line) || step.line < 1 || step.line > codeLines))
      at(i, codeLines ? `la línea ${step.line} no existe` : '«line» marca una línea del código: falta «code»');
    for (const r of step.rows ?? []) if (!Number.isInteger(r) || r < 0 || r >= (current?.rows?.length ?? 0)) at(i, `la fila ${r} no existe`);
    for (const c of step.cols ?? []) if (!Number.isInteger(c) || c < 0 || c >= (current?.columns?.length ?? 0)) at(i, `la columna ${c} no existe`);
  });
}

function checkBoard(demo: BoardDemo, errors: string[], at: At) {
  const nodes = Array.isArray(demo.nodes) ? demo.nodes : [];
  const edges = demo.edges ?? [];
  if (nodes.length < 1 || nodes.length > L.boardNodes) errors.push(`el tablero lleva de 1 a ${L.boardNodes} piezas`);
  const nodeIds = new Set<string>();
  const notes = new Set(nodes.filter((n) => n.shape === 'note').map((n) => n.id));
  const labelMax = (id: string) => (notes.has(id) ? L.noteLabel : L.label);
  const num = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  const widths = new Map(nodes.map((n) => [n.id, typeof n.w === 'number' ? n.w : 1]));
  // Una pieza cabe si termina dentro de las 4 columnas y las 6 filas (x + w ≤ 4, y + 1 ≤ 6).
  const fits = (id: string, x: unknown, y: unknown) => num(x) && num(y) && x + (widths.get(id) ?? 1) <= L.boardCols && y + 1 <= L.boardRows;
  const span = `x + w hasta ${L.boardCols} e y hasta ${L.boardRows - 1}`;
  for (const n of nodes) {
    if (typeof n.id !== 'string' || !/^[\w-]+$/.test(n.id)) errors.push(`la pieza ${JSON.stringify(n.id)} necesita un id de letras, números, _ o -`);
    else if (nodeIds.has(n.id)) errors.push(`id de pieza repetido: «${n.id}»`);
    nodeIds.add(n.id);
    if (typeof n.label !== 'string' || n.label.length > labelMax(n.id)) errors.push(`«${n.id}»: el texto va de 0 a ${labelMax(n.id)} caracteres`);
    if (n.w !== undefined && !(typeof n.w === 'number' && n.w > 0)) errors.push(`«${n.id}»: el ancho (w) es un número mayor que 0`);
    else if (!fits(n.id, n.x, n.y)) errors.push(`«${n.id}»: no cabe en el tablero (${span})`);
    if (n.shape !== undefined && !(BOARD_SHAPES as readonly string[]).includes(n.shape)) errors.push(`«${n.id}»: la forma «${n.shape}» no existe (valen: ${BOARD_SHAPES.join(', ')})`);
  }
  const edgeIds = new Set<string>();
  for (const e of edges) {
    if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) errors.push(`la flecha ${e.from} → ${e.to} une piezas que no existen`);
    if (e.id !== undefined) {
      if (nodeIds.has(e.id) || edgeIds.has(e.id)) errors.push(`el id «${e.id}» de una flecha ya está usado`);
      edgeIds.add(e.id);
    } else if (e.hidden) errors.push(`la flecha ${e.from} → ${e.to} empieza oculta: necesita un id para aparecer`);
    if (e.label !== undefined && e.label.length > L.label) errors.push(`la flecha ${e.from} → ${e.to}: el texto pasa de ${L.label} caracteres`);
    if (e.dir !== undefined && !['to', 'both', 'none'].includes(e.dir)) errors.push(`la flecha ${e.from} → ${e.to}: dir vale to, both o none`);
  }
  const any = new Set([...nodeIds, ...edgeIds]);
  const shown = new Set<string>();
  demo.steps.forEach((step, i) => {
    for (const field of ['on', 'good', 'bad', 'dim', 'show', 'hide'] as const) {
      for (const id of step[field] ?? []) if (!any.has(id)) at(i, `${field}: «${id}» no es una pieza ni una flecha`);
    }
    for (const id of step.show ?? []) shown.add(id);
    for (const [id, label] of Object.entries(step.set ?? {})) {
      if (!nodeIds.has(id)) at(i, `set: «${id}» no es una pieza`);
      if (typeof label !== 'string' || label.length > labelMax(id)) at(i, `set: el texto de «${id}» va de 0 a ${labelMax(id)} caracteres`);
    }
    for (const [id, pos] of Object.entries(step.move ?? {})) {
      if (!nodeIds.has(id)) at(i, `move: «${id}» no es una pieza`);
      if (!Array.isArray(pos) || pos.length !== 2 || !fits(id, pos[0], pos[1])) at(i, `move: «${id}» va a un [x, y] dentro del tablero (${span})`);
    }
    for (const s of step.send ?? []) {
      if (!nodeIds.has(s.from) || !nodeIds.has(s.to)) at(i, `send: ${s.from} → ${s.to} une piezas que no existen`);
      if (s.label !== undefined && s.label.length > L.label) at(i, `send: el texto pasa de ${L.label} caracteres`);
    }
  });
  for (const n of nodes) if (n.hidden && !shown.has(n.id)) errors.push(`«${n.id}» empieza oculta y ningún paso la muestra`);
  for (const e of edges) if (e.hidden && e.id && !shown.has(e.id)) errors.push(`la flecha «${e.id}» empieza oculta y ningún paso la muestra`);
}
