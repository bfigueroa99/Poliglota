// Las reglas del Misterio SQL: cuándo un nombre es el de la respuesta y cuántas estrellas da cerrar el caso.

import { plural } from '../../ui/plural';
import type { PuzzleResult } from '../types';

/** Sin mayúsculas, tildes ni espacios de más: «elena  TORRES» acusa a Elena Torres. */
export const normalizeName = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

export const sameName = (given: string, answer: string) => normalizeName(given) === normalizeName(answer);

/**
 * Solo una parte del nombre de la respuesta («Elena», «torres»): se pide el nombre completo sin contarlo como acusación,
 * para no castigar a quien sí lo encontró. Un nombre que no es parte de la respuesta no entra aquí.
 */
export function partOfName(given: string, answer: string): boolean {
  const words = normalizeName(given).split(' ').filter(Boolean);
  const full = normalizeName(answer).split(' ');
  return words.length > 0 && words.length < full.length && words.every((w) => full.includes(w));
}

/** Consultar no cuesta nada; cada acusación equivocada quita una estrella (nunca menos de una). */
export function misterioResult(wrong: number): PuzzleResult {
  const stars = wrong === 0 ? 3 : wrong === 1 ? 2 : 1;
  return { stars, detail: wrong === 0 ? 'acusaste a la primera' : plural(wrong, 'acusación equivocada', 'acusaciones equivocadas') };
}
