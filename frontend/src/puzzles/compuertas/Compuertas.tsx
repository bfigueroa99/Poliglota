// Un puzzle de Compuertas en pantalla: qué hay que armar y su tabla de verdad, las tarjetas de las piezas (de dónde
// toma cada entrada), de dónde sale cada salida del circuito, su diagrama como ayuda visual y «Probar», que corre la
// tabla entera y marca las filas que fallan. Todo se hace con las tarjetas y sus listas, también solo con el teclado
// (Tab, flechas y Enter); el diagrama repite lo mismo y queda fuera del lector.

import { useEffect, useId, useRef, useState } from 'react';
import { Markdown } from '../../ui/Markdown';
import { plural } from '../../ui/plural';
import type { PuzzleProps } from '../types';
import { checkCircuit, compuertasResult, gateName, inputRows, PARTS, type Check, type CircuitError, type Gate, type PartId, type Source } from './circuit';
import { Diagram } from './Diagram';
import type { CompuertaDef } from './puzzles';
import './compuertas.css';

/** Más piezas no hacen falta en ninguno, y el diagrama se mantiene legible. */
export const MAX_GATES = 12;

export function Compuertas(props: PuzzleProps<CompuertaDef>) {
  // Otro puzzle empieza de cero: las piezas, los cables y la prueba.
  return <Board key={props.puzzle.id} {...props} />;
}

const bit = (b: boolean) => (b ? '1' : '0');
const bits = (row: readonly boolean[]) => row.map(bit).join(' ');

/** El valor de una fuente en una lista: '' sin conectar, `i0` una entrada, `g3.1` la salida 1 de P3. */
const encode = (s: Source) => (s === null ? '' : 'input' in s ? `i${s.input}` : `g${s.gate}.${s.output}`);
function decode(v: string): Source {
  if (v === '') return null;
  if (v.startsWith('i')) return { input: Number(v.slice(1)) };
  const [gate, output] = v.slice(1).split('.').map(Number);
  return { gate, output };
}

const partLabel = (g: Gate) => `${gateName(g.id)} · ${PARTS[g.part].name}`;
const outputLabel = (g: Gate, k: number) => (PARTS[g.part].outputs.length === 1 ? partLabel(g) : `${partLabel(g)}: ${PARTS[g.part].outputs[k]}`);

function Board({ puzzle, onSolved }: PuzzleProps<CompuertaDef>) {
  const ids = useId();
  const [gates, setGates] = useState<Gate[]>([]);
  const [nextId, setNextId] = useState(1);
  const [outputs, setOutputs] = useState<Source[]>(() => puzzle.outputs.map(() => null));
  const [pick, setPick] = useState<PartId>(puzzle.parts[0]);
  const [check, setCheck] = useState<Check | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [solved, setSolved] = useState(false);
  const [announce, setAnnounce] = useState('');
  // «Probar» desaparece al resolverlo: el foco pasa al título de lo resuelto, en vez de quedar perdido en el <body>.
  const doneTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (solved) doneTitle.current?.focus();
  }, [solved]);

  const circuit = { gates, outputs };

  /** Lo que dice el jugador cuando el circuito no se puede evaluar. */
  const explainError = (e: CircuitError): string => {
    switch (e.code) {
      case 'output-open':
        return `La salida ${puzzle.outputs[e.output]} no está conectada: elige de dónde sale.`;
      case 'input-open': {
        const g = gates.find((x) => x.id === e.gate)!;
        return `A ${partLabel(g)} le falta su entrada ${PARTS[g.part].inputs[e.input]}.`;
      }
      case 'cycle':
        return e.gates.length === 1
          ? `${gateName(e.gates[0])} toma su propia salida: eso es un ciclo, y aquí cada pieza solo depende de las de antes.`
          : `${e.gates.map(gateName).join(', ')} forman un ciclo: cada una toma la salida de la que le sigue en la lista, y la última la de la primera, así que ninguna se puede calcular primero.`;
    }
  };

  // Cualquier cambio en el circuito deja vieja la última prueba.
  const edit = (nextGates: Gate[], nextOutputs: Source[] = outputs) => {
    setGates(nextGates);
    setOutputs(nextOutputs);
    setCheck(null);
    setProblem(null);
  };

  const addGate = () => {
    if (gates.length >= MAX_GATES) return;
    edit([...gates, { id: nextId, part: pick, inputs: PARTS[pick].inputs.map(() => null) }]);
    setNextId(nextId + 1);
    setAnnounce(`Se agregó ${gateName(nextId)}, ${PARTS[pick].name}.`);
  };

  // Lo que tomaba de la pieza quitada queda sin conectar; las demás conservan su número.
  const removeGate = (id: number) => {
    const cut = (s: Source): Source => (s && 'gate' in s && s.gate === id ? null : s);
    edit(
      gates.filter((g) => g.id !== id).map((g) => ({ ...g, inputs: g.inputs.map(cut) })),
      outputs.map(cut),
    );
    setAnnounce(`Se quitó ${gateName(id)}; lo que tomaba de ${gateName(id)} quedó sin conectar.`);
  };

  const setInput = (id: number, k: number, s: Source) =>
    edit(gates.map((g) => (g.id === id ? { ...g, inputs: g.inputs.map((x, j) => (j === k ? s : x)) } : g)));
  const setOutput = (k: number, s: Source) =>
    edit(
      gates,
      outputs.map((x, j) => (j === k ? s : x)),
    );

  const test = () => {
    if (solved) return;
    const r = checkCircuit(circuit, puzzle.inputs.length, puzzle.want);
    setTries((t) => t + 1);
    if (!r.ok) {
      setCheck(null);
      setProblem(explainError(r.error));
      return;
    }
    setCheck(r.value);
    const bad = r.value.firstBad;
    if (bad !== null) {
      const row = r.value.rows[bad];
      const where = puzzle.inputs.map((n, k) => `${n} = ${bit(row.inputs[k])}`).join(', ');
      const what = puzzle.outputs
        .flatMap((n, k) => (row.got[k] === row.want[k] ? [] : [`${n} da ${bit(row.got[k])} y debería dar ${bit(row.want[k])}`]))
        .join('; ');
      const fails = r.value.rows.filter((x) => !x.ok).length;
      setProblem(fails === 1 ? `Falla la fila ${where}: ${what}.` : `Fallan ${fails} filas de ${r.value.rows.length}. La primera es ${where}: ${what}.`);
      return;
    }
    setProblem(null);
    setSolved(true);
    const result = compuertasResult(r.value.used, puzzle.par);
    setAnnounce(`¡Resuelto! ${result.detail}.`);
    onSolved(result);
  };

  /** Las opciones de una lista: sin conectar, las entradas del circuito y las salidas de las piezas (menos las de `self`). */
  const options = (self?: number) => (
    <>
      <option value="">— sin conectar</option>
      {puzzle.inputs.map((n, k) => (
        <option key={n} value={encode({ input: k })}>
          entrada {n}
        </option>
      ))}
      {gates
        .filter((g) => g.id !== self)
        .flatMap((g) =>
          PARTS[g.part].outputs.map((_, k) => (
            <option key={`${g.id}.${k}`} value={encode({ gate: g.id, output: k })}>
              {outputLabel(g, k)}
            </option>
          )),
        )}
    </>
  );

  const header = (names: readonly string[]) => names.join(' ');

  return (
    <div className="cmp">
      <section className="cmp-statement" aria-labelledby={`${ids}-goal`}>
        <h3 id={`${ids}-goal`}>Qué armar</h3>
        <Markdown source={puzzle.statement} syntax="plain" />
        <p className="muted small">
          Piezas: {puzzle.parts.map((p) => PARTS[p].name).join(', ')}. El par es de {plural(puzzle.par, 'pieza')}: el mínimo.
        </p>
      </section>

      <section className="cmp-build" aria-labelledby={`${ids}-build`}>
        <h3 id={`${ids}-build`}>Tu circuito</h3>
        {/* Con muchas piezas en fila, el diagrama se desplaza de lado dentro de su caja en vez de achicar el texto. Es
            una imagen (repite las tarjetas) y se puede enfocar para desplazarla con las flechas. */}
        <div className="cmp-diagram-box" role="img" aria-label="Diagrama del circuito: lo mismo que las tarjetas de abajo" tabIndex={0}>
          <Diagram circuit={circuit} inputs={puzzle.inputs} outputs={puzzle.outputs} />
        </div>
        <div className="cmp-add">
          <label className="cmp-field">
            <span>Pieza</span>
            <select value={pick} onChange={(e) => setPick(e.target.value as PartId)}>
              {puzzle.parts.map((p) => (
                <option key={p} value={p}>
                  {PARTS[p].name}
                </option>
              ))}
            </select>
          </label>
          <button className="btn" type="button" onClick={addGate} disabled={gates.length >= MAX_GATES}>
            Agregar
          </button>
        </div>
        {gates.length === 0 && <p className="muted small">Todavía no hay piezas: elige una y agrégala.</p>}
        <div className="cmp-gates">
          {gates.map((g) => (
            <fieldset className="cmp-gate" key={g.id}>
              <legend>{partLabel(g)}</legend>
              {PARTS[g.part].inputs.map((name, k) => (
                <label className="cmp-field" key={name}>
                  <span>Entrada {name}</span>
                  <select aria-label={`${gateName(g.id)}, entrada ${name}`} value={encode(g.inputs[k])} onChange={(e) => setInput(g.id, k, decode(e.target.value))}>
                    {options(g.id)}
                  </select>
                </label>
              ))}
              <button className="btn" type="button" onClick={() => removeGate(g.id)}>
                Quitar {gateName(g.id)}
              </button>
            </fieldset>
          ))}
        </div>
        <fieldset className="cmp-gate cmp-outputs">
          <legend>Salidas del circuito</legend>
          {puzzle.outputs.map((name, k) => (
            <label className="cmp-field" key={name}>
              <span>
                <code className="inline-code">{name}</code> sale de
              </span>
              <select value={encode(outputs[k])} onChange={(e) => setOutput(k, decode(e.target.value))}>
                {options()}
              </select>
            </label>
          ))}
        </fieldset>
        <p className="muted small">
          {plural(gates.length, 'pieza')} (máximo {MAX_GATES}).
        </p>
      </section>

      <section className="cmp-table-box" aria-labelledby={`${ids}-table`}>
        <h3 id={`${ids}-table`}>Tabla de verdad</h3>
        <div className="cmp-scroll">
          <table className="cmp-table">
            <caption className="sr-only">
              {check ? 'Lo que pide cada fila y lo que da tu circuito' : 'Lo que pide cada fila'}
            </caption>
            <thead>
              <tr>
                <th scope="col">{header(puzzle.inputs)}</th>
                <th scope="col">Debe dar {header(puzzle.outputs)}</th>
                {check && <th scope="col">Tu circuito</th>}
                {check && <th scope="col">¿Bien?</th>}
              </tr>
            </thead>
            <tbody>
              {check === null
                ? inputRows(puzzle.inputs.length).map((ins, r) => (
                    <tr key={r}>
                      <td>{bits(ins)}</td>
                      <td>{bits(puzzle.want(ins))}</td>
                    </tr>
                  ))
                : check.rows.map((row, r) => (
                    <tr key={r} className={row.ok ? 'cmp-ok' : r === check.firstBad ? 'cmp-bad cmp-first' : 'cmp-bad'}>
                      <td>{bits(row.inputs)}</td>
                      <td>{bits(row.want)}</td>
                      <td>{bits(row.got)}</td>
                      <td>{row.ok ? '✓ sí' : '✗ falla'}</td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </section>

      {solved ? (
        <section className="card cmp-done" aria-labelledby={`${ids}-done`}>
          <h3 id={`${ids}-done`} ref={doneTitle} tabIndex={-1}>
            Resuelto: da la tabla entera
          </h3>
          <p>
            Tu circuito usa {plural(check?.used ?? 0, 'pieza')}; el par es {puzzle.par}.
            {puzzle.builds && ` Desde el puzzle siguiente, ${PARTS[puzzle.builds].name} es una pieza más.`}
          </p>
          <Markdown source={puzzle.explain} syntax="plain" />
        </section>
      ) : (
        <div className="card cmp-submit">
          <button className="btn primary" type="button" onClick={test}>
            Probar
          </button>
          {problem && (
            // Con la clave de la prueba: un aviso igual al anterior se monta de nuevo y el lector lo vuelve a leer.
            <p className="cmp-problem" role="alert" key={tries}>
              {problem}
            </p>
          )}
          <p className="muted small">Probar corre la tabla de verdad entera y no cuesta nada: las estrellas dependen solo de las piezas.</p>
        </div>
      )}

      <p className="sr-only" role="status">
        {announce}
      </p>
    </div>
  );
}
