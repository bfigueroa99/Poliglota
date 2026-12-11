// Qué es una mascota para la app: su nombre, su presentación, su dibujo y sus frases. Cada una vive en su archivo
// (mascots/<id>.tsx) con su forma y sus colores propios; el trazo y los efectos los pone el tema, con las variables
// --mascot-* que declara cada capa (ver «Las mascotas» en styles.css). La entrada para las pantallas es ui/Mascot.tsx.

import type { ReactElement } from 'react';
import type { MascotId } from '../../core/cosmetics';

export type MascotMood = 'contento' | 'celebrando' | 'pensando' | 'sorprendido' | 'durmiendo';

/** Los momentos en que habla una mascota: cada una tiene su banco de frases para cada uno. */
export type LineCategory =
  | 'bienvenida'
  /** El inicio de quien ya juega: lo recibe, sin decir cuánto tiempo pasó (puede ser una hora o un mes). */
  | 'saludo'
  | 'celebra'
  | 'anima'
  | 'sinVidas'
  | 'legendarioFallido'
  | 'pruebaFallida'
  | 'sesion'
  | 'repasoVacio'
  | 'sinServidor'
  | 'puzzles'
  | 'talleres';

/**
 * Dónde se apoya un accesorio en el dibujo (en el lienzo de 120 × 120), para una cara: lo alto de la cabeza (el
 * centro y el ancho donde va un gorro o una corona), el centro de cada ojo visible y el radio de un lente, y el cuello
 * (el centro y el ancho de una bufanda). Cada mascota sabe dónde tiene los suyos: así un accesorio le queda a todas sin
 * dibujar uno por mascota.
 */
export interface MascotAnchors {
  head: { x: number; y: number; w: number };
  eyes: { l: [number, number]; r?: [number, number]; size: number };
  neck: { x: number; y: number; w: number };
}

export interface MascotDef {
  id: MascotId;
  name: string;
  /** Qué es, en una frase: la vitrina la muestra junto a su cara contenta. */
  tagline: string;
  /**
   * Una cara, dibujada en un lienzo de 120 × 120. El <svg> lo pone la entrada (ui/Mascot.tsx), con lo que comparten
   * todas: decorativa, su clase `mascot-<id>` y la del estado. `size` es el lado en píxeles con que se va a ver.
   */
  Figure: (p: { mood: MascotMood; size: number }) => ReactElement;
  /** Dónde se apoyan los accesorios con esa cara (ui/accessories.tsx). */
  anchors: (mood: MascotMood) => MascotAnchors;
  /**
   * Lo que dice, por momento. Frases cortas: nunca se ríen de quien juega ni lo apuran (ver las no-metas de
   * docs/DISEÑO.md), y ninguna dice algo que no esté también dicho en la pantalla. Español neutro, tuteo y sin
   * adjetivos con género.
   */
  lines: Record<LineCategory, string[]>;
}
