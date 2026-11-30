import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Track } from '../core/types';
import { BUNDLED_TRACKS } from './index';
import { toSummary } from './summary';
import { validateTrack } from './validate';

// Las semillas del backend son el contenido: cada una pasa por validateTrack, que ejecuta la solución de cada
// reto de Vim en el editor. Para revisar una sola pista: `npx vitest run src/content -t rust`.
const SEEDS = resolve(__dirname, '../../../backend/content/seeds');
const order: string[] = JSON.parse(readFileSync(join(SEEDS, 'order.json'), 'utf8'));
const read = (id: string): Track => JSON.parse(readFileSync(join(SEEDS, `${id}.json`), 'utf8'));

describe('contenido', () => {
  for (const id of order) {
    it(id, () => {
      const track = read(id);
      expect(track.id).toBe(id);
      expect(validateTrack(track)).toEqual([]);
    });
  }

  it('order.json nombra cada semilla una vez, y nada más', () => {
    const files = readdirSync(SEEDS).filter((f) => f.endsWith('.json') && f !== 'order.json').map((f) => f.replace(/\.json$/, ''));
    expect([...order].sort()).toEqual(files.sort());
    expect(new Set(order).size).toBe(order.length);
  });

  it('el índice empaquetado coincide con las semillas', () => {
    expect(BUNDLED_TRACKS).toEqual(order.map((id) => toSummary(read(id))));
  });
});

describe('validador: retroalimentación por opción', () => {
  const base = { kind: 'choice' as const, prompt: 'p', explain: 'e', options: ['a', 'b', 'c'], answer: 0 };
  it('acepta índices de opciones equivocadas y rechaza el de la respuesta o uno fuera de rango', async () => {
    const { validateExercise } = await import('./validate');
    expect(validateExercise({ ...base, feedback: { '1': 'porque…' } })).toEqual([]);
    expect(validateExercise({ ...base, feedback: { '0': 'x' } })).toHaveLength(1);
    expect(validateExercise({ ...base, feedback: { '7': 'x' } })).toHaveLength(1);
    expect(validateExercise({ ...base, feedback: { '1': ' ' } })).toHaveLength(1);
  });
});
