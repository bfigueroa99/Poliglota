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
 * «Saltar al contenido» (WCAG 2.4.1): el foco al título de la pantalla, pasando de largo el nombre y la navegación.
 * A diferencia del cambio de pantalla, lo pide el jugador: siempre lo mueve, y lleva la página hasta el título. Sin
 * título, al <main> entero.
 */
export function focusMainContent(): void {
  const target = document.querySelector<HTMLElement>('main h1') ?? document.querySelector<HTMLElement>('main');
  if (!target) return;
  target.tabIndex = -1;
  target.scrollIntoView({ block: 'start' });
  target.focus({ preventScroll: true });
}

/**
 * Lleva a una sección de la pantalla (la vitrina del perfil, `#perfil-estilo`, o su tienda, `#perfil-tienda`): la
 * sube hasta arriba y le da el foco a su título, el que la nombra (aria-labelledby). Así se encuentra sin buscarla, y
 * un lector de pantalla anuncia dónde se llegó. Si no está, el título de la pantalla, como siempre.
 */
export function focusSection(id: string): void {
  const section = document.getElementById(id);
  const title = section && document.getElementById(section.getAttribute('aria-labelledby') ?? '');
  if (!section || !title) return focusScreenTitle();
  title.tabIndex = -1;
  section.scrollIntoView({ block: 'start' });
  title.focus({ preventScroll: true });
}

/** El id de la racha con amigos en el perfil: el enlace de una invitación (`#amigos-<código>`) lleva hasta ella. */
export const FRIENDS_SECTION = 'amigos';

/** El id de la sección de un nivel en la guía: `#guia-vim--1--objetos-palabra` lleva hasta ella (App y la guía). */
export const guideLevelSection = (levelId: string) => `guia-${levelId}`;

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
