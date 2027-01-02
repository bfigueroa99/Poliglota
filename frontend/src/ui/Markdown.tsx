// Un mini-markdown para las lecciones (ver docs/CONTENIDO.md). Arma elementos de React, nunca HTML crudo:
// el contenido no puede inyectar nada en la página.

import { Fragment, type ReactNode } from 'react';
import type { SyntaxId } from '../core/types';
import { CodeBlock } from './Code';
import { Keycap } from './common';

type Block =
  | { kind: 'p'; text: string }
  | { kind: 'h'; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'tip'; text: string }
  | { kind: 'code'; lang: string; code: string };

export function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const fence = /^```(\w*)\s*$/.exec(line.trim());
    if (fence) {
      const code: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== '```') code.push(lines[i++]);
      i++;
      blocks.push({ kind: 'code', lang: fence[1], code: code.join('\n') });
      continue;
    }
    if (line.trim() === '') {
      i++;
      continue;
    }
    if (/^#{1,6}\s/.test(line)) {
      blocks.push({ kind: 'h', text: line.replace(/^#+\s*/, '') });
      i++;
      continue;
    }
    if (/^\s*[-*]\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s/, ''));
      blocks.push({ kind: 'ul', items });
      continue;
    }
    if (/^>\s?/.test(line)) {
      const parts: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) parts.push(lines[i++].replace(/^>\s?/, ''));
      blocks.push({ kind: 'tip', text: parts.join(' ') });
      continue;
    }
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^```/.test(lines[i].trim()) &&
      !/^#{1,6}\s/.test(lines[i]) &&
      !/^\s*[-*]\s/.test(lines[i]) &&
      !/^>\s?/.test(lines[i])
    ) {
      para.push(lines[i++]);
    }
    blocks.push({ kind: 'p', text: para.join(' ') });
  }
  return blocks;
}

/** Lo de dentro de un párrafo: `código`, **negrita**, *cursiva* y [[teclas]]. */
export function Inline({ text }: { text: string }): ReactNode {
  const out: ReactNode[] = [];
  // Las piezas cortas que se pegan a la puntuación que las sigue (ver `glued`).
  const short = new Set<ReactNode>();
  const re = /`([^`]+)`|\*\*(.+?)\*\*|\*([^*\s][^*]*?)\*|\[\[(.+?)\]\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) {
      const code = <code key={k++} className="inline-code">{joinDashes(m[1])}</code>;
      if (m[1].length <= 16) short.add(code);
      out.push(code);
    } else if (m[2] !== undefined) out.push(<strong key={k++}><Inline text={m[2]} /></strong>);
    else if (m[3] !== undefined) out.push(<em key={k++}><Inline text={m[3]} /></em>);
    else if (m[4] !== undefined) {
      const key = <Keycap key={k++} k={m[4]} />;
      short.add(key);
      out.push(key);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{glued(out, short).map((n, i) => <Fragment key={i}>{n}</Fragment>)}</>;
}

/**
 * Issue #536: el navegador puede cortar el renglón justo después de un guion (la regla de Unicode para `-`), y en el
 * código eso se lee como otra cosa: `find ~/fotos -iname` quedaba con `find ~/fotos -` al final de un renglón. Cada
 * guion (o `--`) va con la palabra que lo sigue, hasta el espacio o el guion siguiente, en un tramo que no se corta
 * (`.code-join`): `-iname`, `--now`; `--force-with-lease` da `--force`, `-with` y `-lease`. Con la palabra entera, y no
 * con una letra, el lector de pantalla no lee «--n» y «ow» por separado. Una palabra de más de 10 letras (una ruta)
 * se queda con una sola, y así un tramo tiene 12 como mucho y no desborda un teléfono con la letra al 200 %. Solo se
 * agregan elementos: el texto, y lo que se copia, es el mismo (el guion que no corta, U+2011, ya no sería `-` en la
 * terminal).
 */
const MARKS = String.raw`[\p{M}\ufe0f\u{1F3FB}-\u{1F3FF}]*`;
const DASH_JOIN = new RegExp(
  // Uno o dos guiones (también U+2010 y U+2011), y una palabra de hasta 10 que termina ahí, o un solo grafema: una
  // letra con sus tildes combinantes, un emoji con su tono de piel o una secuencia con ZWJ.
  String.raw`[-\u2010\u2011]{1,2}(?:[^\s\-\u2010\u2011]{1,10}(?![^\s\-\u2010\u2011])|[^\s\-\u2010\u2011\p{M}]${MARKS}(?:\u200d[^\s\-\u2010\u2011\p{M}]${MARKS})*)`,
  'gu',
);

export function joinDashes(code: string): ReactNode {
  if (!/[-\u2010\u2011]/u.test(code)) return code;
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of code.matchAll(DASH_JOIN)) {
    if (m.index > last) out.push(code.slice(last, m.index));
    out.push(<span key={m.index} className="code-join">{m[0]}</span>);
    last = m.index + m[0].length;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}

/**
 * Una tecla o un código seguido de puntuación («con [[i]], escribe»): la tecla es un bloque en línea y el navegador
 * puede cortar justo antes de la coma, que queda sola al empezar el renglón. Se juntan en un tramo que no se corta.
 */
function glued(nodes: ReactNode[], short: Set<ReactNode>): ReactNode[] {
  const out: ReactNode[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const next = nodes[i + 1];
    // Solo las teclas y los códigos cortos: un código largo sin cortes desbordaría un renglón del celular.
    const punct = short.has(node) && typeof next === 'string' ? /^[,.;:!?)»…]+/.exec(next) : null;
    if (punct && typeof next === 'string') {
      out.push(
        <span className="nowrap">
          {node}
          {punct[0]}
        </span>,
      );
      nodes[i + 1] = next.slice(punct[0].length);
    } else {
      out.push(node);
    }
  }
  return out.filter((n) => n !== '');
}

export function Markdown({ source, syntax }: { source: string; syntax: SyntaxId }) {
  return (
    <div className="md">
      {parseBlocks(source).map((b, i) => {
        switch (b.kind) {
          case 'h':
            return <h2 key={i} className="md-h"><Inline text={b.text} /></h2>;
          case 'ul':
            return (
              <ul key={i}>
                {b.items.map((it, j) => <li key={j}><Inline text={it} /></li>)}
              </ul>
            );
          case 'tip':
            return (
              <aside key={i} className="tip">
                <span className="tip-label">Consejo</span>
                <p><Inline text={b.text} /></p>
              </aside>
            );
          case 'code':
            return <CodeBlock key={i} code={b.code} syntax={(b.lang || syntax) as SyntaxId} />;
          default:
            return <p key={i}><Inline text={b.text} /></p>;
        }
      })}
    </div>
  );
}
