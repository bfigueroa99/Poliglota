// La animación de una lección: la idea en movimiento, arriba del texto. Se reproduce sola una vez cuando queda a la
// vista (salvo con «reducir movimiento», que espera a que la pidan), se puede pausar y se puede recorrer paso a paso:
// «siguiente» y «anterior» reproducen ese paso y se detienen al terminarlo, para mirarlo con calma.
//
// El dibujo es decorativo para un lector de pantalla (aria-hidden): lo que muestra está, completo y en orden, en la lista
// de pasos que va debajo (sr-only). Así nadie oye una frase nueva cada dos segundos mientras lee la lección.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Demo, SyntaxId } from '../../core/types';
import { Inline } from '../Markdown';
import { motionReduced } from '../reading';
import { SceneView } from './scenes';
import { buildTimeline, stepBounds } from './timeline';

/** Cómo avanza: toda la animación, solo el paso actual (al recorrerla paso a paso) o detenida. */
type Play = 'all' | 'one' | 'off';

// Lo que el jugador eligió en Ajustes o, si dejó «según el sistema», lo que dice el sistema (ui/reading.ts).
const reducedMotion = motionReduced;

export function LessonDemo({ demo, syntax }: { demo: Demo; syntax: SyntaxId }) {
  const frames = useMemo(() => buildTimeline(demo), [demo]);
  const bounds = useMemo(() => stepBounds(frames), [frames]);
  const [at, setAt] = useState(0);
  const [play, setPlay] = useState<Play>('off');
  // Un salto (a otro paso, al principio) no se anima: las piezas aparecen donde van, sin cruzar la escena de vuelta.
  const [jump, setJump] = useState(false);
  const figure = useRef<HTMLElement>(null);
  const autoplayed = useRef(false);

  const frame = frames[at];
  const step = frame.step;
  const total = demo.steps.length;
  const finished = at === frames.length - 1 && play === 'off';

  const goTo = useCallback((index: number, mode: Play) => {
    setJump(true);
    setAt(index);
    setPlay(mode);
  }, []);

  // Avanza un cuadro cuando se cumple el tiempo del actual. Al terminar un paso, si se pidió solo ese, se detiene.
  useEffect(() => {
    if (play === 'off') return;
    const id = window.setTimeout(() => {
      if (at >= frames.length - 1 || (play === 'one' && frames[at].end)) {
        setPlay('off');
        return;
      }
      setJump(false);
      setAt(at + 1);
    }, frames[at].wait);
    return () => window.clearTimeout(id);
  }, [at, play, frames]);

  // Se reproduce sola la primera vez que queda a la vista, y se pausa si sale de la vista a medio camino.
  useEffect(() => {
    const el = figure.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !autoplayed.current) {
          autoplayed.current = true;
          if (!reducedMotion()) setPlay('all');
        } else if (!entry.isIntersecting) {
          setPlay((p) => (p === 'all' ? 'off' : p));
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const playing = play !== 'off';
  const togglePlay = () => {
    autoplayed.current = true;
    if (playing) setPlay('off');
    else if (at >= frames.length - 1) goTo(0, 'all');
    else {
      setJump(false);
      setPlay('all');
    }
  };
  // «Siguiente»: si el paso actual ya se vio entero, el que sigue; si no, termina de mostrar el actual.
  const next = () => {
    autoplayed.current = true;
    const shown = frame.end && !playing;
    const target = shown ? step + 1 : step;
    if (target >= total) return;
    if (target === step && !shown) {
      setJump(false);
      setPlay('one');
    } else goTo(bounds[target].start, 'one');
  };
  const prev = () => {
    autoplayed.current = true;
    goTo(bounds[Math.max(0, step - 1)].start, 'one');
  };

  return (
    <figure className="demo" ref={figure} aria-label="Animación de la lección">
      <div className="demo-head">
        <span className="demo-eyebrow">Míralo en acción</span>
        <span className="demo-count" aria-hidden="true">
          Paso {step + 1} de {total}
        </span>
      </div>
      <div className={`demo-stage kind-${demo.kind}`} data-jump={jump ? '' : undefined} aria-hidden="true">
        <SceneView demo={demo} scene={frame.scene} syntax={syntax} />
      </div>
      <p className="demo-say" aria-hidden="true" key={step}>
        <Inline text={demo.steps[step].say} />
      </p>
      <div className="demo-controls">
        <button type="button" className="btn ghost demo-btn" onClick={prev} disabled={step === 0 && !frame.end && !playing} aria-label="Paso anterior">
          ‹
        </button>
        <button type="button" className="btn ghost demo-btn demo-play" onClick={togglePlay} aria-label={playing ? 'Pausar la animación' : finished ? 'Ver de nuevo la animación' : 'Reproducir la animación'}>
          <span aria-hidden="true">{playing ? '❚❚' : finished ? '↺' : '▶'}</span>
          <span className="demo-btn-text">{playing ? 'Pausar' : finished ? 'Ver de nuevo' : 'Reproducir'}</span>
        </button>
        <button type="button" className="btn ghost demo-btn" onClick={next} disabled={step === total - 1 && frame.end && !playing} aria-label="Paso siguiente">
          ›
        </button>
        <span className="demo-dots" aria-hidden="true">
          {demo.steps.map((_, i) => (
            <span key={i} className={i < step || (i === step && frame.end) ? 'is-done' : i === step ? 'is-now' : ''} />
          ))}
        </span>
      </div>
      <div className="sr-only">
        <p>Lo que muestra la animación, paso a paso:</p>
        <ol>
          {demo.steps.map((s, i) => (
            <li key={i}>
              <Inline text={s.say} />
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}
