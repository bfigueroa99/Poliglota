// Lo que el jugador puede ponerse: temas y mascotas, cómo se abre cada uno y qué tiene puesto. Funciones puras
// sobre el progreso; el catálogo no guarda nada, lo que se tiene sale de logros y compras.

import type { ShopItemId } from './coins';
import type { Progress } from './game';
import { medalGrade } from './medals';
import type { TrackLike } from './types';

export type ThemeId = 'cristal' | 'papel' | 'holograma' | 'mision';
export type MascotId = 'prisma' | 'cursi' | 'termi' | 'tilde' | 'patito' | 'bichi' | 'michi' | 'rulo' | 'pulpi' | 'moka' | 'axo' | 'semi';
/** Lo que la mascota puesta lleva encima (uno a la vez): se compra en la tienda y le queda a cualquiera. */
export type AccessoryId = 'lentes' | 'bufanda' | 'gorro' | 'corona';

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

// Prisma es la de entrada (la cara de la identidad Cristal); Cursi, la de entrada hasta entonces, sigue abierta para
// todos: quien la tenía puesta la conserva.
export const MASCOTS: { id: MascotId; name: string; unlock: Unlock }[] = [
  { id: 'prisma', name: 'Prisma', unlock: { by: 'default' } },
  { id: 'cursi', name: 'Cursi', unlock: { by: 'default' } },
  { id: 'termi', name: 'Termi', unlock: { by: 'achievement', id: 'termi' } },
  { id: 'tilde', name: 'Tilde', unlock: { by: 'achievement', id: 'tilde' } },
  { id: 'patito', name: 'Patito', unlock: { by: 'achievement', id: 'patito' } },
  { id: 'bichi', name: 'Bichi', unlock: { by: 'achievement', id: 'bichi' } },
  { id: 'michi', name: 'Michi', unlock: { by: 'achievement', id: 'michi' } },
  // Rulo, el caracol: se gana con constancia (siete días seguidos), no con una parte de la app.
  { id: 'rulo', name: 'Rulo', unlock: { by: 'achievement', id: 'racha-7' } },
  // Las que llegaron con Prisma, cada una con el logro que le calza: Pulpi, el pulpo políglota, con «Políglota» (cinco
  // pistas); Moka, la taza de las jornadas largas, con «Día redondo» (las tres misiones de un día); Axo, el ajolote que
  // se regenera, con «Perfeccionista» (volver a intentarlo hasta las 3 estrellas); Semi, el punto y coma que termina lo
  // que empieza, con «Manos a la obra» (el primer taller o lab).
  { id: 'pulpi', name: 'Pulpi', unlock: { by: 'achievement', id: 'poliglota' } },
  { id: 'moka', name: 'Moka', unlock: { by: 'achievement', id: 'dia-redondo' } },
  { id: 'axo', name: 'Axo', unlock: { by: 'achievement', id: 'perfeccionista' } },
  { id: 'semi', name: 'Semi', unlock: { by: 'achievement', id: 'taller' } },
];

// Los accesorios, en el orden de la vitrina: cada uno es un artículo de la tienda con su mismo id.
export const ACCESSORIES: { id: AccessoryId; name: string; unlock: Unlock }[] = [
  { id: 'lentes', name: 'Lentes redondos', unlock: { by: 'shop', item: 'lentes' } },
  { id: 'bufanda', name: 'Bufanda', unlock: { by: 'shop', item: 'bufanda' } },
  { id: 'gorro', name: 'Gorro de lana', unlock: { by: 'shop', item: 'gorro' } },
  { id: 'corona', name: 'Corona', unlock: { by: 'shop', item: 'corona' } },
];

/** Lo que el jugador tiene puesto. `medal` es el id de una pista con medalla, o `null`. */
export interface Look {
  theme: ThemeId;
  mascot: MascotId;
  medal: string | null;
  /**
   * El accesorio de la mascota, o `null`. Opcional: un look guardado antes de que hubiera accesorios no lo tiene, y se
   * lee como `null`.
   */
  accessory?: AccessoryId | null;
  /**
   * Cuándo se eligió (fecha ISO): al fusionar dos dispositivos gana la elección más nueva (`mergeProgress`). Falta en
   * un look guardado antes de anotarla, que pierde contra cualquiera que la tenga.
   */
  at?: string;
}

export const DEFAULT_LOOK: Look = { theme: 'cristal', mascot: 'prisma', medal: null, accessory: null };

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
/** Un accesorio que existe y está comprado. */
export const accessoryOwned = (p: Progress, id: AccessoryId | null | undefined): id is AccessoryId =>
  ACCESSORIES.some((a) => a.id === id && owns(p, a.unlock));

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
    accessory: accessoryOwned(p, saved.accessory) ? saved.accessory : null,
  };
}

/** Cambia el look y anota cuándo (`now`); de lo pedido, lo que no se tiene se ignora. */
export function setLook(p: Progress, patch: Partial<Omit<Look, 'at'>>, tracks: TrackLike[], now: Date): Progress {
  const worn = currentLook(p, tracks);
  const next: Look = {
    theme: patch.theme !== undefined && themeOwned(p, patch.theme) ? patch.theme : worn.theme,
    mascot: patch.mascot !== undefined && mascotOwned(p, patch.mascot) ? patch.mascot : worn.mascot,
    medal: patch.medal === undefined ? worn.medal : patch.medal === null || medalOwned(p, patch.medal, tracks) ? patch.medal : worn.medal,
    accessory:
      patch.accessory === undefined ? worn.accessory : patch.accessory === null || accessoryOwned(p, patch.accessory) ? patch.accessory : worn.accessory,
    at: now.toISOString(),
  };
  return { ...p, look: next };
}
