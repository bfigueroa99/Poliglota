// Todas las pistas, en el orden en que aparecen en el inicio. Sumar un lenguaje: un archivo nuevo aquí al lado
// (ver `docs/CONTENIDO.md`) y una línea en esta lista.

import type { Track } from '../core/types';
import { vim } from './vim';
import { rust } from './rust';
import { python } from './python';
import { javascript } from './javascript';
import { typescript } from './typescript';
import { go } from './go';
import { c } from './c';
import { sql } from './sql';
import { bash } from './bash';
import { ia } from './ia';
import { mecanografia } from './mecanografia';

export const TRACKS: Track[] = [vim, mecanografia, rust, python, javascript, typescript, go, c, sql, bash, ia].filter((t) => t.worlds.length > 0);

export function findTrack(id: string): Track | undefined {
  return TRACKS.find((t) => t.id === id);
}
