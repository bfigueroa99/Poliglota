// Dónde va cada cosa del diagrama: los estados repartidos en un círculo (q0 a la izquierda, donde entra la flecha del
// inicial) y una curva por cada par de estados conectados, con todos sus símbolos en una etiqueta. Si hay flechas en los
// dos sentidos, cada una se curva hacia su lado para no taparse; un bucle sale hacia afuera del círculo.

import type { Dfa } from './dfa';

export interface Point {
  x: number;
  y: number;
}

export interface Edge {
  from: number;
  to: number;
  symbols: string[];
  /** El trazo SVG, de borde a borde de los círculos. */
  path: string;
  label: Point;
}

const round = (n: number) => Math.round(n * 10) / 10;
const roundPoint = (p: Point): Point => ({ x: round(p.x), y: round(p.y) });
const add = (p: Point, q: Point, k = 1): Point => ({ x: p.x + q.x * k, y: p.y + q.y * k });
const unit = (p: Point, q: Point): Point => {
  const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
  return { x: (q.x - p.x) / len, y: (q.y - p.y) / len };
};

export interface Layout {
  width: number;
  height: number;
  nodes: Point[];
  edges: Edge[];
  /** La flecha que entra al inicial, desde afuera del círculo. */
  start: { from: Point; to: Point } | null;
}

export function layout(dfa: Dfa, r: number): Layout {
  const n = dfa.accepting.length;
  // El radio del círculo crece con los estados, para que no se toquen; con uno solo, va al centro.
  const ring = n === 1 ? 0 : Math.max(75, (n * (2 * r + 34)) / (2 * Math.PI));
  const margin = r + 46;
  const width = 2 * (ring + margin);
  const height = 2 * (ring + margin);
  const center = { x: width / 2, y: height / 2 };
  const nodes = Array.from({ length: n }, (_, s) => {
    const angle = Math.PI + (2 * Math.PI * s) / n;
    return { x: round(center.x + ring * Math.cos(angle)), y: round(center.y + ring * Math.sin(angle)) };
  });

  const groups = new Map<string, Edge>();
  dfa.delta.forEach((row, from) =>
    row.forEach((to, i) => {
      if (to === null || to >= n) return;
      const key = `${from}-${to}`;
      const edge = groups.get(key) ?? { from, to, symbols: [], path: '', label: { x: 0, y: 0 } };
      edge.symbols.push(dfa.alphabet[i]);
      groups.set(key, edge);
    }),
  );

  for (const e of groups.values()) {
    const p = nodes[e.from];
    if (e.from === e.to) {
      // El bucle: sale y vuelve al mismo círculo, hacia afuera del centro (con un solo estado, hacia arriba).
      const out = n === 1 ? { x: 0, y: -1 } : unit(center, p);
      const side = { x: -out.y, y: out.x };
      const a = add(add(p, out, r * 0.8), side, r * 0.6);
      const b = add(add(p, out, r * 0.8), side, -r * 0.6);
      const c1 = add(add(p, out, r + 34), side, 22);
      const c2 = add(add(p, out, r + 34), side, -22);
      e.path = `M${round(a.x)} ${round(a.y)}C${round(c1.x)} ${round(c1.y)} ${round(c2.x)} ${round(c2.y)} ${round(b.x)} ${round(b.y)}`;
      const l = add(p, out, r + 38);
      e.label = { x: round(l.x), y: round(l.y) };
      continue;
    }
    const q = nodes[e.to];
    const dir = unit(p, q);
    const normal = { x: dir.y, y: -dir.x };
    const both = groups.has(`${e.to}-${e.from}`);
    const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const control = add(mid, normal, both ? 26 : 0);
    const a = add(p, unit(p, control), r);
    const b = add(q, unit(q, control), r + 1);
    e.path = `M${round(a.x)} ${round(a.y)}Q${round(control.x)} ${round(control.y)} ${round(b.x)} ${round(b.y)}`;
    // La etiqueta, junto al punto medio de la curva y hacia su lado de afuera.
    const top = { x: 0.25 * p.x + 0.5 * control.x + 0.25 * q.x, y: 0.25 * p.y + 0.5 * control.y + 0.25 * q.y };
    const l = add(top, normal, 11);
    e.label = { x: round(l.x), y: round(l.y) };
  }

  const s0 = nodes[dfa.start];
  // Entra desde afuera del círculo (con un solo estado, desde la izquierda: su bucle va arriba). Si el inicial tiene un
  // bucle, afuera es del bucle y la flecha entra de costado.
  let out = n === 1 ? { x: -1, y: 0 } : unit(center, s0 ?? center);
  if (n > 1 && groups.has(`${dfa.start}-${dfa.start}`)) out = { x: -out.y, y: out.x };
  const start = s0 ? { from: roundPoint(add(s0, out, r + 24)), to: roundPoint(add(s0, out, r + 1)) } : null;
  return { width: round(width), height: round(height), nodes, edges: [...groups.values()], start };
}
