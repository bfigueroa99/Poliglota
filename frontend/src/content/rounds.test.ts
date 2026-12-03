// Las rondas con el contenido de verdad (core/rounds.ts): cada nivel de cada pista arma sus tres rondas, con sus
// ejercicios, el banco (lo que Aprender no muestra) en Practicar, el repaso en su lugar (en el jefe, uno de cada nivel
// de su mundo) y una dificultad que crece a lo largo de la pista. Así un nivel nuevo que no sirva para las rondas
// (vacío, o con muy pocos ejercicios para meter el repaso) se nota en la puerta.

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { LevelRecord } from '../core/game';
import { buildRound, REVIEW_FROM_LEVEL, ROUND_REVIEWS, roundLength } from '../core/rounds';
import type { Track } from '../core/types';

const SEEDS = resolve(__dirname, '../../../backend/content/seeds');
const order: string[] = JSON.parse(readFileSync(join(SEEDS, 'order.json'), 'utf8'));
const read = (id: string): Track => JSON.parse(readFileSync(join(SEEDS, `${id}.json`), 'utf8'));
const rec: LevelRecord = { stars: 2, completions: 1, firstAt: '2026-11-01T00:00:00Z', lastAt: '2026-11-01T00:00:00Z', mastery: 2 };

describe('las rondas con el contenido de verdad', () => {
  for (const id of order) {
    it(`${id}: cada nivel arma sus tres rondas, con el repaso en su lugar`, () => {
      const track = read(id);
      const levels = track.worlds.flatMap((w) => w.levels);
      // Alguien que ya jugó toda la pista: cada ronda puede traer repaso de todo lo anterior.
      const played = Object.fromEntries(levels.map((l) => [`${id}/${l.id}`, rec]));
      for (const [i, level] of levels.entries()) {
        for (const round of [1, 2, 3] as const) {
          const r = buildRound(track, level.id, round, { levels: played, today: '2026-12-02', seed: 'puerta' });
          const own = r.items.filter((it) => !it.review);
          const reviews = r.items.filter((it) => it.review);
          const where = `${level.id}, ronda ${round}`;
          const size = roundLength(level.exercises.length, !!level.boss);
          expect(own.length, where).toBeGreaterThanOrEqual(Math.min(4, size));
          expect(own.length, where).toBeLessThanOrEqual(size);
          expect(own.every((it) => it.levelId === level.id), where).toBe(true);
          if (level.boss) {
            // El jefe repasa su mundo: uno de cada nivel común del mundo, en su orden.
            const world = track.worlds.find((w) => w.levels.includes(level))!;
            expect(reviews.map((it) => it.levelId), where).toEqual(world.levels.filter((l) => !l.boss).map((l) => l.id));
          } else {
            expect(reviews.length, where).toBe(i >= REVIEW_FROM_LEVEL ? ROUND_REVIEWS[round - 1] : 0);
          }
          // Nunca entre los dos primeros ni los dos últimos.
          r.items.forEach((it, k) => {
            if (it.review) expect(k >= 2 && k <= r.items.length - 3, where).toBe(true);
          });
          // Practicar trae todo el banco que quepa: lo que Aprender no mostró.
          if (round === 2) {
            const first = new Set(buildRound(track, level.id, 1, { levels: played, today: '2026-12-02', seed: 'puerta' }).items.map((it) => it.key));
            const bank = level.exercises.length - size;
            expect(own.filter((it) => !first.has(it.key)).length, where).toBe(Math.min(bank, size));
          }
          // Sin repetidos.
          expect(new Set(r.items.map((it) => it.key)).size, where).toBe(r.items.length);
        }
      }
      // La dificultad crece a lo largo de la pista: la media del último nivel queda sobre la del primero.
      const mean = (levelId: string) => {
        const items = buildRound(track, levelId, 1, { levels: {}, today: '2026-12-02', seed: 'puerta' }).items;
        return items.reduce((s, it) => s + it.difficulty, 0) / items.length;
      };
      expect(mean(levels[levels.length - 1].id)).toBeGreaterThan(mean(levels[0].id));
    });
  }
});
