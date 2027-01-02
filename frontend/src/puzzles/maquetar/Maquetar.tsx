// Un puzzle de Maquetar en pantalla: qué hacer, la bodega con sus cajas y sus marcas, una tabla que dice lo mismo con
// palabras (dónde queda cada caja y dónde está su marca), el CSS que ya pone el tablero y las cajas de texto donde el
// jugador escribe el suyo, y «Probar». La bodega y la tabla siguen lo escrito mientras se escribe, con las declaraciones
// que se entienden; «Probar» dice el primer problema o da el puzzle por resuelto. El dibujo es una ayuda: la tabla
// trae todo lo que muestra, también en el diseño Terminal.

import { useEffect, useId, useRef, useState } from 'react';
import { Markdown } from '../../ui/Markdown';
import { plural } from '../../ui/plural';
import type { PuzzleProps } from '../types';
import { ACCEPTS, WHERE } from './css';
import { CELL, type Box } from './layout';
import { boxesOf, boxName, evaluate, maquetarResult, type MaquetarDef } from './puzzles';
import './maquetar.css';

export function Maquetar(props: PuzzleProps<MaquetarDef>) {
  // Otro puzzle empieza de cero: lo escrito y la prueba.
  return <Board key={props.puzzle.id} {...props} />;
}

const num = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');

/** Una caja en palabras, para la tabla: dónde está su esquina y, en grid, cuánto mide (cada parte sin partirse). */
function BoxText({ b, grid }: { b: Box; grid: boolean }) {
  return (
    <>
      <span>x {num(b.x)},</span> <span>y {num(b.y)}</span>
      {grid && (
        <>
          {' · '}
          <span>
            {num(b.w)} × {num(b.h)}
          </span>
        </>
      )}
    </>
  );
}

/** Lo que falta para llegar a la marca, en palabras: «40 px más a la derecha y 80 px más abajo». */
function gapText(b: Box, t: Box): string {
  const parts: string[] = [];
  const dx = t.x - b.x;
  const dy = t.y - b.y;
  if (Math.abs(dx) >= 0.01) parts.push(`${num(Math.abs(dx))} px más a la ${dx > 0 ? 'derecha' : 'izquierda'}`);
  if (Math.abs(dy) >= 0.01) parts.push(`${num(Math.abs(dy))} px más ${dy > 0 ? 'abajo' : 'arriba'}`);
  if (Math.abs(t.w - b.w) >= 0.01) parts.push(`${num(t.w)} px de ancho y no ${num(b.w)}`);
  if (Math.abs(t.h - b.h) >= 0.01) parts.push(`${num(t.h)} px de alto y no ${num(b.h)}`);
  return parts.join(', ');
}

/** El CSS que ya pone el tablero, como se muestra sobre las cajas de texto. */
function fixedCss(p: MaquetarDef): string {
  const preset = p.preset
    .split(';')
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => `  ${d};`);
  const bodega = ['.bodega {', `  display: ${p.mode};`, `  width: ${p.width}px;`, `  height: ${p.height}px;`, ...preset, '}'];
  const caja = p.mode === 'flex' ? ['.caja {', `  width: ${CELL}px;`, `  height: ${CELL}px;`, '  flex-shrink: 0;', '}'] : [];
  return [...bodega, ...caja].join('\n');
}

const pct = (n: number, of: number) => `${(n / of) * 100}%`;

function Board({ puzzle, onSolved }: PuzzleProps<MaquetarDef>) {
  const ids = useId();
  const n = boxesOf(puzzle);
  const grid = puzzle.mode === 'grid';
  const itemProps = puzzle.props.filter((p) => WHERE[p] === 'caja');
  const [bodega, setBodega] = useState('');
  const [cajas, setCajas] = useState<string[]>(() => Array.from({ length: n }, () => ''));
  const [problem, setProblem] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [solved, setSolved] = useState<number | null>(null);
  const [announce, setAnnounce] = useState('');
  // «Probar» desaparece al resolverlo: el foco pasa al título de lo resuelto, en vez de quedar perdido en el <body>.
  const doneTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (solved !== null) doneTitle.current?.focus();
  }, [solved]);

  const now = evaluate(puzzle, bodega, cajas);
  const placed = now.inPlace.filter(Boolean).length;

  const edit = () => setProblem(null);

  const test = () => {
    if (solved !== null) return;
    setTries((t) => t + 1);
    if (now.error) {
      setProblem(now.error);
      return;
    }
    const bad = now.inPlace.findIndex((ok) => !ok);
    if (bad >= 0) {
      const lead = placed === 0 ? 'Ninguna caja está en su marca.' : `${placed} de ${plural(n, 'caja')} en su marca.`;
      setProblem(`${lead} A la caja ${boxName(bad)} le falta: ${gapText(now.boxes[bad], puzzle.targets[bad])}.`);
      return;
    }
    setProblem(null);
    setSolved(now.used);
    const result = maquetarResult(now.used, puzzle.par);
    setAnnounce(`¡Resuelto! ${result.detail}.`);
    onSolved(result);
  };

  return (
    <div className="mq">
      <section className="mq-statement" aria-labelledby={`${ids}-goal`}>
        <h3 id={`${ids}-goal`}>Qué hacer</h3>
        <Markdown source={puzzle.statement} syntax="plain" />
        <p className="muted small">El par es de {plural(puzzle.par, 'declaración', 'declaraciones')}. Este puzzle entiende:</p>
        <ul className="mq-props small">
          {puzzle.props.map((p) => (
            <li key={p}>
              <code className="inline-code">{p}</code>
              {WHERE[p] === 'caja' ? ' (en una caja)' : ''}: {ACCEPTS[p]}.
            </li>
          ))}
        </ul>
      </section>

      <section className="mq-yard" aria-labelledby={`${ids}-yard`}>
        <h3 id={`${ids}-yard`}>La bodega</h3>
        <div
          className="mq-board"
          role="img"
          aria-label="La bodega con las cajas y sus marcas: lo mismo que dice la tabla de abajo"
          style={{ aspectRatio: `${puzzle.width} / ${puzzle.height}` }}
        >
          {puzzle.targets.map((t, k) => (
            <span key={`m${k}`} className="mq-mark" style={{ left: pct(t.x, puzzle.width), top: pct(t.y, puzzle.height), width: pct(t.w, puzzle.width), height: pct(t.h, puzzle.height) }}>
              {boxName(k).toLowerCase()}
            </span>
          ))}
          {now.boxes.map((b, k) => (
            <span
              key={`c${k}`}
              className={now.inPlace[k] ? 'mq-box mq-in' : 'mq-box'}
              style={{ left: pct(b.x, puzzle.width), top: pct(b.y, puzzle.height), width: pct(b.w, puzzle.width), height: pct(b.h, puzzle.height) }}
            >
              {boxName(k)}
            </span>
          ))}
        </div>
        <div className="mq-scroll">
          <table className="mq-table">
            <caption className="sr-only">Dónde queda cada caja y dónde está su marca, en px desde la esquina de arriba a la izquierda</caption>
            <thead>
              <tr>
                <th scope="col">Caja</th>
                <th scope="col">Queda en</th>
                <th scope="col">Su marca</th>
                <th scope="col">¿Está?</th>
              </tr>
            </thead>
            <tbody>
              {now.boxes.map((b, k) => (
                <tr key={k} className={now.inPlace[k] ? 'mq-ok' : undefined}>
                  <th scope="row">{boxName(k)}</th>
                  <td>
                    <BoxText b={b} grid={grid} />
                  </td>
                  <td>
                    <BoxText b={puzzle.targets[k]} grid={grid} />
                  </td>
                  <td>{now.inPlace[k] ? '✓ sí' : '✗ no'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">
          La bodega mide {puzzle.width} × {puzzle.height} px{grid ? '' : `, y cada caja ${CELL} × ${CELL}`}. {placed} de {plural(n, 'caja')} en su marca.
        </p>
      </section>

      <section className="mq-css" aria-labelledby={`${ids}-css`}>
        <h3 id={`${ids}-css`}>Tu CSS</h3>
        <p className="muted small">Esto ya lo pone el tablero. Cada caja tiene la clase caja y la de su letra: .a, .b…</p>
        <pre className="mq-fixed">
          <code>{fixedCss(puzzle)}</code>
        </pre>
        <label className="mq-field">
          <span>
            Declaraciones de <code className="inline-code">.bodega</code>
          </span>
          <textarea
            value={bodega}
            rows={4}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            placeholder="propiedad: valor;"
            disabled={solved !== null}
            onChange={(e) => (setBodega(e.target.value), edit())}
          />
        </label>
        {itemProps.length > 0 &&
          cajas.map((text, k) => (
            <label className="mq-field" key={k}>
              <span>
                Declaraciones de <code className="inline-code">.{boxName(k).toLowerCase()}</code>, la caja {boxName(k)}
              </span>
              <textarea
                value={text}
                rows={2}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                disabled={solved !== null}
                onChange={(e) => (setCajas(cajas.map((c, j) => (j === k ? e.target.value : c))), edit())}
              />
            </label>
          ))}
        <p className="muted small">Llevas {plural(now.used, 'declaración', 'declaraciones')}.</p>
      </section>

      {solved !== null ? (
        <section className="card mq-done" aria-labelledby={`${ids}-done`}>
          <h3 id={`${ids}-done`} ref={doneTitle} tabIndex={-1}>
            Resuelto: cada caja en su marca
          </h3>
          <p>
            Usaste {plural(solved, 'declaración', 'declaraciones')}; el par es {puzzle.par}.
          </p>
          <Markdown source={puzzle.explain} syntax="plain" />
        </section>
      ) : (
        <div className="card mq-submit">
          <button className="btn primary" type="button" onClick={test}>
            Probar
          </button>
          {problem && (
            // Con la clave de la prueba: un aviso igual al anterior se monta de nuevo y el lector lo vuelve a leer.
            <p className="mq-problem" role="alert" key={tries}>
              {problem}
            </p>
          )}
          <p className="muted small">Probar no cuesta nada: las estrellas dependen solo de cuántas declaraciones usas.</p>
        </div>
      )}

      <p className="sr-only" role="status">
        {announce}
      </p>
    </div>
  );
}
