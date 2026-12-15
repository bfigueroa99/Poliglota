// Cómo se dibuja cada cuadro de una animación (timeline.ts). Son dibujos: el reproductor los marca aria-hidden y da su
// texto aparte (la lista de pasos). Lo que se mueve lo hace con transiciones de CSS entre un cuadro y el siguiente; con
// «reducir movimiento», styles.css las apaga y cada cuadro aparece directo como termina.

import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { BoardDemo, BoardEdge, BoardNode, BoardShape, CodeDemo, Demo, SyntaxId, TableDemo } from '../../core/types';
import { MODE_LABEL, VimLine } from '../../vim/VimEditor';
import { Highlighted } from '../Code';
import { Keyboard } from '../Keyboard';
import { boardSpan, type BoardScene, type CodeScene, type Scene, type TableScene, type TerminalScene, type TypingScene, type VimScene } from './timeline';

export function SceneView({ demo, scene, syntax }: { demo: Demo; scene: Scene; syntax: SyntaxId }) {
  switch (scene.kind) {
    case 'vim':
      return <VimView scene={scene} />;
    case 'typing':
      return <TypingView scene={scene} />;
    case 'code':
      return <CodeView demo={demo as CodeDemo} scene={scene} syntax={(demo as CodeDemo).syntax ?? syntax} />;
    case 'terminal':
      return <TerminalView scene={scene} prompt={demo.kind === 'terminal' ? (demo.prompt ?? '$') : '$'} />;
    case 'table':
      return <TableView demo={demo as TableDemo} scene={scene} syntax={(demo as TableDemo).syntax ?? syntax} />;
    case 'board':
      return <BoardView demo={demo as BoardDemo} scene={scene} />;
  }
}

// ── Vim ─────────────────────────────────────────────────────────────────────

function VimView({ scene }: { scene: VimScene }) {
  const [cr, cc] = scene.cursor;
  const sel = scene.selection;
  const insert = scene.mode === 'insert';
  return (
    <div className="demo-vim">
      <div className={`vim mode-${scene.mode}`}>
        <div className="vim-buffer">
          {scene.lines.map((line, r) => {
            let selFrom = -1;
            let selTo = -1;
            if (sel && r >= sel.start[0] && r <= sel.end[0]) {
              selFrom = sel.linewise || r > sel.start[0] ? 0 : sel.start[1];
              // Como en el editor: por caracteres, el salto de línea seleccionado es una celda más.
              selTo = sel.linewise ? Math.max(line.length, 1) - 1 : r < sel.end[0] ? line.length : sel.end[1];
            }
            const current = r === cr;
            return (
              <VimLine
                key={r}
                line={line}
                num={current ? r + 1 : Math.abs(r - cr)}
                current={current}
                cursorCol={current && scene.mode !== 'cmdline' ? cc : -1}
                insert={insert}
                selFrom={selFrom}
                selTo={selTo}
                goalCol={-1}
              />
            );
          })}
        </div>
        {scene.mode === 'cmdline' && (
          <div className="vim-cmdline">
            {scene.cmdline}
            <span className="cmd-cursor" />
          </div>
        )}
        <div className="vim-status">
          <span className={`vim-mode m-${scene.mode}`}>{MODE_LABEL[scene.mode]}</span>
          {scene.recording && <span className="vim-rec">● grabando @{scene.recording}</span>}
          <span className="vim-msg">{scene.message}</span>
          <span className="vim-showcmd">{scene.pending}</span>
        </div>
      </div>
      <div className="demo-keys">
        {scene.strip.map((k, i) => (
          <span key={i} className={`${k.text ? 'demo-typed' : 'keycap'}${i === scene.strip.length - 1 ? ' is-last' : ''}`}>
            {k.label === ' ' ? '␣' : k.label.replace(/ /g, '␣')}
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Mecanografía ────────────────────────────────────────────────────────────

function TypingView({ scene }: { scene: TypingScene }) {
  const chars = [...scene.text];
  return (
    <div className="demo-typing">
      <p className="demo-typing-text">
        {chars.map((ch, i) => (
          <span key={i} className={i < scene.typed ? 'is-done' : i === scene.typed ? 'is-next' : ''}>
            {ch === ' ' ? ' ' : ch === '\n' ? '↵' : ch}
          </span>
        ))}
      </p>
      <Keyboard next={chars[scene.typed]} />
    </div>
  );
}

// ── Código ──────────────────────────────────────────────────────────────────

function CodeLines({ code, syntax, line, hi }: { code: string; syntax: SyntaxId; line?: number; hi?: string }) {
  return (
    <pre className="code-block demo-src">
      <code>
        {code.split('\n').map((text, i) => {
          const on = line === i + 1;
          const at = on && hi ? text.indexOf(hi) : -1;
          return (
            <span key={i} className={`demo-line${on ? ' is-on' : ''}`}>
              <span className="demo-ln">{on ? '▶' : i + 1}</span>
              <span className="demo-lt">
                {at >= 0 && hi ? (
                  <>
                    <Highlighted code={text.slice(0, at)} syntax={syntax} />
                    <mark className="demo-hi">
                      <Highlighted code={hi} syntax={syntax} />
                    </mark>
                    <Highlighted code={text.slice(at + hi.length)} syntax={syntax} />
                  </>
                ) : (
                  <Highlighted code={text || ' '} syntax={syntax} />
                )}
              </span>
            </span>
          );
        })}
      </code>
    </pre>
  );
}

function CodeView({ demo, scene, syntax }: { demo: CodeDemo; scene: CodeScene; syntax: SyntaxId }) {
  // Los paneles se ven desde el principio si algún paso los usa: así la escena no salta cuando aparecen.
  const hasVars = demo.steps.some((s) => s.vars);
  const hasOut = demo.steps.some((s) => s.out !== undefined || s.err !== undefined);
  return (
    <div className={`demo-code${hasVars || hasOut ? ' has-side' : ''}`}>
      <CodeLines code={demo.code} syntax={syntax} line={scene.line} hi={scene.hi} />
      {(hasVars || hasOut) && (
        <div className="demo-side">
          {hasVars && (
            <div className="demo-panel">
              <span className="demo-panel-title">Variables</span>
              <dl className="demo-vars">
                {scene.vars.map((v) => (
                  <div key={v.name} className={v.changed ? 'is-changed' : ''}>
                    <dt>{v.name}</dt>
                    <dd key={v.value}>{v.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {hasOut && (
            <div className="demo-panel demo-console">
              <span className="demo-panel-title">Salida</span>
              <div className="demo-out">
                {scene.out.map((o, i) => (
                  <div key={i} className={`${o.err ? 'is-err' : ''}${o.fresh ? ' is-fresh' : ''}`}>
                    {o.text || ' '}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Terminal ────────────────────────────────────────────────────────────────

/** Las líneas que caben en la terminal: si hay más, se ven las últimas, como en una de verdad. */
const TERMINAL_ROWS = 12;

function TerminalView({ scene, prompt }: { scene: TerminalScene; prompt: string }) {
  const rows = [...scene.lines.map((l) => ({ ...l, typing: false })), ...(scene.typing !== undefined ? [{ text: scene.typing, cmd: true, fresh: false, typing: true }] : [])];
  const shown = rows.slice(-TERMINAL_ROWS);
  const idle = scene.typing === undefined;
  return (
    <div className="demo-term">
      {shown.map((l, i) => (
        <div key={rows.length - shown.length + i} className={`${l.cmd ? 'is-cmd' : 'is-out'}${l.fresh ? ' is-fresh' : ''}`}>
          {l.cmd && <span className="demo-prompt">{prompt} </span>}
          {l.text || ' '}
          {l.typing && <span className="demo-caret" />}
        </div>
      ))}
      {idle && (
        <div className="is-cmd">
          <span className="demo-prompt">{prompt} </span>
          <span className="demo-caret" />
        </div>
      )}
    </div>
  );
}

// ── Tabla ───────────────────────────────────────────────────────────────────

function TableView({ demo, scene, syntax }: { demo: TableDemo; scene: TableScene; syntax: SyntaxId }) {
  const rows = scene.rows ? new Set(scene.rows) : null;
  const cols = new Set(scene.cols ?? []);
  const t = scene.table;
  return (
    <div className="demo-tablescene">
      {demo.code !== undefined && <CodeLines code={demo.code} syntax={syntax} line={scene.line} />}
      <div className="demo-tablewrap" key={scene.version}>
        {t.name && <span className="demo-panel-title">{t.name}</span>}
        <table className="demo-table">
          <thead>
            <tr>
              {t.columns.map((c, j) => (
                <th key={j} className={cols.has(j) ? 'is-col' : ''}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.rows.map((row, r) => (
              <tr key={r} className={rows ? (rows.has(r) ? 'is-on' : 'is-dim') : ''}>
                {row.map((cell, j) => (
                  <td key={j} className={cols.has(j) ? 'is-col' : ''}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {t.rows.length === 0 && <p className="demo-empty">(sin filas)</p>}
      </div>
    </div>
  );
}

// ── Tablero ─────────────────────────────────────────────────────────────────

/** Una casilla del tablero mide CW × RH unidades: el dibujo se escala entero, así que la proporción no cambia. */
const CW = 100;
const RH = 80;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  round: boolean;
}

/** El rectángulo de una pieza, en unidades del tablero. */
function boxOf(node: BoardNode, [x, y]: [number, number]): Box {
  const w = node.w ?? 1;
  const shape: BoardShape = node.shape ?? 'box';
  const cx = (x + w / 2) * CW;
  const cy = (y + 0.5) * RH;
  const size: Record<BoardShape, [number, number]> = {
    box: [w * CW - 16, 54],
    note: [w * CW - 12, 68],
    cell: [w * CW - 2, 56],
    // Una etiqueta es chica (un índice, un puntero); con más de una columna de ancho, crece con su ancho.
    tag: [w > 1 ? w * CW - 24 : Math.min(w * CW - 24, 60), 28],
    round: [64, 64],
  };
  const [bw, bh] = size[shape];
  return { x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh, round: shape === 'round' };
}

/** Dónde corta el borde de una caja la recta que va de su centro hacia (dx, dy), con un margen. */
function edgePoint(b: Box, dx: number, dy: number, gap = 5): [number, number] {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  if (b.round) return [cx + ux * (b.w / 2 + gap), cy + uy * (b.h / 2 + gap)];
  const t = Math.min(ux ? b.w / 2 / Math.abs(ux) : Infinity, uy ? b.h / 2 / Math.abs(uy) : Infinity);
  return [cx + ux * (t + gap), cy + uy * (t + gap)];
}

const pct = (v: number, total: number) => `${(v / total) * 100}%`;

/** La letra de cada forma: cuánto mide en unidades del tablero y entre qué tamaños se mueve, en píxeles. */
const FONT: Record<BoardShape, { units: number; min: number; max: number }> = {
  box: { units: 14, min: 10, max: 15 },
  round: { units: 14, min: 10, max: 15 },
  cell: { units: 14, min: 10, max: 15 },
  note: { units: 14, min: 10, max: 15 },
  tag: { units: 12, min: 9, max: 13 },
};

/** La letra más chica que se usa para que un texto quepa, en píxeles. */
const MIN_FIT_PX = 8;

/**
 * El tamaño de letra de una pieza, en píxeles, con el tablero dibujado a `scale` píxeles por unidad: el de su forma,
 * achicado si hace falta para que la palabra más larga entre en una línea (sin partirla a la mitad) y para que todas las
 * líneas entren en el alto. Es una cuenta aproximada, con el ancho medio de una letra; lo que igual no quepa lo corta la
 * pieza.
 */
export function labelFontPx(label: string, shape: BoardShape, b: Box, scale: number): number {
  const { units, min, max } = FONT[shape];
  const base = Math.min(max, Math.max(min, units * scale));
  if (!label) return base;
  // El ancho medio de una letra (la de la interfaz en negrita, o la de código en las casillas) y lo que queda para el
  // texto: el relleno y el borde (styles.css, «.demo-node») van en píxeles; en un círculo, el ancho útil es menor.
  const em = shape === 'cell' ? 0.62 : 0.6;
  const pad = shape === 'note' ? 18 : 12;
  const availW = Math.max(b.w * scale * (shape === 'round' ? 0.82 : 1) - pad, 8);
  const availH = Math.max(b.h * scale - 6, 8);
  const longest = Math.max(...label.split(/\s+/).map((word) => [...word].length));
  const byWord = availW / (longest * em * base);
  const lines = label.split('\n').reduce((n, part) => n + Math.max(1, Math.ceil(([...part].length * em * base) / availW)), 0);
  const byHeight = availH / (lines * base * 1.2);
  // Con menos alto que líneas, achicar la letra también acorta las líneas: la raíz reparte el ajuste entre las dos.
  const fit = Math.min(1, byWord, byHeight < 1 ? Math.sqrt(byHeight) : 1);
  return Math.max(MIN_FIT_PX, base * fit);
}

/** Cómo se destaca una pieza o una flecha en este paso; si se nombra en dos listas, gana mal, después bien y después activa. */
function stateName(scene: BoardScene, id: string): 'bad' | 'good' | 'on' | 'dim' | '' {
  if (scene.bad.includes(id)) return 'bad';
  if (scene.good.includes(id)) return 'good';
  if (scene.on.includes(id)) return 'on';
  if (scene.dim.includes(id)) return 'dim';
  return '';
}

function stateOf(scene: BoardScene, id: string): string {
  const st = stateName(scene, id);
  return st ? ` is-${st}` : '';
}

/**
 * Por dónde va una flecha. De una pieza a sí misma (un estado que se queda en el mismo estado) es un lazo por arriba.
 * Si también hay una flecha en sentido contrario entre las mismas piezas, las dos se corren a un lado para no taparse.
 */
function edgeGeometry(e: BoardEdge, all: BoardEdge[], box: (id: string) => Box): { x1: number; y1: number; x2: number; y2: number; loop?: string; label: [number, number] } {
  const a = box(e.from);
  if (e.from === e.to) {
    const cx = a.x + a.w / 2;
    const top = a.y - 2;
    const r = Math.min(a.w, 40) / 2.6;
    const loop = `M ${cx - r} ${top} C ${cx - r * 1.6} ${top - r * 2.6}, ${cx + r * 1.6} ${top - r * 2.6}, ${cx + r} ${top}`;
    return { x1: 0, y1: 0, x2: 0, y2: 0, loop, label: [cx, top - r * 2.3] };
  }
  const b = box(e.to);
  const [ax, ay] = [a.x + a.w / 2, a.y + a.h / 2];
  const [bx, by] = [b.x + b.w / 2, b.y + b.h / 2];
  const len = Math.hypot(bx - ax, by - ay) || 1;
  const twin = all.some((o) => o !== e && o.from === e.to && o.to === e.from);
  // Corrido a la derecha de su sentido: la de ida y la de vuelta quedan una a cada lado.
  const off = twin ? 7 : 0;
  const nx = (-(by - ay) / len) * off;
  const ny = ((bx - ax) / len) * off;
  // Las cajas corridas lo mismo que la flecha: así cada punta corta el borde donde la flecha llega de verdad.
  const shift = (k: Box): Box => ({ ...k, x: k.x + nx, y: k.y + ny });
  const [x1, y1] = edgePoint(shift(a), bx - ax, by - ay);
  const [x2, y2] = edgePoint(shift(b), ax - bx, ay - by);
  const lift = twin ? 2.2 : 0;
  return { x1, y1, x2, y2, label: [(x1 + x2) / 2 + nx * lift, (y1 + y2) / 2 + ny * lift] };
}

function BoardView({ demo, scene }: { demo: BoardDemo; scene: BoardScene }) {
  // Las puntas de flecha se nombran por tablero: la guía de un mundo muestra varios en la misma página.
  const arrowId = `demo-arrow-${useId().replace(/[^\w-]/g, '')}`;
  const { cols, rows } = boardSpan(demo);
  const W = cols * CW;
  const H = rows * RH;
  const nodes = new Map(demo.nodes.map((n) => [n.id, n]));
  const box = (id: string) => boxOf(nodes.get(id)!, scene.pos[id]);
  const center = (id: string): [number, number] => {
    const b = box(id);
    return [b.x + b.w / 2, b.y + b.h / 2];
  };
  const maxWidth = Math.max(W * 1.3, 220);
  // El ancho de verdad, para medir las letras en píxeles (sin ResizeObserver, como en las pruebas, el máximo).
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(maxWidth);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => el.clientWidth > 0 && setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const scale = width / W;
  const style = { '--board-w': W, aspectRatio: `${W} / ${H}`, maxWidth: `${maxWidth}px` } as CSSProperties;
  return (
    <div className="demo-board" style={style} ref={ref}>
      <svg className="demo-edges" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <defs>
          {['', 'on', 'good', 'bad'].map((s) => (
            <marker key={s} id={`${arrowId}${s ? `-${s}` : ''}`} className={`demo-arrowhead${s ? ` is-${s}` : ''}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" />
            </marker>
          ))}
        </defs>
        {(demo.edges ?? []).map((e, i) => {
          if (!scene.visible[e.from] || !scene.visible[e.to]) return null;
          const shown = e.id ? scene.visible[e.id] : true;
          const st = e.id ? stateName(scene, e.id) : '';
          const marker = `url(#${arrowId}${st && st !== 'dim' ? `-${st}` : ''})`;
          const dir = e.dir ?? 'to';
          const props = {
            className: `demo-edge${e.id ? stateOf(scene, e.id) : ''}${e.dashed ? ' is-dashed' : ''}${shown ? '' : ' is-hidden'}`,
            markerEnd: dir === 'none' ? undefined : marker,
            markerStart: dir === 'both' ? marker : undefined,
          };
          const g = edgeGeometry(e, demo.edges ?? [], box);
          return g.loop ? <path key={i} d={g.loop} fill="none" {...props} /> : <line key={i} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} {...props} />;
        })}
      </svg>
      {(demo.edges ?? []).map((e, i) => {
        if (!e.label || !scene.visible[e.from] || !scene.visible[e.to]) return null;
        const shown = e.id ? scene.visible[e.id] : true;
        const [lx, ly] = edgeGeometry(e, demo.edges ?? [], box).label;
        return (
          <span key={i} className={`demo-edge-label${e.id ? stateOf(scene, e.id) : ''}${shown ? '' : ' is-hidden'}`} style={{ left: pct(lx, W), top: pct(ly, H) }}>
            {e.label}
          </span>
        );
      })}
      {demo.nodes.map((n) => {
        const b = box(n.id);
        const fontSize = labelFontPx(scene.labels[n.id], n.shape ?? 'box', b, scale);
        return (
          <div
            key={n.id}
            className={`demo-node shape-${n.shape ?? 'box'}${stateOf(scene, n.id)}${scene.visible[n.id] ? '' : ' is-hidden'}`}
            style={{ left: pct(b.x, W), top: pct(b.y, H), width: pct(b.w, W), height: pct(b.h, H), fontSize: `${fontSize.toFixed(1)}px` }}
          >
            <span key={scene.labels[n.id]} className="demo-node-label">{scene.labels[n.id]}</span>
          </div>
        );
      })}
      {scene.sends.map((s, i) => {
        // Sale del centro de una pieza y se queda justo afuera de la otra, del lado por donde llegó: no le tapa el texto.
        const [ax, ay] = center(s.from);
        const [cx, cy] = center(s.to);
        const [bx, by] = s.from === s.to ? [cx, box(s.to).y - 16] : edgePoint(box(s.to), ax - cx, ay - cy, 16);
        const vars = { '--x0': pct(ax, W), '--y0': pct(ay, H), '--x1': pct(bx, W), '--y1': pct(by, H) } as CSSProperties;
        return (
          <span key={`${i}-${s.from}-${s.to}`} className="demo-send" style={vars}>
            {s.label ?? '●'}
          </span>
        );
      })}
    </div>
  );
}
