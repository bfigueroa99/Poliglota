import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK, MASCOTS, THEMES, currentLook, owns, setLook } from './cosmetics';
import { emptyProgress, levelKey, mergeProgress, type Progress } from './game';
import type { TrackLike } from './types';

const TRACKS: TrackLike[] = [{ id: 'vim', worlds: [{ levels: [{ id: 'n1', title: 'N1' }, { id: 'jefe', title: 'J', boss: true }] }] }];
const NOW = '2026-12-01T10:00:00.000Z';

const boughtHolograma = (p: Progress): Progress => ({ ...p, purchases: { holograma: { at: NOW, price: 150 } } });
const withAchievement = (id: string, p: Progress): Progress => ({ ...p, achievements: { ...p.achievements, [id]: NOW } });
// El jefe del primer mundo da el bronce.
const bronzeIn = (track: string, p: Progress = emptyProgress()): Progress => ({
  ...p,
  levels: { ...p.levels, [levelKey(track, 'jefe')]: { stars: 1, completions: 1, firstAt: NOW, lastAt: NOW } },
});
const withLook = (theme: 'papel' | 'holograma'): Progress => ({ ...emptyProgress(), look: { ...DEFAULT_LOOK, theme } });

describe('catálogo', () => {
  it('trae los temas y las mascotas con sus ids y quién abre cada uno', () => {
    expect(THEMES.map((t) => [t.id, t.name])).toEqual([
      ['papel', 'Papel'],
      ['holograma', 'Holograma'],
      ['mision', 'Misión espacial'],
      ['cristal', 'Cristal'],
    ]);
    expect(THEMES.find((t) => t.id === 'holograma')!.unlock).toEqual({ by: 'shop', item: 'holograma' });
    expect(THEMES.find((t) => t.id === 'mision')!.unlock).toEqual({ by: 'achievement', id: 'mundo' });
    expect(THEMES.find((t) => t.id === 'cristal')!.unlock).toEqual({ by: 'achievement', id: 'perfeccionista' });
    expect(MASCOTS.map((m) => m.id)).toEqual(['cursi', 'termi', 'tilde', 'patito', 'bichi', 'michi']);
    for (const m of MASCOTS.slice(1)) expect(m.unlock).toEqual({ by: 'achievement', id: m.id });
  });
  it('owns: lo de por defecto es de todos; lo demás, comprado o ganado', () => {
    expect(owns(emptyProgress(), { by: 'default' })).toBe(true);
    expect(owns(emptyProgress(), { by: 'shop', item: 'holograma' })).toBe(false);
    expect(owns(boughtHolograma(emptyProgress()), { by: 'shop', item: 'holograma' })).toBe(true);
    expect(owns(emptyProgress(), { by: 'achievement', id: 'michi' })).toBe(false);
    expect(owns(withAchievement('michi', emptyProgress()), { by: 'achievement', id: 'michi' })).toBe(true);
  });
});

describe('look', () => {
  it('sin look, Papel y Cursi sin medalla', () => expect(currentLook(emptyProgress(), TRACKS)).toEqual(DEFAULT_LOOK));
  it('no se puede poner lo que no se tiene', () => {
    expect(setLook(emptyProgress(), { theme: 'holograma', mascot: 'bichi' }, TRACKS).look ?? DEFAULT_LOOK).toEqual(DEFAULT_LOOK);
  });
  it('un look guardado que ya no se tiene vuelve a lo de por defecto', () => {
    expect(currentLook({ ...emptyProgress(), look: { theme: 'cristal', mascot: 'michi', medal: 'vim' } }, TRACKS)).toEqual(DEFAULT_LOOK);
  });
  it('comprado, ganado o con medalla, se puede poner', () => {
    const p = setLook(boughtHolograma(withAchievement('michi', bronzeIn('vim'))), { theme: 'holograma', mascot: 'michi', medal: 'vim' }, TRACKS);
    expect(currentLook(p, TRACKS)).toEqual({ theme: 'holograma', mascot: 'michi', medal: 'vim' });
  });
  it('una medalla de una pista que no está en el catálogo queda en null', () => {
    const p = { ...bronzeIn('otra'), look: { ...DEFAULT_LOOK, medal: 'otra' } };
    expect(currentLook(p, TRACKS).medal).toBeNull();
    expect(setLook(bronzeIn('otra'), { medal: 'otra' }, TRACKS).look?.medal ?? null).toBeNull();
  });
  it('setLook aplica lo permitido y conserva el resto, sin tocar el progreso original', () => {
    const base = boughtHolograma(emptyProgress());
    const p = setLook(base, { theme: 'holograma', mascot: 'bichi' }, TRACKS);
    expect(currentLook(p, TRACKS)).toEqual({ ...DEFAULT_LOOK, theme: 'holograma' });
    expect(base.look).toBeUndefined();
  });
  it('al fusionar manda el look de este navegador (el primero), como dailyGoal', () => {
    expect(mergeProgress(withLook('holograma'), withLook('papel')).look?.theme).toBe('holograma');
    expect(mergeProgress(emptyProgress(), withLook('holograma')).look?.theme).toBe('holograma');
  });
});
