import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buy, COINS_PER_QUEST, coinBalance, coinsEarned, coinsSpent } from './coins';
import { applyOutcome, emptyProgress, mergeProgress, type LevelOutcome, type Progress } from './game';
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
const bought = (at: string): Progress => ({ ...emptyProgress(), purchases: { holograma: { at, price: 150 } } });

describe('monedas ganadas', () => {
  it.each(CASES)('$name: monedas y medallas', ({ progress, tracks, earned, grades }) => {
    expect(coinsEarned(progress, tracks)).toBe(earned);
    expect(medalGrades(progress, tracks)).toEqual(grades);
  });
});

describe('tienda', () => {
  it('comprar descuenta el precio y no se compra dos veces', () => {
    const p = buy(withEarned(160), 'holograma', TRACKS, NOW)!;
    expect(p.purchases).toEqual({ holograma: { at: NOW.toISOString(), price: 150 } });
    expect(coinsSpent(p)).toBe(150);
    expect(coinBalance(p, TRACKS)).toBe(10);
    expect(buy(p, 'holograma', TRACKS, NOW)).toBeNull();
    expect(buy(withEarned(145), 'holograma', TRACKS, NOW)).toBeNull();
  });

  it('con justo el precio alcanza', () => {
    expect(buy(withEarned(150), 'holograma', TRACKS, NOW)).not.toBeNull();
  });

  it('si lo ganado baja de lo gastado, el saldo es 0 y lo comprado sigue', () => {
    const p = { ...withEarned(10), purchases: { holograma: { at: 'x', price: 150 } } };
    expect(coinBalance(p, TRACKS)).toBe(0);
    expect(p.purchases.holograma).toBeDefined();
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
    expect(mergeProgress(bought('2026-12-02'), bought('2026-12-01')).purchases?.holograma?.at).toBe('2026-12-01');
    expect(mergeProgress(bought('2026-12-01'), bought('2026-12-02')).purchases?.holograma?.at).toBe('2026-12-01');
    expect(mergeProgress(bought('2026-12-02'), emptyProgress()).purchases?.holograma).toBeDefined();
    expect(mergeProgress(emptyProgress(), emptyProgress()).purchases).toBeUndefined();
  });
});
