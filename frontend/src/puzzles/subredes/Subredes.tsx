// Un puzzle de Subredes en pantalla: lo que pasa en la red, las metas (quiénes se hablan y a quién no le debe llegar
// nada), la red dibujada y la configuración de cada equipo en una tabla, con los campos que faltan. «Probar» arma la
// red con lo escrito (net.ts) y marca cada meta con su porqué. Probar con algo vacío no cuenta; cada prueba que falla
// con todo lleno quita una estrella. El dibujo repite la tabla: lo que se usa con el teclado y lo que lee el lector de
// pantalla es la tabla.

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Inline, Markdown } from '../../ui/Markdown';
import { plural } from '../../ui/plural';
import type { PuzzleProps } from '../types';
import { destKey, editableFields, ipKey, isGateway, MAX_FIELD, maskKey, readDest, readIp, readMask, viaKey, type NetDevice, type Slot } from './net';
import { emptyFields, evaluate, goalText, subredesResult, type GoalResult, type SubredesDef } from './puzzles';
import './subredes.css';

export function Subredes(props: PuzzleProps<SubredesDef>) {
  // Otro puzzle empieza de cero: lo escrito, las pruebas y las metas.
  return <Board key={props.puzzle.id} {...props} />;
}

const KIND_NAME: Record<NetDevice['kind'], string> = { pc: 'PC', router: 'router', internet: 'el router del proveedor' };

/** Cómo se lee cada tipo de campo, para el aviso de al lado mientras se escribe. */
type FieldKind = 'ip' | 'mask' | 'dest';
const readable: Record<FieldKind, (s: string) => boolean> = {
  ip: (s) => readIp(s) !== null,
  mask: (s) => readMask(s) !== null,
  dest: (s) => readDest(s).ok,
};

function Board({ puzzle, onSolved }: PuzzleProps<SubredesDef>) {
  const ids = useId();
  const [values, setValues] = useState<Record<string, string>>({});
  const [results, setResults] = useState<GoalResult[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [failed, setFailed] = useState(0);
  const [tries, setTries] = useState(0);
  const [solved, setSolved] = useState(false);
  const [changed, setChanged] = useState(false);
  const [announce, setAnnounce] = useState('');
  // «Probar» desaparece al resolverlo: el foco pasa al título de lo resuelto, en vez de quedar perdido en el <body>.
  const doneTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (solved) doneTitle.current?.focus();
  }, [solved]);

  const fields = editableFields(puzzle);
  const labelOf = new Map(fields.map((f) => [f.key, f.label]));

  const test = (e: FormEvent) => {
    e.preventDefault();
    if (solved) return;
    setTries((t) => t + 1);
    const empty = emptyFields(puzzle, values);
    if (empty.length) {
      setProblem(`Falta llenar: ${empty.map((l) => `«${l}»`).join(', ')}. Probar así no cuenta.`);
      return;
    }
    const ev = evaluate(puzzle, values);
    setResults(ev.results);
    setChanged(false);
    if (ev.solved) {
      setProblem(null);
      setSolved(true);
      const result = subredesResult(failed);
      setAnnounce(`¡Resuelto! Se cumplen todas las metas, ${result.detail}.`);
      onSolved(result);
      return;
    }
    setFailed((f) => f + 1);
    const held = ev.results.filter((r) => r.holds).length;
    const head = ev.problems.length ? `${ev.problems.map((p) => p.text).join(' ')} ` : '';
    setProblem(`${head}Se cumplen ${held} de ${plural(ev.results.length, 'meta')}: cada una dice arriba por qué falla.`);
  };

  /** El valor que se ve de un campo: el fijo, o lo que escribió el jugador (o «?» si está vacío). */
  const shown = (slot: Slot, key: string) => (slot.edit ? (values[key] ?? '').trim() || '?' : (slot.value ?? ''));

  /** Una fila de la tabla: el nombre del campo y su valor, o el campo para escribirlo. */
  const row = (slot: Slot, key: string, kind: FieldKind, name: ReactNode, who: string): ReactNode => {
    const id = `${ids}-${key}`;
    const text = values[key] ?? '';
    const bad = text.trim() !== '' && !readable[kind](text);
    return (
      <tr key={key}>
        <th scope="row">
          {slot.edit ? (
            <label htmlFor={id}>
              {name} <span className="sr-only">{who}</span>
            </label>
          ) : (
            name
          )}
        </th>
        <td>
          {slot.edit ? (
            <>
              <input
                id={id}
                className="sub-input"
                value={text}
                readOnly={solved}
                maxLength={MAX_FIELD}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                inputMode={kind === 'dest' ? 'text' : 'decimal'}
                aria-describedby={bad ? `${id}-bad` : undefined}
                onChange={(ev) => (setValues((v) => ({ ...v, [key]: ev.target.value })), setChanged(results !== null), setProblem(null))}
              />
              {bad && (
                <span className="sub-bad small" id={`${id}-bad`}>
                  Así no se lee: Probar dice por qué.
                </span>
              )}
            </>
          ) : (
            <code>{slot.value}</code>
          )}
        </td>
      </tr>
    );
  };

  /** La tabla de un equipo: cada interfaz con su IP y su máscara, y sus rutas o su puerta de enlace. */
  const device = (d: NetDevice): ReactNode => (
    <table key={d.id} className="sub-device">
      <caption>
        <span className="sub-device-name">{d.id}</span> <span className="muted small">· {KIND_NAME[d.kind]}</span>
      </caption>
      <tbody>
        {d.ifaces.flatMap((i) => {
          const where = puzzle.links.find((l) => l.id === i.link)?.name ?? i.link;
          return [
            <tr key={`${i.name}-link`} className="sub-iface">
              <th scope="row" colSpan={2}>
                {i.name} <span className="muted small">· en {where}</span>
              </th>
            </tr>,
            row(i.ip, ipKey(d.id, i.name), 'ip', <>IP en {i.name}</>, `de ${d.id}`),
            row(i.mask, maskKey(d.id, i.name), 'mask', <>Máscara en {i.name}</>, `de ${d.id}`),
          ];
        })}
        {(d.routes ?? []).flatMap((r, k) =>
          isGateway(d, r)
            ? [row(r.via, viaKey(d.id, k), 'ip', <>Puerta de enlace</>, `de ${d.id}`)]
            : [
                row(r.dest, destKey(d.id, k), 'dest', <>Destino de la ruta {k + 1}</>, `de ${d.id}`),
                row(r.via, viaKey(d.id, k), 'ip', <>Siguiente salto de la ruta {k + 1}</>, `de ${d.id}`),
              ],
        )}
        {d.kind === 'pc' && !(d.routes ?? []).length && (
          <tr>
            <th scope="row">Puerta de enlace</th>
            <td className="muted">no tiene</td>
          </tr>
        )}
      </tbody>
    </table>
  );

  const held = results?.filter((r) => r.holds).length ?? 0;

  return (
    <div className="sub">
      <Markdown source={puzzle.story} syntax="plain" />

      <section aria-labelledby={`${ids}-goals`}>
        <h3 id={`${ids}-goals`}>
          Metas{' '}
          <span className="muted small">
            · {results ? `en la última prueba se cumplen ${held} de ${results.length}` : 'sin probar todavía'}
            {changed ? '; cambiaste algo después' : ''}
          </span>
        </h3>
        <ul className="sub-goals">
          {puzzle.goals.map((g, k) => {
            const r = results?.[k];
            return (
              <li key={k} className={r ? (r.holds ? 'is-ok' : 'is-bad') : undefined}>
                <span className="sub-mark">{r ? (r.holds ? '✓ Se cumple' : '✗ Falla') : '○ Sin probar'}</span>
                <span>
                  <Inline text={goalText(g)} />
                  {r && (
                    <span className="muted small sub-why">
                      <Inline text={r.why} />
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby={`${ids}-map`}>
        <h3 id={`${ids}-map`}>La red</h3>
        <div className="sub-map" role="img" aria-label="La red dibujada: lo mismo que dice la configuración de abajo">
          {puzzle.links.map((l) => (
            <div key={l.id} className="sub-link">
              <span className="sub-link-name">{l.name.charAt(0).toUpperCase() + l.name.slice(1)}</span>
              <ul>
                {puzzle.devices.flatMap((d) =>
                  d.ifaces
                    .filter((i) => i.link === l.id)
                    .map((i) => (
                      <li key={`${d.id}-${i.name}`} className={`sub-node is-${d.kind}`}>
                        <span className="sub-node-name">{d.id}</span>
                        <span className="sub-node-ip">
                          {shown(i.ip, ipKey(d.id, i.name))} {shown(i.mask, maskKey(d.id, i.name))}
                        </span>
                      </li>
                    )),
                )}
              </ul>
            </div>
          ))}
        </div>
        <p className="muted small">Cada caja es un switch o un cable, con los equipos conectados a él. Un router aparece en cada uno de los suyos.</p>
      </section>

      {solved ? (
        <section className="card sub-done" aria-labelledby={`${ids}-done`}>
          <h3 id={`${ids}-done`} ref={doneTitle} tabIndex={-1}>
            Resuelto: se cumplen todas las metas
          </h3>
          <Markdown source={puzzle.explain} syntax="plain" />
          <p>Una configuración que funciona:</p>
          <ul className="sub-solution">
            {fields.map((f) => (
              <li key={f.key}>
                {labelOf.get(f.key)}: <code className="inline-code">{puzzle.solution[f.key]}</code>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <form className="sub-form" onSubmit={test} aria-labelledby={`${ids}-config`}>
        <h3 id={`${ids}-config`}>La configuración</h3>
        <p className="muted small">
          Una máscara se escribe como <code className="inline-code">/20</code>, <code className="inline-code">20</code> o{' '}
          <code className="inline-code">255.255.240.0</code>; el destino de una ruta, como <code className="inline-code">10.0.0.0/8</code> o{' '}
          <code className="inline-code">default</code>.
        </p>
        <div className="sub-devices">{puzzle.devices.map(device)}</div>
        {!solved && (
          <>
            <div className="sub-actions">
              <button className="btn primary" type="submit">
                Probar
              </button>
              <span className="muted small">
                {failed === 0 ? 'Sin pruebas fallidas.' : `${plural(failed, 'prueba fallida', 'pruebas fallidas')}.`} Probar con algo vacío no cuenta.
              </span>
            </div>
            {problem && (
              // Con la clave de la prueba: un aviso igual al anterior se monta de nuevo y el lector lo vuelve a leer.
              <p className="sub-problem" role="alert" key={tries}>
                <Inline text={problem} />
              </p>
            )}
          </>
        )}
      </form>

      {!solved && (
        <details className="sub-hint">
          <summary>Una pista</summary>
          <p>
            <Inline text={puzzle.hint} />
          </p>
        </details>
      )}

      <p className="sr-only" role="status">
        {announce}
      </p>
    </div>
  );
}
