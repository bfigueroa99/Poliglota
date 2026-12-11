import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buy, COINS_PER_QUEST, coinBalance, coinsEarned, coinsSpent, RETIRED_SHOP_ITEMS } from './coins';
import { adoptSaved, applyOutcome, emptyProgress, mergeProgress, type LevelOutcome, type Progress } from './game';
import { medalGrades } from './medals';
import type { TrackLike } from './types';

// Los mismos casos los usa el backend (Python) para comprobar que su cálculo coincide con este.
const CASES: { name: string; progress: Progress; tracks: TrackLike[]; earned: number; grades: Record<string, string> }[] = JSON.parse(
  readFileSync(resolve(__dirname, '../../../backend/progress/tests/fixtures/economia.json'), 'utf8'),
);

const NOW = new Date('2026-12-01T10:00:00Z');
const TRACKS: TrackLike[] = [{ id: 't', worlds: [{ levels: [{ id: 'n1', title: 'N1' }, { id: 'jefe', title: 'J', boss: true }] }] }];
// Ganadas sin medallas: las misiones de un mes valen 5 cada una.
const withEarned = (coins: number): Progress => ({ ...emptyProgress(), monthly: { '2026-11': { quests: coins / 5 } } });
const bought = (at: string): Progress => ({ ...emptyProgress(), purchases: { corona: { at, price: 120 } } });

describe('monedas ganadas', () => {
  it.each(CASES)('$name: monedas y medallas', ({ progress, tracks, earned, grades }) => {
    expect(coinsEarned(progress, tracks)).toBe(earned);
    expect(medalGrades(progress, tracks)).toEqual(grades);
  });
});

describe('tienda', () => {
  it('comprar descuenta el precio y no se compra dos veces', () => {
    const p = buy(withEarned(130), 'corona', TRACKS, NOW)!;
    expect(p.purchases).toEqual({ corona: { at: NOW.toISOString(), price: 120 } });
    expect(coinsSpent(p)).toBe(120);
    expect(coinBalance(p, TRACKS)).toBe(10);
    expect(buy(p, 'corona', TRACKS, NOW)).toBeNull();
    expect(buy(withEarned(115), 'corona', TRACKS, NOW)).toBeNull();
  });

  it('con justo el precio alcanza', () => {
    expect(buy(withEarned(120), 'corona', TRACKS, NOW)).not.toBeNull();
  });

  it('si lo ganado baja de lo gastado, el saldo es 0 y lo comprado sigue', () => {
    const p = { ...withEarned(10), purchases: { corona: { at: 'x', price: 120 } } };
    expect(coinBalance(p, TRACKS)).toBe(0);
    expect(p.purchases.corona).toBeDefined();
  });

  it('lo que ya no se vende (el tema Holograma) devuelve sus monedas, y su compra queda guardada', () => {
    // Un progreso de antes de quedar solo Atlas: el tipo ya no conoce el artículo, el JSON guardado sí.
    const old = { ...withEarned(160), purchases: { holograma: { at: 'x', price: 150 } } } as unknown as Progress;
    expect(RETIRED_SHOP_ITEMS).toContain('holograma');
    expect(coinsSpent(old)).toBe(0);
    expect(coinBalance(old, TRACKS)).toBe(160);
    const p = buy(old, 'corona', TRACKS, NOW)!;
    expect(coinsSpent(p)).toBe(120);
    expect(Object.keys(p.purchases ?? {})).toEqual(['holograma', 'corona']);
  });
});

describe('en la partida', () => {
  const outcome: LevelOutcome = { trackId: 't', levelId: 'n1', boss: false, exercises: 5, mistakes: 0, overPar: 0, underPar: 0, maxCombo: 5 };
  it('una partida dice cuántas monedas dio: las estrellas y las misiones que cumplió', () => {
    const r = applyOutcome(emptyProgress(), outcome, TRACKS, NOW);
    expect(r.stars).toBe(3);
    expect(r.newMedals).toEqual([]); // no es jefe: ninguna medalla suma
    expect(r.coins).toBe(3 + COINS_PER_QUEST * r.questsCompleted.length);
    expect(r.coins).toBe(coinsEarned(r.progress, TRACKS));
  });
});

describe('fusión', () => {
  it('al fusionar se unen las compras, con la fecha más temprana', () => {
    expect(mergeProgress(bought('2026-12-02'), bought('2026-12-01')).purchases?.corona?.at).toBe('2026-12-01');
    expect(mergeProgress(bought('2026-12-01'), bought('2026-12-02')).purchases?.corona?.at).toBe('2026-12-01');
    expect(mergeProgress(bought('2026-12-02'), emptyProgress()).purchases?.corona).toBeDefined();
    expect(mergeProgress(emptyProgress(), emptyProgress()).purchases).toBeUndefined();
  });
});

describe('lo que el servidor guardó', () => {
  // El servidor no rechaza un progreso por sus compras ni por su look: cobra lo de hoy a la compra nueva que alcanza,
  // quita la que no y pone lo de entrada en lugar de lo que no se tiene. El navegador lo adopta.
  const AT = NOW.toISOString();
  const look = (accessory: 'corona' | null, medal: string | null = null): Progress['look'] => ({ theme: 'atlas', mascot: 'peuco', medal, accessory });
  const sent: Progress = { ...bought(AT), xp: 40, look: look('corona') };

  it('una compra que el servidor no guardó se quita, con el accesorio que abría', () => {
    const p = adoptSaved(sent, sent, { ...emptyProgress(), xp: 40, look: look(null) });
    expect('purchases' in p).toBe(false);
    expect(p.look).toEqual(look(null));
    expect(coinsSpent(p)).toBe(0);
  });

  it('una compra cobrada a otro precio queda con el precio del servidor', () => {
    const saved = { ...sent, purchases: { corona: { at: AT, price: 200 } } };
    expect(adoptSaved(sent, sent, saved).purchases).toEqual({ corona: { at: AT, price: 200 } });
  });

  it('si el servidor guardó lo mismo, no cambia nada (el mismo objeto)', () => {
    expect(adoptSaved(sent, sent, structuredClone(sent))).toBe(sent);
  });

  it('lo que cambió aquí mientras se guardaba no se pisa: se sube después', () => {
    // Mientras tanto se eligió otra medalla y se jugó: el look y la XP de ahora quedan.
    const now: Progress = { ...sent, xp: 90, look: look('corona', 'vim') };
    const p = adoptSaved(now, sent, { ...emptyProgress(), xp: 40, look: look(null) });
    expect(p.look).toEqual(look('corona', 'vim'));
    expect(p.xp).toBe(90);
    expect('purchases' in p).toBe(false);
    // Una compra que aquí ya es otra (la fusión con otro dispositivo trajo otra fecha) tampoco se toca.
    const merged: Progress = { ...sent, purchases: { corona: { at: '2026-11-01T10:00:00.000Z', price: 120 } } };
    expect(adoptSaved(merged, sent, { ...emptyProgress(), look: look(null) }).purchases).toEqual(merged.purchases);
  });
});
