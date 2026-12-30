// Los ajustes de lectura puestos en la página (las reglas, en core/reading.ts). El tamaño va en `data-text-size` de
// <html> y escala su letra (styles.css): todo lo que se mide en `rem` crece con ella, sin el zoom del navegador.
//
// El movimiento va en `data-motion` de <html>, siempre resuelto («reduce» o «full»): el CSS mira ese atributo y no
// `prefers-reduced-motion`, porque una consulta de medios no se puede apagar ni encender desde la app. Con «según el
// sistema» el atributo sigue a la consulta, también si el jugador la cambia con la app abierta. Lo que se anima desde
// el código pregunta a `motionReduced()`. Safari anterior a 14 no tiene `addEventListener` en la consulta: ahí el
// atributo se resuelve al abrir y al cambiar el ajuste, pero no sigue un cambio del sistema con la app abierta.
//
// El contraste va igual, en `data-contrast` («more» o «normal»): los colores están en themes/atlas.css.

import { type ContrastChoice, reducesMotion, type MotionChoice, type Reading, readingOf, wantsContrast } from '../core/reading';

const QUERY = '(prefers-reduced-motion: reduce)';
const CONTRAST_QUERY = '(prefers-contrast: more)';

const systemSays = (query: string) => typeof window !== 'undefined' && window.matchMedia?.(query).matches === true;
const systemReduces = () => systemSays(QUERY);

let choice: MotionChoice = 'auto';
// La consulta que se escucha: se cambia por una nueva en cada aplicación, sin dejar la anterior escuchando.
let query: MediaQueryList | null = null;
let contrastChoice: ContrastChoice = 'auto';
let contrastQuery: MediaQueryList | null = null;

function setMotion() {
  const root = document.documentElement;
  // El diseño «Terminal» (themes/index.ts) va siempre quieto, diga lo que diga el ajuste: una terminal no se anima.
  root.dataset.motion = root.dataset.design === 'terminal' || reducesMotion(choice, systemReduces()) ? 'reduce' : 'full';
}

function setContrast() {
  document.documentElement.dataset.contrast = wantsContrast(contrastChoice, systemSays(CONTRAST_QUERY)) ? 'more' : 'normal';
}

/** Vuelve a resolver el movimiento con el ajuste ya puesto: lo llama el cambio de diseño. */
export function refreshMotion(): void {
  setMotion();
}

/** Pone en <html> los ajustes guardados (o los de entrada, si no hay). */
export function applyReading(saved: Reading | undefined): void {
  if (typeof document === 'undefined') return;
  const { size, motion, contrast } = readingOf(saved);
  const root = document.documentElement;
  if (size === 'normal') delete root.dataset.textSize;
  else root.dataset.textSize = size;
  choice = motion;
  setMotion();
  query?.removeEventListener?.('change', setMotion);
  query = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(QUERY) : null;
  query?.addEventListener?.('change', setMotion);
  contrastChoice = contrast;
  setContrast();
  contrastQuery?.removeEventListener?.('change', setContrast);
  contrastQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(CONTRAST_QUERY) : null;
  contrastQuery?.addEventListener?.('change', setContrast);
}

/**
 * Si la app tiene que quedarse quieta: lo que dice el ajuste ya puesto en la página o, si todavía no se puso (una
 * prueba que monta una pantalla suelta), lo que dice el sistema.
 */
export function motionReduced(): boolean {
  if (typeof document !== 'undefined') {
    const m = document.documentElement.dataset.motion;
    if (m === 'reduce' || m === 'full') return m === 'reduce';
  }
  return systemReduces();
}
