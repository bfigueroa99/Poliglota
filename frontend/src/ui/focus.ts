// El foco al cambiar de pantalla: va al título (el h1 del <main>), para que un lector de pantalla anuncie dónde se
// está (si no, el foco queda perdido en el <body>). Salvo que la pantalla ya lo haya puesto donde se escribe (el
// editor Vim, la mecanografía, una respuesta) o en el ejercicio: quitárselo haría que las primeras teclas no llegaran.
// Para eso, la pantalla pone el foco en el commit que la muestra (`autoFocus` o useLayoutEffect), no en un useEffect:
// el cuadro puede llegar entre ese commit y los efectos pasivos de React, y entonces el foco pasaría por el título
// antes de volver al ejercicio (ver focus.test.tsx).

import { useEffect } from 'react';

export function focusScreenTitle(): void {
  const h1 = document.querySelector<HTMLElement>('main h1');
  const active = document.activeElement;
  const placed = active instanceof HTMLElement && active.closest('main') && active.matches('textarea, input, .exercise, .exercise *');
  if (h1 && !placed) {
    h1.tabIndex = -1;
    h1.focus({ preventScroll: true });
  }
}

/**
 * Lo mismo, al montarse una pantalla que se carga aparte (React.lazy): App mueve el foco en el cuadro siguiente al
 * cambio de ruta, y la primera vez esa pantalla puede llegar después. Corre un cuadro más tarde, cuando el editor de
 * la pantalla ya tomó el foco si lo toma.
 */
export function useFocusTitleOnMount(): void {
  useEffect(() => {
    const id = window.requestAnimationFrame(focusScreenTitle);
    return () => window.cancelAnimationFrame(id);
  }, []);
}
