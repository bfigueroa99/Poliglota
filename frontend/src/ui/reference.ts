// La hoja de referencia de un mundo (#443): para consultar o imprimir, de cada lección solo lo que se busca con la
// mirada (los bloques de código, las viñetas con un comando o una tecla y los consejos `>`), sacado de la misma
// lección. Así no hay una hoja aparte que mantener: si la lección cambia, la hoja cambia con ella.

import type { Level } from '../core/types';
import { parseBlocks } from './Markdown';

export type ReferenceItem =
  | { kind: 'code'; lang: string; code: string }
  /** Las viñetas de una lista que nombran código (`` `:w` ``) o teclas (`[[h]]`): en Vim y mecanografía, ahí están los comandos. */
  | { kind: 'list'; items: string[] }
  | { kind: 'tip'; text: string };

export interface ReferenceEntry {
  id: string;
  title: string;
  /** Lo de la lección que entra en la hoja, en su orden. Vacío si la lección no trae nada de eso. */
  items: ReferenceItem[];
}

const NAMES_CODE = /`[^`]+`|\[\[.+?\]\]/;

/** Una línea de código más larga que esto no cabe en una columna de la hoja impresa: ese nivel va a todo el ancho. */
export const WIDE_CODE_LINE = 44;

export function referenceSheet(levels: ReadonlyArray<Pick<Level, 'id' | 'title' | 'lesson'>>): ReferenceEntry[] {
  return levels.map((l) => ({
    id: l.id,
    title: l.title,
    items: parseBlocks(l.lesson).flatMap((b): ReferenceItem[] => {
      if (b.kind === 'code') return [{ kind: 'code', lang: b.lang, code: b.code }];
      if (b.kind === 'tip') return [{ kind: 'tip', text: b.text }];
      if (b.kind === 'ul') {
        const items = b.items.filter((it) => NAMES_CODE.test(it));
        return items.length > 0 ? [{ kind: 'list', items }] : [];
      }
      return [];
    }),
  }));
}

/** Si el nivel trae una línea de código que no cabe en media hoja. */
export const hasWideCode = (entry: ReferenceEntry) =>
  entry.items.some((it) => it.kind === 'code' && it.code.split('\n').some((line) => line.length > WIDE_CODE_LINE));
