// Las siete mascotas, por id: cada una con su dibujo, sus colores y su banco de frases. Cursi es la de por defecto; las
// demás se abren con su logro (core/cosmetics.ts).

import type { MascotId } from '../../core/cosmetics';
import { BICHI } from './bichi';
import { CURSI } from './cursi';
import { MICHI } from './michi';
import { PATITO } from './patito';
import { RULO } from './rulo';
import { TERMI } from './termi';
import { TILDE } from './tilde';
import type { MascotDef } from './types';

export const MASCOT_DEFS: Record<MascotId, MascotDef> = {
  cursi: CURSI,
  termi: TERMI,
  tilde: TILDE,
  patito: PATITO,
  bichi: BICHI,
  michi: MICHI,
  rulo: RULO,
};
