// La mascota, por id: su dibujo, sus colores y su banco de frases. Hoy es una sola, Peuco, y viene dada para todos
// (core/cosmetics.ts).

import type { MascotId } from '../../core/cosmetics';
import { PEUCO } from './peuco';
import type { MascotDef } from './types';

export const MASCOT_DEFS: Record<MascotId, MascotDef> = {
  peuco: PEUCO,
};
