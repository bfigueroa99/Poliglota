import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SHOP_ITEMS } from './coins';
import { DEFAULT_LOOK, MASCOTS, THEMES, currentLook, owns, setLook, type Unlock } from './cosmetics';
import { ACHIEVEMENTS, emptyProgress, levelKey, mergeProgress, type Progress } from './game';
import type { TrackLike } from './types';

// El catálogo que también recorre el servidor (backend/progress/tests/test_economy.py): precios, temas y mascotas con lo
// que abre cada uno, y lo de entrada. Los dos lados escriben lo suyo; este archivo los ata.
const CATALOG: {
  shop: Record<string, number>;
  default: { theme: string; mascot: string };
  themes: { id: string; unlock: Unlock }[];
  mascots: { id: string; unlock: Unlock }[];
} = JSON.parse(readFileSync(resolve(__dirname, '../../../backend/progress/tests/fixtures/catalogo.json'), 'utf8'));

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
  it('trae los temas con sus nombres', () => {
    expect(THEMES.map((t) => [t.id, t.name])).toEqual([
      ['papel', 'Papel'],
      ['holograma', 'Holograma'],
      ['mision', 'Misión espacial'],
      ['cristal', 'Cristal'],
    ]);
  });
  it('es el mismo que el del servidor: precios, temas y mascotas con lo que abre cada uno, y lo de entrada', () => {
    expect(Object.fromEntries(Object.entries(SHOP_ITEMS).map(([id, item]) => [id, item.price]))).toEqual(CATALOG.shop);
    expect(THEMES.map(({ id, unlock }) => ({ id, unlock }))).toEqual(CATALOG.themes);
    expect(MASCOTS.map(({ id, unlock }) => ({ id, unlock }))).toEqual(CATALOG.mascots);
    expect({ theme: DEFAULT_LOOK.theme, mascot: DEFAULT_LOOK.mascot }).toEqual(CATALOG.default);
  });
  it('lo que abre cada uno existe: el logro en ACHIEVEMENTS, el artículo en la tienda', () => {
    const achievements = new Set(ACHIEVEMENTS.map((a) => a.id));
    for (const { id, unlock } of [...THEMES, ...MASCOTS]) {
      if (unlock.by === 'achievement') expect(achievements.has(unlock.id), `${id}: el logro «${unlock.id}»`).toBe(true);
      if (unlock.by === 'shop') expect(unlock.item in SHOP_ITEMS, `${id}: el artículo «${unlock.item}»`).toBe(true);
    }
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
