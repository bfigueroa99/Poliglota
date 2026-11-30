// El tablero de las Tuberías: el objetivo, la tubería que arma el jugador con la salida de cada paso, la caja de
// herramientas y, al calzar, la línea de shell y qué hizo cada comando. Todo se juega con botones, casillas y
// grupos de opciones: sirve igual con el dedo, con el teclado y con un lector de pantalla.

import { Fragment, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Stars } from '../../ui/common';
import { Inline } from '../../ui/Markdown';
import { plural } from '../../ui/plural';
import type { PuzzleProps, PuzzleResult } from '../types';
import { explain, explainCat } from './explain';
import type { Command, ToolSpec, TuberiasPuzzle } from './model';
import { compareOutput, rate } from './rules';
import { commandShell, pipelineShell, runPipeline, splitLines } from './sim';
import { defaultCommand, FLAG_HINTS, hasFlag, toolFlags, withFlag } from './tools';
import './tuberias.css';

interface Step {
  id: number;
  cmd: Command;
}

/** Adónde va el foco después de un cambio: los botones se mueven o desaparecen, y el foco no se puede perder. */
type FocusRequest = { step: number; part: 'title' | 'up' | 'down' | 'remove' } | { tools: true } | { result: true };

/** La salida tal cual, sin el último salto (el `<pre>` lo mostraría como una línea vacía de más). */
const shown = (text: string) => (text.endsWith('\n') ? text.slice(0, -1) : text);

const linesLabel = (text: string) => {
  const n = splitLines(text).length;
  return n === 0 ? 'sin salida' : plural(n, 'línea');
};

/**
 * Un comando o una tubería que puede ocupar más de un renglón: se corta solo entre palabras (lo que va entre comillas
 * es una), nunca después de un guion como `-` / `t,`. Al copiarlo, el texto es el mismo.
 */
function Shell({ text }: { text: string }) {
  const parts = text.split(/((?:[^\s']+|'[^']*')+)/);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className="tub-word">
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

function Output({ text, caption }: { text: string; caption: string }) {
  const id = useId();
  return (
    <figure className="tub-out" aria-labelledby={id}>
      <figcaption id={id}>
        {caption} <span className="tub-out-count">· {linesLabel(text)}</span>
      </figcaption>
      {text === '' ? (
        <p className="tub-out-empty">(no sale nada)</p>
      ) : (
        // Se puede enfocar para desplazarla con el teclado cuando no cabe.
        <pre className="tub-pre" tabIndex={0}>
          {shown(text)}
        </pre>
      )}
    </figure>
  );
}

/** Un grupo de opciones de las que se elige una (el patrón de grep, el campo de cut…). */
function Choice<T extends string | number | undefined>({
  legend,
  name,
  options,
  value,
  label,
  onPick,
}: {
  legend: string;
  name: string;
  options: T[];
  value: T;
  label: (v: T) => string;
  onPick: (v: T) => void;
}) {
  return (
    <fieldset className="tub-field">
      <legend>{legend}</legend>
      <div className="tub-chips">
        {options.map((opt) => (
          <label key={String(opt)} className="tub-chip">
            <input type="radio" name={name} checked={opt === value} onChange={() => onPick(opt)} />
            <span className="tub-chip-face">
              <code>{label(opt)}</code>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const DELIMITER_LABEL = (d: string | undefined) => (d === undefined ? 'espacios' : d === ' ' ? 'espacio' : d);

/** Las opciones de un paso: banderas que se encienden y valores que se eligen, según lo que ofrece el puzzle. */
function StepOptions({ tool, cmd, name, onChange }: { tool: ToolSpec; cmd: Command; name: string; onChange: (c: Command) => void }) {
  const flags = toolFlags(tool);
  const hints = FLAG_HINTS[tool.name] ?? {};
  const groups: ReactNode[] = [];
  if (tool.name === 'grep' && cmd.name === 'grep') {
    groups.push(
      <Choice key="p" legend="Patrón" name={`${name}-p`} options={tool.patterns} value={cmd.pattern} label={(p) => p} onPick={(pattern) => onChange({ ...cmd, pattern })} />,
    );
  }
  if (tool.name === 'sort' && cmd.name === 'sort') {
    if (tool.keys?.length) {
      groups.push(
        <Choice
          key="k"
          legend="Ordenar por (-k)"
          name={`${name}-k`}
          options={[undefined, ...tool.keys]}
          value={cmd.key}
          label={(k) => (k === undefined ? 'línea entera' : `campo ${k.split(',')[0]}`)}
          onPick={(key) => {
            const { key: _old, ...rest } = cmd;
            onChange(key === undefined ? rest : { ...rest, key });
          }}
        />,
      );
    }
    if (tool.separators?.length) {
      groups.push(
        <Choice
          key="t"
          legend="Separador de campos (-t)"
          name={`${name}-t`}
          options={[undefined, ...tool.separators]}
          value={cmd.separator}
          label={DELIMITER_LABEL}
          onPick={(separator) => {
            const { separator: _old, ...rest } = cmd;
            onChange(separator === undefined ? rest : { ...rest, separator });
          }}
        />,
      );
    }
  }
  if ((tool.name === 'head' || tool.name === 'tail') && (cmd.name === 'head' || cmd.name === 'tail')) {
    groups.push(
      <Choice key="n" legend="Líneas (-n)" name={`${name}-n`} options={tool.counts} value={cmd.lines} label={String} onPick={(lines) => onChange({ ...cmd, lines })} />,
    );
  }
  if (tool.name === 'cut' && cmd.name === 'cut') {
    groups.push(
      <Choice
        key="d"
        legend="Separador (-d)"
        name={`${name}-d`}
        options={tool.delimiters}
        value={cmd.delimiter}
        label={DELIMITER_LABEL}
        onPick={(delimiter) => onChange({ ...cmd, delimiter })}
      />,
      <Choice key="f" legend="Campo (-f)" name={`${name}-f`} options={tool.fields} value={cmd.fields} label={(f) => f} onPick={(fields) => onChange({ ...cmd, fields })} />,
    );
  }
  if (tool.name === 'tr' && cmd.name === 'tr') {
    const forms = tool.forms.map((f) => commandShell({ name: 'tr', ...f }).slice(3));
    const current = commandShell(cmd).slice(3);
    groups.push(
      <Choice
        key="tr"
        legend="Qué cambia"
        name={`${name}-tr`}
        options={forms}
        value={current}
        label={(f) => f}
        onPick={(f) => onChange({ name: 'tr', ...tool.forms[forms.indexOf(f)] })}
      />,
    );
  }
  if (tool.name === 'awk' && cmd.name === 'awk') {
    groups.push(
      <Choice key="a" legend="Palabra" name={`${name}-a`} options={tool.fields} value={cmd.field} label={(f) => `$${f}`} onPick={(field) => onChange({ ...cmd, field })} />,
    );
  }
  if (flags.length === 0 && groups.length === 0) return null;
  return (
    <div className="tub-opts">
      {flags.length > 0 && (
        <fieldset className="tub-field">
          <legend>Banderas</legend>
          <div className="tub-chips">
            {flags.map((f) => (
              <label key={f} className="tub-chip tub-flag">
                <input type="checkbox" checked={hasFlag(cmd, f)} onChange={(e) => onChange(withFlag(cmd, f, e.target.checked))} />
                <span className="tub-chip-face">
                  <code>-{f}</code> <small>{hints[f]}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {groups}
    </div>
  );
}

/** Un puzzle nuevo empieza de cero aunque la sección reuse el componente: la tubería y el «resuelto» son de cada uno. */
export function TuberiasBoard(props: PuzzleProps<TuberiasPuzzle>) {
  return <Board key={props.puzzle.id} {...props} />;
}

function Board({ puzzle, onSolved }: PuzzleProps<TuberiasPuzzle>) {
  const [steps, setSteps] = useState<Step[]>([]);
  const [result, setResult] = useState<PuzzleResult | null>(null);
  const [said, setSaid] = useState('');
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const nextId = useRef(1);
  const solved = useRef(false);
  const focusRequest = useRef<FocusRequest | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const uid = useId();

  const file = puzzle.file;
  const outputs = useMemo(() => runPipeline(file.content, steps.map((s) => s.cmd)), [file.content, steps]);
  const final = outputs.at(-1) ?? file.content;
  const status = compareOutput(final, puzzle.target);
  const shell = pipelineShell(file.name, steps.map((s) => s.cmd));
  const locked = result !== null;

  // Después de cada cambio, el foco va a donde corresponde (ver `FocusRequest`).
  useEffect(() => {
    const req = focusRequest.current;
    const box = root.current;
    if (!req || !box) return;
    focusRequest.current = null;
    let target: HTMLElement | null = null;
    if ('result' in req) target = box.querySelector('.tub-result-title');
    else if ('tools' in req) target = box.querySelector('.tub-tool');
    else {
      const step = box.querySelector(`[data-step="${req.step}"]`);
      const parts = req.part === 'up' ? ['up', 'down'] : req.part === 'down' ? ['down', 'up'] : [req.part];
      for (const part of parts) {
        const el = step?.querySelector<HTMLButtonElement>(`[data-part="${part}"]`);
        if (el && !el.disabled) {
          target = el;
          break;
        }
      }
      target ??= step?.querySelector<HTMLElement>('.tub-step-title') ?? null;
    }
    target?.focus();
  });

  /**
   * Aplica un cambio a la tubería y dice adónde va el foco (`null`: se queda donde está, en la opción que se tocó).
   * Si con el cambio la salida calza, el puzzle queda resuelto, una sola vez.
   */
  const commit = (next: Step[], message: string, focus: FocusRequest | null) => {
    setSteps(next);
    const out = runPipeline(file.content, next.map((s) => s.cmd)).at(-1) ?? file.content;
    if (!solved.current && out === puzzle.target) {
      solved.current = true;
      const r = rate(next.length, puzzle.par);
      setResult(r);
      setSaid('');
      focusRequest.current = { result: true };
      onSolved(r);
      return;
    }
    setSaid(message);
    focusRequest.current = focus;
  };

  const add = (tool: ToolSpec) => {
    const step = { id: nextId.current++, cmd: defaultCommand(tool) };
    commit([...steps, step], `Agregaste ${tool.name} como paso ${steps.length + 1}.`, { step: step.id, part: 'title' });
  };

  const move = (index: number, delta: -1 | 1) => {
    const next = [...steps];
    const [step] = next.splice(index, 1);
    next.splice(index + delta, 0, step);
    commit(next, `${step.cmd.name} quedó como paso ${index + delta + 1}.`, { step: step.id, part: delta < 0 ? 'up' : 'down' });
  };

  const remove = (index: number) => {
    const gone = steps[index];
    const next = steps.filter((_, k) => k !== index);
    const neighbor = next[index] ?? next[index - 1];
    commit(next, `Quitaste ${gone.cmd.name}.`, neighbor ? { step: neighbor.id, part: 'remove' } : { tools: true });
  };

  const change = (index: number, cmd: Command) => {
    commit(
      steps.map((s, k) => (k === index ? { ...s, cmd } : s)),
      '',
      null,
    );
  };

  const clear = () => commit([], 'Vaciaste la tubería.', { tools: true });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shell);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  };

  const toolOf = (cmd: Command) => puzzle.tools.find((t) => t.name === cmd.name)!;

  return (
    <div className="tub" ref={root}>
      <p className="tub-story">{puzzle.story}</p>
      <div className="tub-layout">
        <section className="tub-goal" aria-labelledby={`${uid}-goal`}>
          <h3 id={`${uid}-goal`} className="tub-h">
            Salida objetivo
          </h3>
          <p className="tub-par">
            Par: <strong>{plural(puzzle.par, 'comando')}</strong>
          </p>
          <Output text={puzzle.target} caption="Hay que llegar a esto" />
        </section>

        <section className="tub-build" aria-labelledby={`${uid}-build`}>
          <h3 id={`${uid}-build`} className="tub-h">
            Tu tubería
          </h3>
          <ol className="tub-steps">
            <li className="tub-step tub-source">
              <div className="tub-step-head">
                <h4 className="tub-step-title">
                  <span className="tub-step-num" aria-hidden="true">
                    $
                  </span>
                  <span className="sr-only">Comienzo:</span>{' '}
                  <code className="tub-cmd">
                    <Shell text={`cat ${file.name}`} />
                  </code>
                </h4>
              </div>
              <p className="tub-explain">
                <Inline text={explainCat()} />
              </p>
              <Output text={file.content} caption={`El archivo ${file.name}`} />
            </li>
            {steps.map((step, i) => {
              const n = i + 1;
              const name = step.cmd.name;
              return (
                <li key={step.id} className="tub-step" data-step={step.id}>
                  <span className="tub-pipe" aria-hidden="true">
                    |
                  </span>
                  <div className="tub-step-head">
                    <h4 className="tub-step-title" tabIndex={-1}>
                      <span className="tub-step-num" aria-hidden="true">
                        {n}
                      </span>
                      <span className="sr-only">Paso {n}:</span>{' '}
                      <code className="tub-cmd">
                        <Shell text={commandShell(step.cmd)} />
                      </code>
                    </h4>
                    {!locked && (
                      <div className="tub-step-actions">
                        <button type="button" className="tub-icon" data-part="up" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Subir ${name} (paso ${n})`}>
                          <span aria-hidden="true">↑</span>
                        </button>
                        <button
                          type="button"
                          className="tub-icon"
                          data-part="down"
                          disabled={i === steps.length - 1}
                          onClick={() => move(i, 1)}
                          aria-label={`Bajar ${name} (paso ${n})`}
                        >
                          <span aria-hidden="true">↓</span>
                        </button>
                        <button type="button" className="tub-icon tub-remove" data-part="remove" onClick={() => remove(i)} aria-label={`Quitar ${name} (paso ${n})`}>
                          <span aria-hidden="true">✕</span>
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="tub-explain">
                    <Inline text={explain(step.cmd)} />
                  </p>
                  <fieldset className="tub-step-fields" disabled={locked}>
                    <legend className="sr-only">Opciones de {name} (paso {n})</legend>
                    <StepOptions tool={toolOf(step.cmd)} cmd={step.cmd} name={`${uid}-${step.id}`} onChange={(c) => change(i, c)} />
                  </fieldset>
                  <Output text={outputs[i]} caption={`Salida del paso ${n}`} />
                </li>
              );
            })}
          </ol>

          <p className={`tub-status ${status.match ? 'is-match' : ''}`} role="status">
            <span className="tub-status-icon" aria-hidden="true">
              {status.match ? '✓' : '…'}
            </span>{' '}
            {status.message}
          </p>

          {!locked && (
            <>
              <div className="tub-tools" role="group" aria-labelledby={`${uid}-tools`}>
                <p id={`${uid}-tools`} className="tub-tools-title">
                  Agregar un comando al final:
                </p>
                <div className="tub-tools-row">
                  {puzzle.tools.map((tool) => (
                    <button key={tool.name} type="button" className="tub-tool" onClick={() => add(tool)}>
                      <span aria-hidden="true">+</span>
                      <span className="sr-only">Agregar</span> <code>{tool.name}</code>
                    </button>
                  ))}
                </div>
              </div>
              <div className="tub-actions">
                <button type="button" className="btn ghost small-btn" onClick={clear} disabled={steps.length === 0}>
                  Vaciar la tubería
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      {result && (
        <section className="tub-result" aria-labelledby={`${uid}-result`}>
          <h3 id={`${uid}-result`} className="tub-h tub-result-title" tabIndex={-1}>
            ¡Resuelto!
          </h3>
          <div className="tub-score">
            <Stars count={result.stars} />
            <p>{result.detail}</p>
          </div>
          <p className="tub-shell-label" id={`${uid}-shell`}>
            Tu tubería, lista para pegar en una terminal:
          </p>
          <div className="tub-shell">
            <pre className="tub-shell-line" tabIndex={0}>
              <code>
                <Shell text={shell} />
              </code>
            </pre>
            <button className="btn ghost small-btn" type="button" aria-describedby={`${uid}-shell`} onClick={() => void copy()}>
              {copied === 'yes' ? 'Copiada' : 'Copiar'}
            </button>
          </div>
          <p className="muted small tub-copy-note" role="status">
            {copied === 'yes' ? 'Tubería copiada al portapapeles.' : copied === 'failed' ? 'No se pudo copiar: selecciona la línea y cópiala a mano.' : ''}
          </p>
          <h4 className="tub-h4">Qué hizo cada comando</h4>
          <ul className="tub-explained">
            <li>
              <code>
                <Shell text={`cat ${file.name}`} />
              </code>{' '}
              <Inline text={explainCat()} />.
            </li>
            {steps.map((s) => (
              <li key={s.id}>
                <code>
                  <Shell text={commandShell(s.cmd)} />
                </code>{' '}
                <Inline text={explain(s.cmd)} />.
              </li>
            ))}
          </ul>
          {steps.length > puzzle.par && (
            <p className="tub-par-hint">
              Se puede con {plural(puzzle.par, 'comando')}:{' '}
              <code>
                <Shell text={pipelineShell(file.name, puzzle.solution)} />
              </code>
            </p>
          )}
        </section>
      )}

      <p className="sr-only" aria-live="polite">
        {said}
      </p>
    </div>
  );
}
