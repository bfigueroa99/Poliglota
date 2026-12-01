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
