// La línea de tiempo de una animación: la lista de cuadros que se muestran uno tras otro, cada uno con lo que se ve y
// cuánto dura. Se arma de una vez, sin DOM: el reproductor (LessonDemo.tsx) solo avanza por la lista, así que saltar a
// un paso o volver atrás es elegir un cuadro.
//
// Cada paso empieza con un cuadro de entrada (la frase ya está, la escena todavía como quedó el paso anterior) para
// que se alcance a leer qué va a pasar; siguen los cuadros de la acción (una tecla, un carácter) y termina con el
// cuadro del resultado, que dura lo que toma leer la frase.

import type {
  BoardDemo,
  BoardSend,
  CodeDemo,
  Demo,
  DemoTable,
  Pos,
  TableDemo,
  TerminalDemo,
  TypingDemo,
  VimDemo,
} from '../../core/types';
import { Vim, type Mode } from '../../vim/engine';
import { isCharKey, parseKeys } from '../../vim/keys';

/** Cuánto se sostiene el resultado de un paso: lo que toma leer su frase, entre 2 y 5,5 segundos. */
export function holdFor(say: string): number {
  return Math.min(5500, Math.max(2000, 1200 + say.length * 40));
}

/** Lo que dura el cuadro de entrada de un paso, antes de que pase algo. */
export const LEAD_MS = 650;

export interface VimScene {
  kind: 'vim';
  lines: string[];
  cursor: Pos;
  mode: Mode;
  selection: Vim['selection'];
  cmdline: string;
  pending: string;
  message: string;
  /** El registro en que se graba una macro, mientras dura la grabación (como «● grabando @a» del editor). */
  recording: string | null;
  /** Las teclas del paso hasta ahora, como se dibujan: una tecla o un texto escrito en modo insertar. */
  strip: { label: string; text: boolean }[];
}

export interface TypingScene {
  kind: 'typing';
  text: string;
  typed: number;
}

export interface CodeScene {
  kind: 'code';
  line?: number;
  hi?: string;
  /** Las variables a la vista, en el orden en que aparecieron, y si cambiaron en este paso. */
  vars: { name: string; value: string; changed: boolean }[];
  out: { text: string; err: boolean; fresh: boolean }[];
}

export interface TerminalScene {
  kind: 'terminal';
  lines: { text: string; cmd: boolean; fresh: boolean }[];
  /** El comando que se está escribiendo, hasta donde va. */
  typing?: string;
}

export interface TableScene {
  kind: 'table';
  line?: number;
  table: DemoTable;
  /** Cambia cuando la tabla es otra, para que entre con un fundido. */
  version: number;
  rows?: number[];
  cols?: number[];
}

export interface BoardScene {
  kind: 'board';
  labels: Record<string, string>;
  pos: Record<string, [number, number]>;
  visible: Record<string, boolean>;
  on: string[];
  good: string[];
  bad: string[];
  dim: string[];
  sends: BoardSend[];
}

export type Scene = VimScene | TypingScene | CodeScene | TerminalScene | TableScene | BoardScene;

export interface Frame {
  /** El paso al que pertenece, desde 0. */
  step: number;
  /** Cuánto dura, en milisegundos. */
  wait: number;
  /** El último cuadro del paso: ahí se ve el resultado. */
  end: boolean;
  scene: Scene;
}

export function buildTimeline(demo: Demo): Frame[] {
  switch (demo.kind) {
    case 'vim':
      return vimFrames(demo);
    case 'typing':
      return typingFrames(demo);
    case 'code':
      return codeFrames(demo);
    case 'terminal':
      return terminalFrames(demo);
    case 'table':
      return tableFrames(demo);
    case 'board':
      return boardFrames(demo);
  }
}

/** Dónde empieza y dónde termina cada paso en la lista de cuadros. */
export function stepBounds(frames: Frame[]): { start: number; end: number }[] {
  const bounds: { start: number; end: number }[] = [];
  frames.forEach((f, i) => {
    const b = (bounds[f.step] ??= { start: i, end: i });
    b.end = i;
  });
  return bounds;
}

// ── Vim ─────────────────────────────────────────────────────────────────────

const INSERT_LIKE = new Set<Mode>(['insert', 'replace', 'cmdline']);

function vimFrames(demo: VimDemo): Frame[] {
  const v = new Vim(demo.start, demo.cursor ?? [0, 0]);
  const frames: Frame[] = [];
  const snap = (strip: VimScene['strip']): VimScene => ({
    kind: 'vim',
    lines: [...v.lines],
    cursor: v.cursor,
    mode: v.mode,
    selection: v.selection,
    cmdline: v.cmdline,
    pending: v.pendingKeys.map(keyLabel).join(''),
    message: v.message,
    recording: v.recording,
    strip: strip.map((s) => ({ ...s })),
  });
  demo.steps.forEach((step, i) => {
    const strip: VimScene['strip'] = [];
    frames.push({ step: i, wait: LEAD_MS, end: false, scene: snap(strip) });
    const keys = parseKeys(step.keys ?? '');
    keys.forEach((key) => {
      // Lo que se escribe en modo insertar (o en la línea de comandos) va junto, como un texto: es escribir, no
      // una orden por tecla. Va más rápido, como se escribe de verdad.
      // Un emoji es una tecla de texto (`isCharKey`), aunque ocupe dos unidades UTF-16.
      const typing = INSERT_LIKE.has(v.mode) && isCharKey(key);
      const last = strip[strip.length - 1];
      if (typing && last?.text) last.label += key;
      else strip.push({ label: typing ? key : keyLabel(key), text: typing });
      v.feed(key);
      frames.push({ step: i, wait: typing ? 150 : 520, end: false, scene: snap(strip) });
    });
    // El último cuadro del paso (el de la última tecla, o el de entrada si no tiene teclas) muestra el resultado.
    const last = frames[frames.length - 1];
    last.end = true;
    last.wait = holdFor(step.say);
  });
  return frames;
}

/** Cómo se dibuja una tecla del motor en la tira de teclas. */
export function keyLabel(key: string): string {
  if (key === 'Esc') return 'Esc';
  if (key === 'CR') return 'Enter';
  if (key === 'BS') return '⌫';
  if (key === ' ') return 'Espacio';
  if (key.startsWith('C-')) return `Ctrl+${key.slice(2)}`;
  return key;
}

// ── Mecanografía ────────────────────────────────────────────────────────────

function typingFrames(demo: TypingDemo): Frame[] {
  const frames: Frame[] = [];
  demo.steps.forEach((step, i) => {
    const chars = [...step.text];
    frames.push({ step: i, wait: LEAD_MS + 250, end: false, scene: { kind: 'typing', text: step.text, typed: 0 } });
    chars.forEach((_, n) => {
      frames.push({ step: i, wait: n === chars.length - 1 ? holdFor(step.say) : 300, end: n === chars.length - 1, scene: { kind: 'typing', text: step.text, typed: n + 1 } });
    });
  });
  return frames;
}

// ── Código ──────────────────────────────────────────────────────────────────

function codeFrames(demo: CodeDemo): Frame[] {
  const frames: Frame[] = [];
  const vars = new Map<string, string>();
  let out: CodeScene['out'] = [];
  let line: number | undefined;
  let hi: string | undefined;
  demo.steps.forEach((step, i) => {
    const before: CodeScene = {
      kind: 'code',
      line,
      hi,
      vars: [...vars].map(([name, value]) => ({ name, value, changed: false })),
      out: out.map((o) => ({ ...o, fresh: false })),
    };
    frames.push({ step: i, wait: LEAD_MS, end: false, scene: before });
    line = step.line;
    hi = step.hi;
    const changed = new Set<string>();
    for (const [name, value] of Object.entries(step.vars ?? {})) {
      if (value === null) vars.delete(name);
      else {
        // Una variable que vuelve a aparecer después de quitarse va al final, como una nueva.
        vars.set(name, value);
        changed.add(name);
      }
    }
    out = out.map((o) => ({ ...o, fresh: false }));
    if (step.out !== undefined) out.push(...step.out.split('\n').map((text) => ({ text, err: false, fresh: true })));
    if (step.err !== undefined) out.push(...step.err.split('\n').map((text) => ({ text, err: true, fresh: true })));
    frames.push({
      step: i,
      wait: holdFor(step.say),
      end: true,
      scene: { kind: 'code', line, hi, vars: [...vars].map(([name, value]) => ({ name, value, changed: changed.has(name) })), out: [...out] },
    });
  });
  return frames;
}

// ── Terminal ────────────────────────────────────────────────────────────────

function terminalFrames(demo: TerminalDemo): Frame[] {
  const frames: Frame[] = [];
  let lines: TerminalScene['lines'] = [];
  const stale = () => lines.map((l) => ({ ...l, fresh: false }));
  demo.steps.forEach((step, i) => {
    lines = stale();
    frames.push({ step: i, wait: LEAD_MS, end: false, scene: { kind: 'terminal', lines } });
    if (step.cmd !== undefined) {
      const chars = [...step.cmd];
      // Se escribe a mano, una letra tras otra; un comando largo, un poco más rápido para no hacerse eterno.
      const per = chars.length > 30 ? 40 : 65;
      for (let n = 1; n <= chars.length; n++) {
        frames.push({ step: i, wait: per, end: false, scene: { kind: 'terminal', lines, typing: chars.slice(0, n).join('') } });
      }
      lines = [...lines, { text: step.cmd, cmd: true, fresh: false }];
      frames.push({ step: i, wait: 380, end: false, scene: { kind: 'terminal', lines } });
    }
    if (step.out !== undefined) lines = [...lines, ...step.out.split('\n').map((text) => ({ text, cmd: false, fresh: true }))];
    frames.push({ step: i, wait: holdFor(step.say), end: true, scene: { kind: 'terminal', lines } });
  });
  return frames;
}

// ── Tabla ───────────────────────────────────────────────────────────────────

function tableFrames(demo: TableDemo): Frame[] {
  const frames: Frame[] = [];
  let table = demo.table;
  let version = 0;
  let prev: TableScene = { kind: 'table', table, version };
  demo.steps.forEach((step, i) => {
    frames.push({ step: i, wait: LEAD_MS, end: false, scene: prev });
    if (step.table) {
      table = step.table;
      version++;
    }
    prev = { kind: 'table', line: step.line, table, version, rows: step.rows, cols: step.cols };
    frames.push({ step: i, wait: holdFor(step.say), end: true, scene: prev });
  });
  return frames;
}

// ── Tablero ─────────────────────────────────────────────────────────────────

function boardFrames(demo: BoardDemo): Frame[] {
  const frames: Frame[] = [];
  const labels: Record<string, string> = {};
  const pos: Record<string, [number, number]> = {};
  const visible: Record<string, boolean> = {};
  for (const n of demo.nodes) {
    labels[n.id] = n.label;
    pos[n.id] = [n.x, n.y];
    visible[n.id] = !n.hidden;
  }
  for (const e of demo.edges ?? []) if (e.id) visible[e.id] = !e.hidden;
  const scene = (patch: Partial<BoardScene> = {}): BoardScene => ({
    kind: 'board',
    labels: { ...labels },
    pos: { ...pos },
    visible: { ...visible },
    on: [],
    good: [],
    bad: [],
    dim: [],
    sends: [],
    ...patch,
  });
  demo.steps.forEach((step, i) => {
    frames.push({ step: i, wait: LEAD_MS, end: false, scene: scene() });
    Object.assign(labels, step.set ?? {});
    for (const [id, p] of Object.entries(step.move ?? {})) pos[id] = [p[0], p[1]];
    for (const id of step.show ?? []) visible[id] = true;
    for (const id of step.hide ?? []) visible[id] = false;
    // Un mensaje necesita su tiempo de viaje antes de leer el resultado.
    const travel = step.send?.length ? 900 : 0;
    frames.push({
      step: i,
      wait: holdFor(step.say) + travel,
      end: true,
      scene: scene({ on: step.on ?? [], good: step.good ?? [], bad: step.bad ?? [], dim: step.dim ?? [], sends: step.send ?? [] }),
    });
  });
  return frames;
}

/** El tamaño del tablero en casillas: lo que ocupan sus piezas en cualquier paso (también adonde se mueven). */
export function boardSpan(demo: BoardDemo): { cols: number; rows: number } {
  let cols = 1;
  let rows = 1;
  const widths = new Map(demo.nodes.map((n) => [n.id, n.w ?? 1]));
  const fit = (id: string, x: number, y: number) => {
    cols = Math.max(cols, x + (widths.get(id) ?? 1));
    rows = Math.max(rows, y + 1);
  };
  for (const n of demo.nodes) fit(n.id, n.x, n.y);
  for (const step of demo.steps) for (const [id, [x, y]] of Object.entries(step.move ?? {})) fit(id, x, y);
  return { cols, rows };
}
