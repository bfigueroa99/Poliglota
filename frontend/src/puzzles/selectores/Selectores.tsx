// Un puzzle de Selectores en pantalla: qué tomar y qué no, el campo del selector con «Probar», y abajo la bodega
// dibujada y el mismo árbol como HTML, con lo marcado y lo que toma el selector, en palabras. Lo tomado cambia mientras
// se escribe; «Probar» dice qué sobra o qué falta, o da el puzzle por resuelto. El selector no se aplica a la página: lo
// lee el motor (selector.ts) y la vista se arma con elementos de React. El dibujo es una ayuda: el HTML trae todo lo
// que muestra, también en el diseño Terminal.

import { Fragment, useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Markdown } from '../../ui/Markdown';
import { plural } from '../../ui/plural';
import type { PuzzleProps } from '../types';
import { buildDoc, type El } from './selector';
import { evaluate, marked, parOf, selectoresResult, type SelectoresDef } from './puzzles';
import './selectores.css';

export function Selectores(props: PuzzleProps<SelectoresDef>) {
  // Otro puzzle empieza de cero: lo escrito y la prueba.
  return <Board key={props.puzzle.id} {...props} />;
}

const VOID = new Set(['hr', 'br', 'img', 'input']);

/** La etiqueta de apertura como se escribe en el HTML: `<li class="caja" data-destino="marte">`. */
export function openTag(el: El): string {
  const attrs: string[] = [];
  if (el.id !== undefined) attrs.push(`id="${el.id}"`);
  if (el.class !== undefined) attrs.push(`class="${el.class}"`);
  for (const [n, v] of el.attrs ?? []) attrs.push(`${n}="${v}"`);
  return `<${el.tag}${attrs.map((a) => ` ${a}`).join('')}>`;
}

/** Un elemento en una línea, para nombrarlo en un aviso: `<li class="caja">Piedras</li>`. */
export function shortTag(el: El): string {
  if (VOID.has(el.tag)) return openTag(el);
  const inside = el.text ?? (el.children?.length ? '…' : '');
  return `${openTag(el)}${inside}</${el.tag}>`;
}

/** Un texto con `código` entre comillas invertidas, como texto de React. Si las comillas no cierran, va tal cual. */
function Coded({ text }: { text: string }) {
  const parts = text.split('`');
  if (parts.length % 2 === 0) return <>{text}</>;
  return (
    <>
      {parts.map((p, k) =>
        k % 2 === 1 ? (
          <code key={k} className="inline-code">
            {p}
          </code>
        ) : (
          <Fragment key={k}>{p}</Fragment>
        ),
      )}
    </>
  );
}

type State = 'ok' | 'missing' | 'extra' | 'marked' | 'none';

function stateOf(isMarked: boolean, isTaken: boolean, typed: boolean): State {
  if (!typed) return isMarked ? 'marked' : 'none';
  if (isMarked) return isTaken ? 'ok' : 'missing';
  return isTaken ? 'extra' : 'none';
}

const STATE_TEXT: Record<State, string> = {
  ok: '✓ marcado y tomado',
  missing: '✗ marcado, falta tomarlo',
  extra: '✗ sobra: no está marcado',
  marked: '● marcado',
  none: '',
};

function Board({ puzzle, onSolved }: PuzzleProps<SelectoresDef>) {
  const ids = useId();
  const par = parOf(puzzle);
  const doc = useMemo(() => buildDoc(puzzle.tree), [puzzle.tree]);
  const want = useMemo(() => new Set(marked(puzzle)), [puzzle]);
  const [source, setSource] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [solved, setSolved] = useState<number | null>(null);
  const [announce, setAnnounce] = useState('');
  // «Probar» desaparece al resolverlo: el foco pasa al título de lo resuelto, en vez de quedar perdido en el <body>.
  const doneTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (solved !== null) doneTitle.current?.focus();
  }, [solved]);

  const typed = source.trim() !== '';
  const now = typed ? evaluate(puzzle, source) : null;
  const taken = new Set(now?.ok ? now.taken : []);
  const shows = typed && now?.ok === true;
  const index = new Map(doc.elements.map((el, i) => [el, i]));

  const test = (e: FormEvent) => {
    e.preventDefault();
    if (solved !== null) return;
    setTries((t) => t + 1);
    if (!now) {
      setProblem('Escribe un selector.');
      return;
    }
    if (!now.ok) {
      setProblem(now.message);
      return;
    }
    if (now.missing.length || now.extra.length) {
      const name = (i: number) => shortTag(doc.elements[i]);
      const parts: string[] = [];
      if (now.extra.length) parts.push(`Sobra${now.extra.length > 1 ? 'n' : ''}: ${now.extra.map(name).join(', ')}.`);
      if (now.missing.length) parts.push(`Falta${now.missing.length > 1 ? 'n' : ''}: ${now.missing.map(name).join(', ')}.`);
      setProblem(`Toma ${plural(now.taken.length, 'elemento')}; ${plural(want.size, 'marcado')}. ${parts.join(' ')}`);
      return;
    }
    setProblem(null);
    setSolved(now.cost);
    const result = selectoresResult(now.cost, par);
    setAnnounce(`¡Resuelto! ${result.detail}.`);
    onSolved(result);
  };

  /** El árbol como HTML: cada elemento en su línea, con lo que pasa con él en palabras. */
  const code = (list: readonly El[]): ReactNode => (
    <ul className="sel-code-list">
      {list.map((el, k) => {
        const i = index.get(el)!;
        const st = stateOf(want.has(i), taken.has(i), shows);
        const leaf = !el.children?.length;
        return (
          <li key={k} className={`sel-line is-${st}`}>
            {/* El texto de un elemento con hijos va tras su etiqueta de apertura, como en el HTML. */}
            <code>{leaf ? shortTag(el) : `${openTag(el)}${el.text ?? ''}`}</code>
            {st !== 'none' && <span className="sel-state">{STATE_TEXT[st]}</span>}
            {!leaf && (
              <>
                {code(el.children!)}
                <code>{`</${el.tag}>`}</code>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );

  /** La bodega dibujada: cajas dentro de cajas, con la marca punteada y lo tomado lleno. */
  const drawn = (list: readonly El[]): ReactNode =>
    list.map((el, k) => {
      const i = index.get(el)!;
      const isTaken = taken.has(i) && shows;
      const cls = ['sel-box', want.has(i) ? 'is-marked' : '', isTaken ? 'is-taken' : ''].filter(Boolean).join(' ');
      // Lo tomado lleva su signo además del color: ✓ si estaba marcado, ✗ si sobra.
      const sign = isTaken ? (want.has(i) ? '✓ ' : '✗ ') : '';
      const name = `${sign}${el.tag}${el.id ? `#${el.id}` : ''}${el.class ? `.${el.class.split(' ').join('.')}` : ''}`;
      return (
        <div key={k} className={cls}>
          <span className="sel-box-name">{name}</span>
          {el.text && <span className="sel-box-text">{el.text}</span>}
          {el.children?.length ? <div className="sel-box-kids">{drawn(el.children)}</div> : null}
        </div>
      );
    });

  const takenCount = now?.ok ? now.taken.length : 0;
  const hits = now?.ok ? now.taken.filter((i) => want.has(i)).length : 0;

  return (
    <div className="sel">
      <section className="sel-statement" aria-labelledby={`${ids}-goal`}>
        <h3 id={`${ids}-goal`}>Qué hacer</h3>
        <Markdown source={puzzle.statement} syntax="plain" />
        <div className="sel-avoid">
          <Markdown source={`**No debe tomar:** ${puzzle.avoid}`} syntax="plain" />
        </div>
        <p className="muted small">
          El par es de {plural(par, 'carácter', 'caracteres')}. Los espacios no cuentan, salvo el que dice «dentro de».
        </p>
      </section>

      {solved !== null ? (
        <section className="card sel-done" aria-labelledby={`${ids}-done`}>
          <h3 id={`${ids}-done`} ref={doneTitle} tabIndex={-1}>
            Resuelto: toma justo lo marcado
          </h3>
          <p>
            Tu selector, <code className="inline-code">{source.trim()}</code>, cuesta {plural(solved, 'carácter', 'caracteres')}; el par es {par}.
          </p>
          <p>
            El de referencia: <code className="inline-code">{puzzle.solution}</code>
          </p>
          <Markdown source={puzzle.explain} syntax="plain" />
        </section>
      ) : (
        <form className="card sel-form" onSubmit={test}>
          <label htmlFor={`${ids}-input`}>Tu selector</label>
          <div className="sel-input-row">
            <input
              id={`${ids}-input`}
              className="sel-input"
              value={source}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              aria-describedby={`${ids}-help`}
              onChange={(e) => (setSource(e.target.value), setProblem(null))}
            />
            <button className="btn primary" type="submit">
              Probar
            </button>
          </div>
          <p className="muted small" id={`${ids}-help`}>
            {typed && now && !now.ok ? 'Así todavía no se lee: Probar dice por qué. ' : ''}
            {typed && now?.ok ? `Toma ${plural(takenCount, 'elemento')}: ${hits} de ${plural(want.size, 'marcado')}. Llevas ${plural(now.cost, 'carácter', 'caracteres')}. ` : ''}
            Probar no cuesta nada: las estrellas dependen solo del largo.
          </p>
          {problem && (
            // Con la clave de la prueba: un aviso igual al anterior se monta de nuevo y el lector lo vuelve a leer.
            <p className="sel-problem" role="alert" key={tries}>
              <Coded text={problem} />
            </p>
          )}
        </form>
      )}

      <section className="sel-yard" aria-labelledby={`${ids}-yard`}>
        <h3 id={`${ids}-yard`}>La bodega</h3>
        <div className="sel-drawing" role="img" aria-label="La bodega dibujada: lo mismo que dice el HTML de abajo">
          {drawn(puzzle.tree)}
        </div>
        <p className="muted small">Con borde punteado, lo marcado. Lo que toma tu selector lleva ✓ si estaba marcado y ✗ si sobra.</p>
      </section>

      <section className="sel-html" aria-labelledby={`${ids}-html`}>
        <h3 id={`${ids}-html`}>El HTML</h3>
        <p className="muted small">Todo esto va dentro de {'<body>'}.</p>
        {code(puzzle.tree)}
        <p className="muted small">{plural(want.size, 'elemento marcado', 'elementos marcados')}.</p>
      </section>

      <p className="sr-only" role="status">
        {announce}
      </p>
    </div>
  );
}
