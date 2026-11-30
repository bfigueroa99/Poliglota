import { describe, expect, it } from 'vitest';
import type { Track } from '../core/types';
import { validateTrack } from './validate';

// Cada pista se importa en su propio test: un archivo roto no tumba la revisión de las demás.
// Para revisar una sola: `npx vitest run src/content -t rust`.
const IDS = ['vim', 'rust', 'python', 'javascript', 'typescript', 'go', 'c', 'sql', 'bash', 'mecanografia', 'ia'];

describe('contenido', () => {
  for (const id of IDS) {
    it(id, async () => {
      const mod = (await import(`./${id}.ts`)) as Record<string, Track>;
      const track = mod[id];
      expect(track.id).toBe(id);
      expect(validateTrack(track)).toEqual([]);
    });
  }

  it('los ids de las pistas no se repiten', async () => {
    const { TRACKS } = await import('./index');
    expect(new Set(TRACKS.map((t) => t.id)).size).toBe(TRACKS.length);
  });
});
