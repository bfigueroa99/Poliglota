// Las reglas del Banco de pruebas, sin pantalla: las estrellas de una kata resuelta y lo que se recuerda en este
// navegador (en qué lenguajes la resolviste). Las estrellas premian llegar con pruebas propias antes de enviar, como
// la tasa de aceptación de los sitios de práctica: «Probar» con los ejemplos no cuenta; cada «Enviar» que falla, sí.

import type { PuzzleResult } from '../types';
import type { Lang } from '../codigo/run';
import { plural } from '../../ui/plural';

export interface Attempt {
  /** Envíos que fallaron una prueba (o la grande por lenta). Un error de sintaxis o una función que no está no cuentan. */
  failed: number;
  /** Se vieron las soluciones antes de resolverla. */
  revealed: boolean;
}

/** 3 a la primera; 2 con uno o dos envíos fallidos; 1 con más, o si se vieron las soluciones antes. */
export function kataResult(a: Attempt): PuzzleResult {
  if (a.revealed) return { stars: 1, detail: 'con las soluciones a la vista' };
  if (a.failed === 0) return { stars: 3, detail: 'a la primera: ningún envío falló' };
  return { stars: a.failed <= 2 ? 2 : 1, detail: `con ${plural(a.failed, 'envío fallido', 'envíos fallidos')}` };
}

export const LANG_NAMES: Record<Lang, string> = { javascript: 'JavaScript', typescript: 'TypeScript', python: 'Python' };
export const LANGS: readonly Lang[] = ['javascript', 'typescript', 'python'];

const LANGS_KEY = 'poliglota.banco.langs';

/**
 * En qué lenguajes se resolvió cada kata, en este navegador. Es una comodidad (como las teclas débiles): el progreso
 * guarda solo las estrellas, y así no cambia el contrato con el servidor.
 */
export function solvedLangs(kataId: string): Lang[] {
  try {
    const all = JSON.parse(window.localStorage.getItem(LANGS_KEY) ?? '{}') as Record<string, unknown>;
    const list = all[kataId];
    return Array.isArray(list) ? LANGS.filter((l) => list.includes(l)) : [];
  } catch {
    return [];
  }
}

export function rememberLang(kataId: string, lang: Lang): Lang[] {
  const next = LANGS.filter((l) => l === lang || solvedLangs(kataId).includes(l));
  try {
    const all = JSON.parse(window.localStorage.getItem(LANGS_KEY) ?? '{}') as Record<string, unknown>;
    window.localStorage.setItem(LANGS_KEY, JSON.stringify({ ...all, [kataId]: next }));
  } catch {
    // Sin almacenamiento (navegación privada): se recuerda mientras la página esté abierta.
  }
  return next;
}

export type SubmissionOutcome = 'accepted' | 'wrong' | 'slow' | 'error' | 'missing';

/** Un envío (no un «Probar»): cuándo, en qué lenguaje y cómo salió. */
export interface Submission {
  at: number;
  lang: Lang;
  outcome: SubmissionOutcome;
  /** Solo en una respuesta equivocada: cuántas pruebas pasaron, de cuántas. */
  passed?: number;
  total?: number;
}

export const OUTCOME_NAMES: Record<SubmissionOutcome, string> = {
  accepted: 'Aceptada',
  wrong: 'Respuesta equivocada',
  slow: 'Tiempo límite',
  error: 'Error',
  missing: 'Falta la función',
};

const SUBMISSIONS_KEY = 'poliglota.banco.envios';
/** Los últimos envíos de cada kata que se guardan: alcanza para ver el camino sin llenar el almacenamiento. */
export const SUBMISSIONS_KEPT = 20;

function isSubmission(v: unknown): v is Submission {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  return typeof s.at === 'number' && LANGS.includes(s.lang as Lang) && typeof s.outcome === 'string' && s.outcome in OUTCOME_NAMES;
}

function allSubmissions(): Record<string, unknown> {
  try {
    const all: unknown = JSON.parse(window.localStorage.getItem(SUBMISSIONS_KEY) ?? '{}');
    return typeof all === 'object' && all !== null ? (all as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/**
 * Los envíos de una kata en este navegador, del más nuevo al más viejo. Como los lenguajes resueltos, es una
 * comodidad local: no viaja al servidor ni cambia las estrellas.
 */
export function submissionsOf(kataId: string): Submission[] {
  const list = allSubmissions()[kataId];
  return Array.isArray(list) ? list.filter(isSubmission).slice(0, SUBMISSIONS_KEPT) : [];
}

export function rememberSubmission(kataId: string, submission: Submission): Submission[] {
  const next = [submission, ...submissionsOf(kataId)].slice(0, SUBMISSIONS_KEPT);
  try {
    window.localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify({ ...allSubmissions(), [kataId]: next }));
  } catch {
    // Sin almacenamiento: el historial dura lo que dure la página.
  }
  return next;
}
