// La hoja de referencia de un mundo (#443): para consultar o imprimir, de cada lección solo lo que se busca con la
// mirada (los bloques de código y los consejos `>`), sacado de la misma lección. Así no hay una hoja aparte que
// mantener: si la lección cambia, la hoja cambia con ella.

import type { Level } from '../core/types';
import { parseBlocks } from './Markdown';

export type ReferenceItem = { kind: 'code'; lang: string; code: string } | { kind: 'tip'; text: string };

export interface ReferenceEntry {
  id: string;
  title: string;
  /** El código y los consejos del nivel, en el orden de la lección. Vacío si la lección no trae ninguno. */
  items: ReferenceItem[];
}

export function referenceSheet(levels: ReadonlyArray<Pick<Level, 'id' | 'title' | 'lesson'>>): ReferenceEntry[] {
  return levels.map((l) => ({
    id: l.id,
    title: l.title,
    items: parseBlocks(l.lesson).flatMap((b): ReferenceItem[] => {
      if (b.kind === 'code') return [{ kind: 'code', lang: b.lang, code: b.code }];
      if (b.kind === 'tip') return [{ kind: 'tip', text: b.text }];
      return [];
    }),
  }));
}
