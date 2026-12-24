// Una kata de la ronda contra el reloj (KataTimed.tsx): el enunciado, el editor, «Probar» y «Enviar» como en el Banco
// de pruebas, y rendirse. Se baja al empezar la ronda, como la sección Puzzles: trae el corredor y las katas.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KataRoundLang } from '../core/kataRound';
import { KataBrief, Results } from '../puzzles/banco/Banco';
import { judgeKata, type Judged } from '../puzzles/banco/judging';
import { KATAS } from '../puzzles/banco/katas';
import { starterFor } from '../puzzles/banco/starters';
import { verdictText } from '../puzzles/banco/verdict';
import { CodePane, ConsolePane, LOADING_PYTHON, type ConsoleLine } from '../puzzles/codigo/Programa';
import type { RunHandle } from '../puzzles/codigo/runner-client';

export interface KataTurnProps {
  kataId: string;
  lang: KataRoundLang;
  /** El reloj se detiene mientras se carga lo que falta: no es tiempo de quien juega. */
  onHold: (held: boolean) => void;
  onPassed: () => void;
  onGiveUp: () => void;
  /** Lo que cuesta rendirse, para el botón: «suma 10 min». */
  giveUpCost: string;
}

export default function KataTurn({ kataId, lang, onHold, onPassed, onGiveUp, giveUpCost }: KataTurnProps) {
  const kata = KATAS.find((k) => k.id === kataId)!;
  const [code, setCode] = useState(() => starterFor(kata, lang));
  const [phase, setPhase] = useState<'idle' | 'loading' | 'running'>('idle');
  const [lines, setLines] = useState<ConsoleLine[]>([]);
  const [report, setReport] = useState<Judged | null>(null);
  const [announce, setAnnounce] = useState('');
  const [asking, setAsking] = useState(false);
  const run = useRef<RunHandle | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const giveUp = useRef<HTMLButtonElement>(null);
  const stay = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  const submit = useRef<HTMLButtonElement>(null);
  const halt = useRef<HTMLButtonElement>(null);

  // Cada kata se lee desde su título. El reloj empieza cuando ya está a la vista.
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    onHold(false);
    return () => run.current?.cancel();
    // Solo al montar: cada kata monta la suya.
  }, []);

  // El botón de rendirse cambia por la pregunta, y al revés: el foco no se pierde.
  useLayoutEffect(() => {
    if (asking) stay.current?.focus();
    else if (asked.current) giveUp.current?.focus();
    asked.current = asking;
  }, [asking]);

  const say = (line: ConsoleLine) => setLines((ls) => [...ls, line]);
  const busy = phase !== 'idle';

  /** «Detener» se va al terminar: si tenía el foco, pasa a «Enviar». */
  const settle = () => {
    if (halt.current && document.activeElement === halt.current) submit.current?.focus();
    setPhase('idle');
  };

  const start = (batch: 'examples' | 'submit') => {
    if (busy) return;
    setLines([]);
    setReport(null);
    setAnnounce('');
    setPhase('running');
    run.current = judgeKata(kata, lang, code, batch, {
      loading: () => {
        onHold(true);
        setPhase('loading');
        setAnnounce('Cargando Python…');
        say({ kind: 'note', text: LOADING_PYTHON });
      },
      started: () => {
        onHold(false);
        setPhase('running');
      },
      output: (out) => setLines((ls) => [...ls.filter((l) => l.kind !== 'note'), ...out]),
      note: say,
      done: (judged) => {
        run.current = null;
        onHold(false);
        if (judged.solved) {
          onPassed();
          return;
        }
        const text = verdictText(judged.verdict, judged.batch, lang === 'python' ? kata.pyFn : kata.fn);
        say({ kind: judged.verdict.kind === 'passed' ? 'good' : 'bad', text });
        setReport(judged);
        setAnnounce(text);
        settle();
      },
    });
  };

  const stop = () => {
    run.current?.cancel();
    run.current = null;
    onHold(false);
    say({ kind: 'note', text: 'Detuviste las pruebas.' });
    setAnnounce('Detuviste las pruebas.');
    settle();
  };

  return (
    <div className="prg banco">
      <div className="banco-side">
        <h3 ref={title} tabIndex={-1}>
          {kata.title}
        </h3>
        <KataBrief kata={kata} lang={lang} />
      </div>
      <div className="banco-work">
        <CodePane
          mode={lang}
          code={code}
          phase={phase}
          onChange={setCode}
          onRun={() => start('examples')}
          onStop={stop}
          onRestore={() => setCode(starterFor(kata, lang))}
          title="Tu solución"
          runKeyText="prueba con los ejemplos"
          actions={
            <div className="prg-actions">
              {/* Mientras corre siguen ahí, sin responder: quitarlos dejaría el foco en ninguna parte. */}
              <button className="btn ghost" type="button" aria-disabled={busy} onClick={() => start('examples')}>
                Probar
              </button>
              <button ref={submit} className="btn primary" type="button" aria-disabled={busy} onClick={() => start('submit')}>
                Enviar
              </button>
              {busy && (
                <button ref={halt} className="btn ghost" type="button" onClick={stop}>
                  Detener
                </button>
              )}
              <span className="muted small">
                {phase === 'loading' ? 'Cargando Python: el reloj espera…' : busy ? 'Corriendo las pruebas…' : 'Un envío que falla solo cuesta el tiempo.'}
              </span>
            </div>
          }
        />
        {report && <Results report={report} fnName={lang === 'python' ? kata.pyFn : kata.fn} />}
        <ConsolePane lines={lines} placeholder="Lo que imprima tu función y el veredicto de cada envío aparecen aquí." />
        {asking ? (
          <div className="timed-actions" role="group" aria-label="Rendirse en esta kata">
            <p>¿Pasas a la siguiente sin resolverla? Eso {giveUpCost}.</p>
            <button className="btn ghost" type="button" onClick={onGiveUp}>
              Sí, me rindo
            </button>
            <button ref={stay} className="btn ghost" type="button" onClick={() => setAsking(false)}>
              Sigo intentando
            </button>
          </div>
        ) : (
          <div className="timed-actions">
            <button ref={giveUp} className="btn ghost" type="button" onClick={() => setAsking(true)}>
              Rendirme en esta ({giveUpCost})
            </button>
          </div>
        )}
      </div>
      <p className="sr-only" role="status">
        {announce}
      </p>
    </div>
  );
}
