// Las monedas: no son un saldo guardado, se calculan. Lo ganado sale del progreso y lo gastado, de las compras
// guardadas. El servidor (Python) usa los mismos casos de `economia.json` para comprobar que su cálculo coincide.

import { allLevels, levelKey, type Progress } from './game';
import { gradeCount, medalGrades } from './medals';
import type { TrackLike } from './types';

export type ShopItemId = 'lentes' | 'bufanda' | 'gorro' | 'corona';

/**
 * Los precios, del lado del navegador. El servidor tiene los suyos (`SHOP_ITEMS` en backend/progress/validation.py):
 * la prueba compartida (backend/progress/tests/fixtures/catalogo.json, que corren las dos suites) ata los dos lados, así
 * que un precio se cambia en los dos. Qué accesorio abre cada artículo lo dice `ACCESSORIES` (core/cosmetics.ts). Cada
 * uno vale un par de días de misiones; la corona, la más cara.
 */
export const SHOP_ITEMS: Record<ShopItemId, { name: string; price: number }> = {
  lentes: { name: 'Lentes redondos', price: 40 },
  bufanda: { name: 'Bufanda', price: 50 },
  gorro: { name: 'Gorro de lana', price: 60 },
  corona: { name: 'Corona', price: 120 },
};

/**
 * Lo que se vendió y ya no está: el tema Holograma (quedó solo Atlas). Su compra guardada se conserva, pero no cuenta
 * como gastada (quien lo compró recupera sus monedas) y no se puede volver a comprar. Igual en el servidor
 * (`RETIRED_SHOP_ITEMS`).
 */
export const RETIRED_SHOP_ITEMS = ['holograma'] as const;

export const COINS_PER_QUEST = 5;
export const COINS_PER_GRADE = 10;

/** Lo ganado: 1 por estrella de nivel jugado (no saltado) y de puzzle, 5 por misión cumplida, 10 por grado de medalla. */
export function coinsEarned(p: Progress, tracks: TrackLike[]): number {
  let stars = 0;
  for (const t of tracks) {
    for (const l of allLevels(t)) {
      const rec = p.levels[levelKey(t.id, l.id)];
      if (rec && !rec.skipped) stars += rec.stars;
    }
  }
  for (const pz of Object.values(p.puzzles ?? {})) stars += pz.stars;
  const quests = Object.values(p.monthly ?? {}).reduce((sum, m) => sum + m.quests, 0);
  const grades = Object.values(medalGrades(p, tracks)).reduce((sum, g) => sum + gradeCount(g), 0);
  return stars + quests * COINS_PER_QUEST + grades * COINS_PER_GRADE;
}

/** Lo gastado: la suma de lo que costó cada compra cuando se hizo, sin lo que ya no se vende (`RETIRED_SHOP_ITEMS`). */
export function coinsSpent(p: Progress): number {
  return Object.entries(p.purchases ?? {}).reduce((sum, [item, c]) => sum + (item in SHOP_ITEMS ? (c?.price ?? 0) : 0), 0);
}

/** Lo que se puede gastar. Nunca es negativo: si lo ganado bajó de lo gastado, queda en 0 y lo comprado sigue. */
export function coinBalance(p: Progress, tracks: TrackLike[]): number {
  return Math.max(0, coinsEarned(p, tracks) - coinsSpent(p));
}

/** Compra un artículo; `null` si ya es tuyo o no alcanza. */
export function buy(p: Progress, item: ShopItemId, tracks: TrackLike[], now: Date): Progress | null {
  if (p.purchases?.[item]) return null;
  const { price } = SHOP_ITEMS[item];
  if (coinBalance(p, tracks) < price) return null;
  return { ...p, purchases: { ...p.purchases, [item]: { at: now.toISOString(), price } } };
}
