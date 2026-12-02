// Lo que el jugador puede ponerse: temas y mascotas, cómo se abre cada uno y qué tiene puesto. Funciones puras
// sobre el progreso; el catálogo no guarda nada, lo que se tiene sale de logros y compras.

import type { ShopItemId } from './coins';
import type { Progress } from './game';
import { medalGrade } from './medals';
import type { TrackLike } from './types';

export type ThemeId = 'cristal' | 'papel' | 'holograma' | 'mision';
export type MascotId = 'cursi' | 'termi' | 'tilde' | 'patito' | 'bichi' | 'michi' | 'rulo';

/** Cómo se abre algo: ya viene dado, se gana con un logro o se compra en la tienda. */
export type Unlock = { by: 'default' } | { by: 'achievement'; id: string } | { by: 'shop'; item: ShopItemId };

// Cristal es el de entrada (el que elige el dueño para la identidad de la app); Papel, el de entrada hasta entonces,
// sigue abierto para todos: quien lo tenía puesto lo conserva.
export const THEMES: { id: ThemeId; name: string; unlock: Unlock }[] = [
  { id: 'cristal', name: 'Cristal', unlock: { by: 'default' } },
  { id: 'papel', name: 'Papel', unlock: { by: 'default' } },
  { id: 'holograma', name: 'Holograma', unlock: { by: 'shop', item: 'holograma' } },
  { id: 'mision', name: 'Misión espacial', unlock: { by: 'achievement', id: 'mundo' } },
];

export const MASCOTS: { id: MascotId; name: string; unlock: Unlock }[] = [
  { id: 'cursi', name: 'Cursi', unlock: { by: 'default' } },
  { id: 'termi', name: 'Termi', unlock: { by: 'achievement', id: 'termi' } },
  { id: 'tilde', name: 'Tilde', unlock: { by: 'achievement', id: 'tilde' } },
  { id: 'patito', name: 'Patito', unlock: { by: 'achievement', id: 'patito' } },
  { id: 'bichi', name: 'Bichi', unlock: { by: 'achievement', id: 'bichi' } },
  { id: 'michi', name: 'Michi', unlock: { by: 'achievement', id: 'michi' } },
  // Rulo, el caracol: se gana con constancia (siete días seguidos), no con una parte de la app.
  { id: 'rulo', name: 'Rulo', unlock: { by: 'achievement', id: 'racha-7' } },
];

/** Lo que el jugador tiene puesto. `medal` es el id de una pista con medalla, o `null`. */
export interface Look {
  theme: ThemeId;
  mascot: MascotId;
  medal: string | null;
  /**
   * Cuándo se eligió (fecha ISO): al fusionar dos dispositivos gana la elección más nueva (`mergeProgress`). Falta en
   * un look guardado antes de anotarla, que pierde contra cualquiera que la tenga.
   */
  at?: string;
}

export const DEFAULT_LOOK: Look = { theme: 'cristal', mascot: 'cursi', medal: null };

export function owns(p: Progress, unlock: Unlock): boolean {
  switch (unlock.by) {
    case 'default':
      return true;
    case 'achievement':
      return unlock.id in p.achievements;
    case 'shop':
      return unlock.item in (p.purchases ?? {});
  }
}

const themeOwned = (p: Progress, id: ThemeId) => THEMES.some((t) => t.id === id && owns(p, t.unlock));
const mascotOwned = (p: Progress, id: MascotId) => MASCOTS.some((m) => m.id === id && owns(p, m.unlock));

function medalOwned(p: Progress, id: string | null, tracks: TrackLike[]): id is string {
  if (id === null) return false;
  const track = tracks.find((t) => t.id === id);
  return track !== undefined && medalGrade(p, track) !== null;
}

/** El look vigente: lo guardado que ya no se tiene (o una medalla sin grado) vuelve a lo de por defecto. */
export function currentLook(p: Progress, tracks: TrackLike[]): Look {
  const saved = p.look ?? DEFAULT_LOOK;
  return {
    theme: themeOwned(p, saved.theme) ? saved.theme : DEFAULT_LOOK.theme,
    mascot: mascotOwned(p, saved.mascot) ? saved.mascot : DEFAULT_LOOK.mascot,
    medal: medalOwned(p, saved.medal, tracks) ? saved.medal : null,
  };
}

/** Cambia el look y anota cuándo (`now`); de lo pedido, lo que no se tiene se ignora. */
export function setLook(p: Progress, patch: Partial<Omit<Look, 'at'>>, tracks: TrackLike[], now: Date): Progress {
  const worn = currentLook(p, tracks);
  const next: Look = {
    theme: patch.theme !== undefined && themeOwned(p, patch.theme) ? patch.theme : worn.theme,
    mascot: patch.mascot !== undefined && mascotOwned(p, patch.mascot) ? patch.mascot : worn.mascot,
    medal: patch.medal === undefined ? worn.medal : patch.medal === null || medalOwned(p, patch.medal, tracks) ? patch.medal : worn.medal,
    at: now.toISOString(),
  };
  return { ...p, look: next };
}
