import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise, Level, Track } from '../core/types';
import { knownContent } from './known';
import { BUNDLED_TRACKS, loadBundledTrack } from './index';

const future = { kind: 'holograma', prompt: 'Algo que esta versión no conoce', explain: '' } as unknown as Exercise;

describe('una pista de un servidor más nuevo que la app', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lo que viene con la app se conoce entero', async () => {
    for (const { id } of BUNDLED_TRACKS) {
      const track = (await loadBundledTrack(id))!;
      expect(knownContent(track)).toEqual(track);
    }
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('se salta el ejercicio y la animación que no conoce, y deja el resto en su orden', async () => {
    const track = (await loadBundledTrack('rust'))!;
    const [level] = track.worlds[0].levels;
    const newer = structuredClone(track);
    newer.worlds[0].levels[0].exercises.splice(1, 0, future);
    newer.worlds[0].levels[0].demo = { kind: 'holograma' } as unknown as Level['demo'];
    const known = knownContent(newer).worlds[0].levels[0];
    expect(known.exercises).toEqual(level.exercises);
    expect(known.demo).toBeUndefined();
    expect(console.warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('rust: se saltan los ejercicios de tipo holograma'));
  });

  it('un nivel sin nada que se pueda jugar queda en su lugar: el mapa y la pista cuentan los mismos mundos y niveles', async () => {
    const track: Track = structuredClone((await loadBundledTrack('rust'))!);
    for (const l of track.worlds[1].levels) l.exercises = [future];
    const known = knownContent(track);
    expect(known.worlds.map((w) => w.levels.map((l) => l.id))).toEqual(track.worlds.map((w) => w.levels.map((l) => l.id)));
    expect(known.worlds[1].levels.every((l) => l.exercises.length === 0)).toBe(true);
  });
});
