// Las mascotas, por id. Una que todavía no tiene su dibujo ni su voz (Tilde, Patito, Bichi y Michi, que llegan en la
// Tarea 13 del plan de personalización) apunta a Cursi, la de por defecto: si alguien la tuviera puesta, vería a Cursi
// entera, con su nombre y sus frases, y no un dibujo de Cursi que se presenta con otro nombre.

import type { MascotId } from '../../core/cosmetics';
import { CURSI } from './cursi';
import { TERMI } from './termi';
import type { MascotDef } from './types';

export const MASCOT_DEFS: Record<MascotId, MascotDef> = {
  cursi: CURSI,
  termi: TERMI,
  tilde: CURSI,
  patito: CURSI,
  bichi: CURSI,
  michi: CURSI,
};
