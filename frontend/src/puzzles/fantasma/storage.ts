// La mejor carrera de cada texto, el fantasma de la próxima vez. Por dispositivo, en su propia clave de
// localStorage y fuera del progreso, como las teclas débiles (core/storage.ts): depende del teclado de cada uno y
// así no toca el contrato con el backend. Si no hay almacenamiento (modo privado, vista previa), se juega igual
// contra el rival fijo.

const KEY = 'poliglota:fantasmas:v1';

/** Tope de largo de una carrera guardada: el máximo de un texto de mecanografía (content/validate.ts). */
export const MAX_GHOST_CHARS = 400;
/** Una carrera de más de esto (media hora) no es una carrera: alguien dejó la pestaña abierta. */
export const MAX_GHOST_MS = 30 * 60 * 1000;

/** Por id de puzzle, los tiempos de cada tecla correcta, en ms enteros desde la primera tecla. */
export type GhostStore = Record<string, number[]>;

const isTime = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= MAX_GHOST_MS;

/** Unos tiempos que se pueden reproducir: enteros, en orden, con un largo razonable y una llegada después de largar. */
export function validTimes(x: unknown): x is number[] {
  if (!Array.isArray(x) || x.length === 0 || x.length > MAX_GHOST_CHARS) return false;
  for (let i = 0; i < x.length; i++) {
    if (!isTime(x[i]) || (i > 0 && x[i] < x[i - 1])) return false;
  }
  return x.length === 1 || x[x.length - 1] > 0;
}

/** Lee lo guardado. Tolerante: lo que no entiende (otra forma, tiempos rotos) lo descarta, carrera por carrera. */
export function parseGhosts(raw: string | null): GhostStore {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  const out: GhostStore = {};
  for (const [id, times] of Object.entries(data as Record<string, unknown>)) {
    if (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) && validTimes(times)) out[id] = times;
  }
  return out;
}

function readAll(): GhostStore {
  try {
    return parseGhosts(localStorage.getItem(KEY));
  } catch {
    return {};
  }
}

/**
 * La mejor carrera guardada de un puzzle, si sirve para su texto: un texto que cambió de largo deja su fantasma
 * viejo sin efecto (llegaría antes o nunca).
 */
export function loadGhost(puzzleId: string, length: number): number[] | null {
  const times = readAll()[puzzleId];
  return times && times.length === length ? times : null;
}

/** Si una carrera mejora a la guardada: no hay otra, o llega antes. */
export function improves(times: readonly number[], best: readonly number[] | null): boolean {
  if (!validTimes(times)) return false;
  return best === null || best.length !== times.length || times[times.length - 1] < best[best.length - 1];
}

/**
 * Guarda la carrera como el nuevo fantasma, solo si mejoró el tiempo. Devuelve si quedó guardada (sin
 * almacenamiento, no queda, pero el juego sigue).
 */
export function saveGhostIfBetter(puzzleId: string, times: readonly number[]): boolean {
  const all = readAll();
  if (!improves(times, all[puzzleId] ?? null)) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...all, [puzzleId]: [...times] }));
    return true;
  } catch {
    return false;
  }
}
