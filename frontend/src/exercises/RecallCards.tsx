// Las tarjetas de recuerdo al cerrar una ronda (core/recall.ts): la pregunta sin sus opciones, darla vuelta y decir si
// se sabía. La que no, vuelve al final de la tanda; al terminar se muestran las que costaron, con su respuesta.

import { useEffect, useRef, useState } from 'react';
import { answerRecall, startRecall, type RecallCard } from '../core/recall';
import type { SyntaxId } from '../core/types';
import { CodeBlock } from '../ui/Code';
import { Inline } from '../ui/Markdown';
import { OptionText, optionsLook } from './views';

/** La respuesta de una tarjeta, como se veía entre las opciones del ejercicio. */
function Answer({ card, syntax }: { card: RecallCard; syntax: SyntaxId }) {
  const ex = card.exercise;
  return <OptionText text={ex.options[ex.answer]} look={optionsLook(ex)} syntax={syntax} />;
}

export function RecallCards({ cards, syntax, onClose }: { cards: RecallCard[]; syntax: SyntaxId; onClose: () => void }) {
  const [state, setState] = useState(() => startRecall(cards.length));
  const [flipped, setFlipped] = useState(false);
  // Cuántas veces se respondió: cambia la tarjeta aunque vuelva la misma (la que costó, cuando es la única que queda).
  const [turn, setTurn] = useState(0);
  const flipRef = useRef<HTMLButtonElement>(null);
  const knownRef = useRef<HTMLButtonElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const current = state.queue[0];

  // El foco va a lo que sigue: darla vuelta, decir si la sabías o, al terminar, el título del cierre.
  useEffect(() => {
    if (current === undefined) doneRef.current?.focus();
    else if (flipped) knownRef.current?.focus();
    else flipRef.current?.focus();
  }, [current, flipped, turn]);

  const answer = (known: boolean) => {
    setState((s) => answerRecall(s, known));
    setFlipped(false);
    setTurn((t) => t + 1);
  };

  if (current === undefined) {
    const missed = state.missed.map((i) => cards[i]);
    return (
      <section className="card recall" aria-labelledby="recall-done">
        <p className="eyebrow">Tarjetas de recuerdo</p>
        <h1 id="recall-done" tabIndex={-1} ref={doneRef}>
          {missed.length === 0 ? '¡Las recordaste todas!' : missed.length === 1 ? 'Te costó una' : `Te costaron ${missed.length}`}
        </h1>
        {missed.length > 0 && (
          <>
            <p className="muted small">Para la próxima, con su respuesta:</p>
            <ul className="recall-missed">
              {missed.map((card) => (
                <li key={card.key}>
                  <span className="recall-missed-prompt"><Inline text={card.exercise.prompt} /></span>
                  {/* «¿Qué imprime?» no dice nada sin su código. */}
                  {card.exercise.code && <CodeBlock code={card.exercise.code} syntax={syntax} />}
                  <Answer card={card} syntax={syntax} />
                </li>
              ))}
            </ul>
          </>
        )}
        <button className="btn primary big" type="button" onClick={onClose}>Volver al resultado</button>
      </section>
    );
  }

  const card = cards[current];
  const again = state.missed.includes(current);
  return (
    <section className="card recall" aria-labelledby="recall-title">
      <h1 id="recall-title" className="eyebrow">Tarjetas de recuerdo</h1>
      <p className="muted small">
        {again ? 'Vuelve una que te costó' : 'Sin opciones: piensa la respuesta y da vuelta la tarjeta'} · quedan {state.queue.length}
      </p>
      <h2 className="prompt"><Inline text={card.exercise.prompt} /></h2>
      {card.exercise.code && <CodeBlock code={card.exercise.code} syntax={syntax} />}
      {!flipped ? (
        <button className="btn primary big" type="button" ref={flipRef} onClick={() => setFlipped(true)}>
          Mostrar la respuesta
        </button>
      ) : (
        <>
          <div className="recall-answer">
            <p className="eyebrow">Respuesta</p>
            <Answer card={card} syntax={syntax} />
          </div>
          <div className="recall-actions" role="group" aria-label="¿La sabías?">
            <button className="btn" type="button" onClick={() => answer(false)}>No la sabía</button>
            <button className="btn primary" type="button" ref={knownRef} onClick={() => answer(true)}>La sabía</button>
          </div>
        </>
      )}
    </section>
  );
}
