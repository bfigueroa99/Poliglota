// Las doce mascotas, por id: cada una con su dibujo, sus colores y su banco de frases. Prisma es la de por defecto y
// Cursi, la de por defecto hasta que llegó Prisma, está abierta para todos; las demás se abren con su logro
// (core/cosmetics.ts).

import type { MascotId } from '../../core/cosmetics';
import { AXO } from './axo';
import { BICHI } from './bichi';
import { CURSI } from './cursi';
import { MICHI } from './michi';
import { MOKA } from './moka';
import { PATITO } from './patito';
import { PRISMA } from './prisma';
import { PULPI } from './pulpi';
import { RULO } from './rulo';
import { SEMI } from './semi';
import { TERMI } from './termi';
import { TILDE } from './tilde';
import type { MascotDef } from './types';

export const MASCOT_DEFS: Record<MascotId, MascotDef> = {
  prisma: PRISMA,
  cursi: CURSI,
  termi: TERMI,
  tilde: TILDE,
  patito: PATITO,
  bichi: BICHI,
  michi: MICHI,
  rulo: RULO,
  pulpi: PULPI,
  moka: MOKA,
  axo: AXO,
  semi: SEMI,
};
