// El diagrama del autómata, como ayuda visual: los estados en círculo (doble los que aceptan), una flecha que entra al
// inicial y una flecha por cada par de estados conectados, con sus símbolos. Repite lo que dice la tabla, que es la que
// se lee y se usa con el teclado; por eso queda fuera del lector de pantalla.

import type { Dfa } from './dfa';
import { stateName } from './dfa';
import { layout } from './layout';

const R = 17;

export function Diagram({ dfa }: { dfa: Dfa }) {
  const { width, height, nodes, edges, start } = layout(dfa, R);
  return (
    <svg className="afd-diagram" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
      <defs>
        <marker id="afd-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" className="afd-arrowhead" />
        </marker>
      </defs>
      {start && <line className="afd-edge" x1={start.from.x} y1={start.from.y} x2={start.to.x} y2={start.to.y} markerEnd="url(#afd-arrow)" />}
      {edges.map((e) => (
        <g key={`${e.from}-${e.to}`}>
          <path className="afd-edge" d={e.path} markerEnd="url(#afd-arrow)" />
          <text className="afd-label" x={e.label.x} y={e.label.y} textAnchor="middle" dominantBaseline="middle">
            {e.symbols.join(',')}
          </text>
        </g>
      ))}
      {nodes.map((p, s) => (
        <g key={s} className={dfa.accepting[s] ? 'afd-node afd-node-accept' : 'afd-node'}>
          <circle cx={p.x} cy={p.y} r={R} />
          {dfa.accepting[s] && <circle cx={p.x} cy={p.y} r={R - 4} />}
          <text x={p.x} y={p.y} textAnchor="middle" dominantBaseline="central">
            {stateName(s)}
          </text>
        </g>
      ))}
    </svg>
  );
}
