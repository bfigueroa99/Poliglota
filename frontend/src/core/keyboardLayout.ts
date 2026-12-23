// La distribución del teclado de la mecanografía (#238): Latinoamérica o España. Quien escribe en un teclado de
// España veía en la pantalla otra tecla y otro dedo para la tilde, la ç, el ¡, la @ y las llaves. Viaja con el
// progreso, como los ajustes de lectura: el teclado físico de un jugador es casi siempre el mismo en todos sus
// dispositivos. Puro y con tests; las teclas de cada distribución están en ui/Keyboard.tsx.

import { isInstant } from './history';

export const KEYBOARD_LAYOUTS = ['latam', 'es'] as const;
export type KeyboardLayout = (typeof KEYBOARD_LAYOUTS)[number];

/** Cómo se llama cada una en la pantalla. */
export const LAYOUT_NAME: Record<KeyboardLayout, string> = {
  latam: 'Latinoamérica',
  es: 'España',
};

export interface KeyboardChoice {
  layout: KeyboardLayout;
  /** Cuándo se eligió (ISO): al fusionar dos dispositivos gana la elección más nueva, como en el look. */
  at: string;
}

/** La de entrada, la de antes de este ajuste: el progreso no la guarda hasta que se elige otra. */
export const DEFAULT_LAYOUT: KeyboardLayout = 'latam';

export const isKeyboardLayout = (x: unknown): x is KeyboardLayout => (KEYBOARD_LAYOUTS as readonly unknown[]).includes(x);

/** Lo guardado, si tiene la forma que pide el servidor; si no, `null` (se lee como la de entrada). */
export function parseKeyboard(x: unknown): KeyboardChoice | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const r = x as Record<string, unknown>;
  if (Object.keys(r).some((k) => k !== 'layout' && k !== 'at')) return null;
  if (!isKeyboardLayout(r.layout) || typeof r.at !== 'string' || r.at.length > 40 || !isInstant(r.at)) return null;
  return { layout: r.layout, at: r.at };
}

/** La distribución que vale: la guardada o, si no hay, la de entrada. */
export const layoutOf = (saved: KeyboardChoice | undefined): KeyboardLayout => saved?.layout ?? DEFAULT_LAYOUT;

/** La elección, anotando cuándo. */
export const chooseLayout = (layout: KeyboardLayout, now: Date): KeyboardChoice => ({ layout, at: now.toISOString() });

/** De dos dispositivos, la elección más nueva; si tienen la misma fecha, la de `a`. */
export function newerKeyboard(a: KeyboardChoice | undefined, b: KeyboardChoice | undefined): KeyboardChoice | undefined {
  if (!a || !b) return a ?? b;
  return b.at > a.at ? b : a;
}
