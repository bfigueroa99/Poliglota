// La partida a medias de un nivel (también en modo legendario), del desafío de una ronda limpia, del repaso del día, de
// repasar por adelantado, del reto del día, de la práctica (de una pista, de un mundo o el repaso rápido de un nivel)
// o de la prueba para saltar un mundo, guardada en este dispositivo para que sobreviva a recargar la página o a que el teléfono
// descarte la pestaña (#240). No es parte del progreso: no viaja al backend ni a otro dispositivo, y no cambia
// `Progress`. Hay un solo lugar: empezar a jugar otra lo reemplaza. Vence a las 24 h; la del repaso, la de repasar por
// adelantado y la del reto, además, son de su día.
//
// Se guarda lo que la partida necesita para seguir igual: qué ejercicios trae (por su clave), la cola que falta, el
// ejercicio en curso (con la ayuda o la solución ya vistas: ya costaron) y los contadores (vidas, errores, combo y lo
// que el cierre suma). Lo que se estaba escribiendo en la respuesta no: no costó nada. Lo que va de un texto de
// mecanografía, sí: sus errores ya cuentan, y empezarlo de nuevo esquivaría quedar bajo la meta.

import { parseTypingDraft, type TypingDraft } from './typing';

/** Cuántas horas dura una partida guardada. */
export const RESUME_HOURS = 24;
const RESUME_MS = RESUME_HOURS * 60 * 60 * 1000;
const KEY = 'poliglota:partida:v1';
/** Las partidas ya cerradas (sus ids, con cuándo): otra pestaña con la misma partida no la cierra otra vez. */
const DONE_KEY = 'poliglota:partidas-cerradas:v1';
const DONE_MAX = 20;
const ID = /^[a-z0-9]{8,40}$/;
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Qué se jugaba: un nivel, el modo legendario de un nivel, el desafío que ofreció la ronda limpia de un nivel, el repaso
 * del día, repasar por adelantado, el reto del día, la práctica o la prueba para saltar un mundo. */
export type SavedKind = 'level' | 'legendary' | 'challenge' | 'review' | 'ahead' | 'daily' | 'practice' | 'placement';

export interface SavedItem {
  key: string;
  /** Se mostró como «Ejercicio difícil». */
  hard?: boolean;
  /** Es de repaso, de otro nivel de la pista. */
  review?: boolean;
}

export interface SavedPlay {
  version: 1;
  /** Cuál partida es: la misma en todas las pestañas que la retoman, para que se cierre una sola vez. */
  id: string;
  /** Cuándo se guardó, en ms desde 1970: de ahí sale el vencimiento. */
  savedAt: number;
  /** Sin él, un nivel (así se guardaban antes del repaso y el reto). */
  kind?: Exclude<SavedKind, 'level'>;
  /** La pista: en la de un nivel (legendario o no), en la del desafío, en la de la práctica y en la de la prueba. */
  trackId?: string;
  /** El nivel: en la de un nivel (legendario o no), en la del desafío (el nivel que lo ofreció) y en la del repaso rápido
   * de un nivel (una práctica). */
  levelId?: string;
  /** El mundo (su índice en la pista): en la de la prueba, el que salta; en la práctica de un mundo, el que practica. */
  worldIndex?: number;
  /** El día del repaso, de repasar por adelantado o del reto (`YYYY-MM-DD`, el de `dayOf`): otro día, esa lista ya no
   * es la que toca. */
  day?: string;
  /** El título (del nivel, o «Repaso del día»), para ofrecerla en el inicio sin cargar nada. */
  title: string;
  items: SavedItem[];
  /** Los índices de `items` que faltan, en orden; el primero es el ejercicio en curso. Vacía: solo falta cerrar. */
  queue: number[];
  /** El ejercicio en curso: su índice, el número de intento, si ya se pidió ayuda o se vio la solución y, si es un texto
   * de mecanografía empezado, lo que va de él (con su reloj hasta la última tecla: al retomarlo se suma la pausa desde
   * `savedAt`). Un reto de Vim no: «Reiniciar» ya lo empieza de cero sin costo. */
  turn: { index: number; attempt: number; hint: boolean; gaveUp: boolean; typing?: TypingDraft };
  hearts: number;
  solved: number;
  mistakes: number;
  overPar: number;
  underPar: number;
  belowGoal: number;
  combo: number;
  maxCombo: number;
  /** Aciertos seguidos para devolver una vida. */
  streak: number;
  attempts: number;
  /** Cuánto se llevaba jugado, en ms: el tiempo con la pestaña cerrada no cuenta. */
  elapsedMs: number;
  costly: number[];
  firstTry: number[];
  seen: number[];
  solvedSet: number[];
  /** Solo en el reto del día, que califica cada parte al cerrar: con cuántas teclas salió cada reto de Vim (null si se
   * vio la solución), los números de cada texto y dónde se pidió ayuda. */
  vimKeys?: [number, number | null][];
  typing?: [number, { wpm: number; accuracy: number; elapsedMs: number }][];
  helped?: number[];
}

/**
 * Si el repaso guardado sigue siendo el de hoy: todos sus ejercicios vencen hoy o antes. Si el repaso se hizo en otro
 * dispositivo (la fusión con el servidor los movió de fecha), seguirlo daría XP otra vez y movería sus cajas de nuevo.
 */
export function reviewStillDue(play: SavedPlay, review: Record<string, { due: string }> | undefined, today: string): boolean {
  return play.kind === 'review' && play.day === today && play.items.every(({ key }) => (review?.[key]?.due ?? '9999-12-31') <= today);
}

/** Qué se jugaba en una partida guardada. */
export function kindOf(play: Pick<SavedPlay, 'kind'>): SavedKind {
  return play.kind ?? 'level';
}

const COUNTERS = ['hearts', 'solved', 'mistakes', 'overPar', 'underPar', 'belowGoal', 'combo', 'maxCombo', 'streak', 'attempts', 'elapsedMs'] as const;
const SETS = ['costly', 'firstTry', 'seen', 'solvedSet'] as const;

const count = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1e9;
const world = (v: unknown): v is number => count(v) && v < 1000;
const KINDS = ['legendary', 'challenge', 'review', 'ahead', 'daily', 'practice', 'placement'] as const;

/** Lee una partida guardada; null si no lo es, si no cuadra consigo misma o si ya venció. */
export function parseSavedPlay(raw: string, now: number): SavedPlay | null {
  try {
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object' || d.version !== 1) return null;
    if (typeof d.id !== 'string' || !ID.test(d.id)) return null;
    if (!Number.isSafeInteger(d.savedAt) || now - d.savedAt > RESUME_MS || d.savedAt - now > RESUME_MS) return null;
    if (d.kind !== undefined && !(KINDS as readonly unknown[]).includes(d.kind)) return null;
    // Un nivel (legendario o no) y el desafío llevan su pista y su nivel; la prueba, su pista y su mundo; la práctica, su pista y, si
    // es la de un mundo o el repaso rápido de un nivel, ese mundo o ese nivel (no los dos); el repaso, repasar por
    // adelantado y el reto, su día y nada más.
    const track = typeof d.trackId === 'string' && KEBAB.test(d.trackId);
    const level = track && typeof d.levelId === 'string' && KEBAB.test(d.levelId) && d.day === undefined && d.worldIndex === undefined;
    const where =
      d.kind === undefined || d.kind === 'legendary' || d.kind === 'challenge'
        ? level
          ? { ...(d.kind !== undefined ? { kind: d.kind as 'legendary' | 'challenge' } : {}), trackId: d.trackId as string, levelId: d.levelId as string }
          : null
        : d.kind === 'placement'
          ? track && world(d.worldIndex) && d.levelId === undefined && d.day === undefined
            ? { kind: 'placement' as const, trackId: d.trackId as string, worldIndex: d.worldIndex as number }
            : null
          : d.kind === 'practice'
            ? track && d.day === undefined && (d.worldIndex === undefined || world(d.worldIndex)) && (d.levelId === undefined || (typeof d.levelId === 'string' && KEBAB.test(d.levelId))) && (d.worldIndex === undefined || d.levelId === undefined)
              ? {
                  kind: 'practice' as const,
                  trackId: d.trackId as string,
                  ...(d.worldIndex !== undefined ? { worldIndex: d.worldIndex as number } : {}),
                  ...(d.levelId !== undefined ? { levelId: d.levelId as string } : {}),
                }
              : null
          : typeof d.day === 'string' && DAY.test(d.day) && d.trackId === undefined && d.levelId === undefined && d.worldIndex === undefined
            ? { kind: d.kind as 'review' | 'ahead' | 'daily', day: d.day as string }
            : null;
    if (!where) return null;
    if (typeof d.title !== 'string' || d.title.length === 0 || d.title.length > 200) return null;
    if (!Array.isArray(d.items) || d.items.length === 0 || d.items.length > 100) return null;
    const items: SavedItem[] = [];
    for (const it of d.items) {
      if (!it || typeof it !== 'object' || typeof it.key !== 'string' || it.key.length === 0 || it.key.length > 300) return null;
      items.push({ key: it.key, ...(it.hard === true ? { hard: true } : {}), ...(it.review === true ? { review: true } : {}) });
    }
    const n = items.length;
    const indexes = (v: unknown, max: number): number[] | null =>
      Array.isArray(v) && v.length <= max && v.every((i) => count(i) && i < n) ? (v as number[]) : null;
    // La cola puede repetir un ejercicio que volvió al final, pero no crece sin tope.
    const queue = indexes(d.queue, n * 4);
    if (!queue) return null;
    const t = d.turn;
    if (!t || typeof t !== 'object' || !count(t.index) || t.index >= n || !count(t.attempt)) return null;
    if (typeof t.hint !== 'boolean' || typeof t.gaveUp !== 'boolean') return null;
    const typing = t.typing === undefined ? undefined : parseTypingDraft(t.typing);
    if (typing === null) return null;
    if (queue.length > 0 && queue[0] !== t.index) return null;
    if (!COUNTERS.every((k) => count(d[k]))) return null;
    const sets = Object.fromEntries(SETS.map((k) => [k, indexes(d[k], n)]));
    if (SETS.some((k) => !sets[k])) return null;
    // Lo del reto del día: solo en él, y cada índice una vez.
    const daily = d.kind === 'daily' ? dailyParts(d, n) : {};
    if (!daily || (d.kind !== 'daily' && (d.vimKeys !== undefined || d.typing !== undefined || d.helped !== undefined))) return null;
    return {
      version: 1,
      id: d.id,
      savedAt: d.savedAt,
      ...where,
      title: d.title,
      items,
      queue,
      turn: { index: t.index, attempt: t.attempt, hint: t.hint, gaveUp: t.gaveUp, ...(typing ? { typing } : {}) },
      ...(Object.fromEntries(COUNTERS.map((k) => [k, d[k]])) as Pick<SavedPlay, (typeof COUNTERS)[number]>),
      ...(sets as Pick<SavedPlay, (typeof SETS)[number]>),
      ...daily,
    };
  } catch {
    return null;
  }
}

/** Lo que el reto del día guarda para calificarse al cerrar; null si algo no cuadra. */
function dailyParts(d: Record<string, unknown>, n: number): Pick<SavedPlay, 'vimKeys' | 'typing' | 'helped'> | null {
  const index = (i: unknown): i is number => count(i) && i < n;
  const unique = (xs: number[]) => new Set(xs).size === xs.length;
  const vimKeys = d.vimKeys ?? [];
  const typing = d.typing ?? [];
  const helped = d.helped ?? [];
  if (!Array.isArray(vimKeys) || vimKeys.length > n) return null;
  if (!vimKeys.every((e) => Array.isArray(e) && e.length === 2 && index(e[0]) && (e[1] === null || count(e[1])))) return null;
  if (!Array.isArray(typing) || typing.length > n) return null;
  const stats = (s: unknown) => {
    if (!s || typeof s !== 'object') return false;
    const { wpm, accuracy, elapsedMs } = s as Record<string, unknown>;
    return (
      typeof wpm === 'number' && Number.isFinite(wpm) && wpm >= 0 && wpm <= 1e4 &&
      typeof accuracy === 'number' && accuracy >= 0 && accuracy <= 1 &&
      count(elapsedMs)
    );
  };
  if (!typing.every((e) => Array.isArray(e) && e.length === 2 && index(e[0]) && stats(e[1]))) return null;
  if (!Array.isArray(helped) || helped.length > n || !helped.every(index)) return null;
  const vk = vimKeys as [number, number | null][];
  const ty = (typing as [number, { wpm: number; accuracy: number; elapsedMs: number }][]).map(
    ([i, s]) => [i, { wpm: s.wpm, accuracy: s.accuracy, elapsedMs: s.elapsedMs }] as [number, { wpm: number; accuracy: number; elapsedMs: number }],
  );
  if (!unique(vk.map(([i]) => i)) || !unique(ty.map(([i]) => i)) || !unique(helped as number[])) return null;
  return { vimKeys: vk.map(([i, k]) => [i, k]), typing: ty, helped: [...(helped as number[])] };
}

/** Un id nuevo para una partida. */
export function newPlayId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`.toLowerCase();
}

/** La partida guardada, si hay una vigente. Una vencida, rota o ya cerrada (en otra pestaña) se borra. */
export function loadSavedPlay(now: number = Date.now()): SavedPlay | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const play = parseSavedPlay(raw, now);
    if (!play || isPlayClosed(play.id, now)) {
      localStorage.removeItem(KEY);
      return null;
    }
    return play;
  } catch {
    return null;
  }
}

/** Guarda la partida, salvo que ya se haya cerrado (en esta pestaña o en otra): no vuelve a aparecer. */
export function saveSavedPlay(play: SavedPlay): void {
  try {
    if (isPlayClosed(play.id, play.savedAt)) return;
    localStorage.setItem(KEY, JSON.stringify(play));
  } catch {
    // Sin almacenamiento: se juega igual, solo que recargar la pierde.
  }
}

/** Borra la partida guardada; con `id`, solo si es esa (la de otro nivel, empezada en otra pestaña, queda). */
export function clearSavedPlay(id?: string): void {
  try {
    if (id !== undefined) {
      const raw = localStorage.getItem(KEY);
      if (!raw || JSON.parse(raw)?.id !== id) return;
    }
    localStorage.removeItem(KEY);
  } catch {
    // Sin almacenamiento: no había nada guardado.
  }
}

/** Las partidas cerradas que siguen vigentes (las de las últimas 24 h), de la más nueva a la más vieja. */
function closedPlays(now: number): { id: string; at: number }[] {
  try {
    const data = JSON.parse(localStorage.getItem(DONE_KEY) ?? '[]');
    if (!Array.isArray(data)) return [];
    return data
      .filter((d): d is { id: string; at: number } => !!d && typeof d.id === 'string' && ID.test(d.id) && Number.isSafeInteger(d.at))
      .filter((d) => now - d.at <= RESUME_MS)
      .slice(0, DONE_MAX);
  } catch {
    return [];
  }
}

/** Si esa partida ya se cerró: terminada o sin vidas, aquí o en otra pestaña. */
export function isPlayClosed(id: string, now: number = Date.now()): boolean {
  return closedPlays(now).some((d) => d.id === id);
}

/**
 * Cierra la partida: true si le toca a quien llama (nadie la había cerrado); false si otra pestaña ya la cerró, y
 * entonces no se cuenta otra vez. También borra la guardada, si es esa.
 */
export function closePlay(id: string, now: number = Date.now()): boolean {
  if (isPlayClosed(id, now)) return false;
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify([{ id, at: now }, ...closedPlays(now)].slice(0, DONE_MAX)));
    const raw = localStorage.getItem(KEY);
    if (raw && parseSavedPlay(raw, now)?.id === id) localStorage.removeItem(KEY);
  } catch {
    // Sin almacenamiento no hay otra pestaña que la haya retomado.
  }
  return true;
}

/** Si un evento `storage` (otra pestaña) cambió la partida guardada. */
export function touchesSavedPlay(e: Pick<StorageEvent, 'key'>): boolean {
  return e.key === null || e.key === KEY || e.key === DONE_KEY;
}
