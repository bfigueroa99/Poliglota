// Una tarea por enlace (#414): un título corto y una lista de niveles que viajan en el hash
// (`#tarea-python/hola,python/bucles--Bucles para el lunes`), sin servidor ni datos de nadie. Quien la abre ve su propio
// avance en esos niveles. Lo que trae el enlace lo escribió cualquiera: se lee como dato, se limpia y se acota.

import { allLevels, isUnlocked, levelKey, type Progress } from './game';
import type { TrackLike } from './types';

/** Los niveles que lleva una tarea como mucho: los de más se ignoran. */
export const ASSIGNMENT_MAX_LEVELS = 20;
/** El largo del título, en caracteres: uno más largo se corta con «…». */
export const ASSIGNMENT_TITLE_MAX = 60;

export interface AssignmentRef {
  trackId: string;
  levelId: string;
}

export interface Assignment {
  /** Vacío si el enlace no trae título. */
  title: string;
  levels: AssignmentRef[];
}

// Los ids de pistas y niveles son kebab-case, sin `--` (content/validate.ts): por eso el primer `--` separa la lista del
// título, y el título puede llevar lo que sea.
const ID = '[a-z0-9]+(?:-[a-z0-9]+)*';
const REF = new RegExp(`^(${ID})/(${ID})$`);

// Lo que no se ve o da vuelta el texto: los de control (saltos de línea incluidos) y las marcas de dirección, que harían
// que el título se lea al revés o se mezcle con lo que sigue. Valen por un espacio.
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
// Los de ancho cero (espacio, no-unión, unión de palabras, BOM) y el guion blando: escondidos dentro de una palabra, la
// hacen parecer otra. Se quitan sin dejar espacio. El de unión (U+200D) se queda: va dentro de los emoji compuestos
// (👩‍💻), y suelto no esconde nada que estos no escondan.
const ZERO_WIDTH = /[\u00ad\u200b\u200c\u2060\ufeff]/g;

/** Los caracteres como los ve una persona: una bandera o un emoji compuesto cuentan uno y no se parten al cortar. */
function graphemes(text: string): string[] {
  if (typeof Intl.Segmenter === 'function') return [...new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(text)].map((s) => s.segment);
  return [...text];
}

/** El título como se muestra: sin caracteres invisibles, con los espacios juntos y cortado en ASSIGNMENT_TITLE_MAX. */
export function cleanTitle(raw: string): string {
  const text = raw.replace(ZERO_WIDTH, '').replace(CONTROL, ' ').replace(/\s+/g, ' ').trim();
  const chars = graphemes(text);
  if (chars.length <= ASSIGNMENT_TITLE_MAX) return text;
  return `${chars.slice(0, ASSIGNMENT_TITLE_MAX - 1).join('').trimEnd()}…`;
}

/** Lee lo que sigue a `tarea-` en el hash, ya decodificado. Nunca falla: lo que no entiende lo deja fuera. */
export function parseAssignment(text: string): Assignment {
  const sep = text.indexOf('--');
  const list = sep >= 0 ? text.slice(0, sep) : text;
  const title = sep >= 0 ? cleanTitle(text.slice(sep + 2)) : '';
  const levels: AssignmentRef[] = [];
  const seen = new Set<string>();
  for (const part of list.split(',')) {
    if (levels.length >= ASSIGNMENT_MAX_LEVELS) break;
    const m = REF.exec(part);
    if (!m || seen.has(part)) continue;
    seen.add(part);
    levels.push({ trackId: m[1], levelId: m[2] });
  }
  return { title, levels };
}

/** El hash de una tarea. El título va codificado: un `#`, un `%` o un espacio no cortan la dirección. */
export function assignmentHash(a: Assignment): string {
  const list = a.levels
    .slice(0, ASSIGNMENT_MAX_LEVELS)
    .map((l) => `${l.trackId}/${l.levelId}`)
    .join(',');
  const title = cleanTitle(a.title);
  return title ? `#tarea-${list}--${encodeURIComponent(title)}` : `#tarea-${list}`;
}

/**
 * Un nivel de la tarea para quien la abre. `missing`: la pista o el nivel ya no están (se renombró o el enlace venía
 * mal). `done`: lo jugó. `skipped`: lo dio por sabido con la prueba, sin jugarlo, así que para la tarea falta.
 */
export interface AssignmentItem {
  ref: AssignmentRef;
  state: 'missing' | 'locked' | 'open' | 'skipped' | 'done';
  trackName?: string;
  levelTitle?: string;
  stars: number;
  /** Bloqueado: el nivel de antes en su pista, el que hay que terminar para abrirlo. */
  previousTitle?: string;
}

export interface AssignmentStatus {
  items: AssignmentItem[];
  /** Los niveles que existen, y de ellos los jugados con sus estrellas. */
  total: number;
  done: number;
  stars: number;
  /** El primero que falta y se puede jugar ya. */
  next?: AssignmentRef;
  /** Sin `next`: el primero que falta, bloqueado. */
  blocked?: AssignmentRef;
  /** Todos los que existen, jugados (y hay al menos uno). */
  finished: boolean;
}

export function assignmentStatus(p: Progress, tracks: readonly (TrackLike & { name: string })[], a: Assignment): AssignmentStatus {
  const items = a.levels.map((ref): AssignmentItem => {
    const track = tracks.find((t) => t.id === ref.trackId);
    const levels = track ? allLevels(track) : [];
    const i = levels.findIndex((l) => l.id === ref.levelId);
    if (!track || i < 0) return { ref, state: 'missing', stars: 0 };
    const rec = p.levels[levelKey(track.id, ref.levelId)];
    const base = { ref, trackName: track.name, levelTitle: levels[i].title };
    if (rec && !rec.skipped) return { ...base, state: 'done', stars: rec.stars };
    if (rec) return { ...base, state: 'skipped', stars: 0 };
    if (isUnlocked(p, track, ref.levelId)) return { ...base, state: 'open', stars: 0 };
    return { ...base, state: 'locked', stars: 0, previousTitle: levels[i - 1]?.title };
  });
  const present = items.filter((i) => i.state !== 'missing');
  const played = present.filter((i) => i.state === 'done');
  const pending = present.filter((i) => i.state !== 'done');
  const next = pending.find((i) => i.state !== 'locked')?.ref;
  return {
    items,
    total: present.length,
    done: played.length,
    stars: played.reduce((sum, i) => sum + i.stars, 0),
    next,
    blocked: next ? undefined : pending[0]?.ref,
    finished: present.length > 0 && pending.length === 0,
  };
}

/** El texto para copiar al terminarla: el título, cuántos y las estrellas. Sin nombre de nadie. */
export function assignmentSummary(title: string, s: Pick<AssignmentStatus, 'done' | 'total' | 'stars'>): string {
  const head = title ? `Tarea «${title}»` : 'Tarea';
  return `${head}: ${s.done} de ${s.total}, ${s.stars} ${s.stars === 1 ? 'estrella' : 'estrellas'}`;
}
