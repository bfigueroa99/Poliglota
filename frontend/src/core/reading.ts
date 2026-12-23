// Los ajustes de lectura (#237): el tamaño del texto y reducir el movimiento, elegidos dentro de la app. Quien lee con
// letra grande dependía del zoom del navegador, que en el teléfono descuadra el editor Vim; quien quería menos
// animación tenía que cambiar el ajuste de todo su sistema. Viajan con el progreso, como el look: el jugador que los
// necesita los quiere en todos sus dispositivos. Puro y con tests; lo que toca la página está en ui/reading.ts.

/** El tamaño del texto: escala la letra de la raíz, y con ella todo lo que se mide en `rem`. */
export const TEXT_SIZES = ['normal', 'large', 'xlarge'] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

/** Reducir movimiento: según el sistema (`prefers-reduced-motion`), sí o no. */
export const MOTION_CHOICES = ['auto', 'reduce', 'full'] as const;
export type MotionChoice = (typeof MOTION_CHOICES)[number];

export interface Reading {
  size: TextSize;
  motion: MotionChoice;
  /** Cuándo se eligió (ISO): al fusionar dos dispositivos gana la elección más nueva, como en el look. */
  at: string;
}

/** Lo de entrada, que es lo que había antes de estos ajustes: el progreso no lo guarda hasta que se cambia algo. */
export const DEFAULT_READING: Omit<Reading, 'at'> = { size: 'normal', motion: 'auto' };

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;

export const isTextSize = (x: unknown): x is TextSize => (TEXT_SIZES as readonly unknown[]).includes(x);
export const isMotionChoice = (x: unknown): x is MotionChoice => (MOTION_CHOICES as readonly unknown[]).includes(x);

/** Lo guardado, si tiene la forma que pide el servidor; si no, `null` (se lee como lo de entrada). */
export function parseReading(x: unknown): Reading | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const r = x as Record<string, unknown>;
  if (Object.keys(r).some((k) => k !== 'size' && k !== 'motion' && k !== 'at')) return null;
  if (!isTextSize(r.size) || !isMotionChoice(r.motion) || typeof r.at !== 'string' || r.at.length > 40 || !ISO.test(r.at)) return null;
  return { size: r.size, motion: r.motion, at: r.at };
}

/** Los ajustes que valen: los guardados o, si no hay, los de entrada. */
export function readingOf(saved: Reading | undefined): Omit<Reading, 'at'> {
  return saved ? { size: saved.size, motion: saved.motion } : DEFAULT_READING;
}

/** Los ajustes con un cambio, anotando cuándo. */
export function chooseReading(saved: Reading | undefined, patch: Partial<Omit<Reading, 'at'>>, now: Date): Reading {
  return { ...readingOf(saved), ...patch, at: now.toISOString() };
}

/** De dos dispositivos, la elección más nueva; si tienen la misma fecha, la de `a`. */
export function newerReading(a: Reading | undefined, b: Reading | undefined): Reading | undefined {
  if (!a || !b) return a ?? b;
  return b.at > a.at ? b : a;
}

/** Si la app se mueve o no: «según el sistema» pregunta al sistema; «sí» y «no» mandan sobre él. */
export function reducesMotion(choice: MotionChoice, systemReduces: boolean): boolean {
  return choice === 'auto' ? systemReduces : choice === 'reduce';
}
