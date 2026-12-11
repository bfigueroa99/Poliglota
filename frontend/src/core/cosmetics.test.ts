import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RETIRED_SHOP_ITEMS, SHOP_ITEMS } from './coins';
import { ACCESSORIES, DEFAULT_LOOK, MASCOTS, RETIRED_THEMES, THEMES, currentLook, isThemeId, owns, setLook, type Look, type Unlock } from './cosmetics';
import { ACHIEVEMENTS, emptyProgress, levelKey, mergeProgress, type Progress } from './game';
import type { TrackLike } from './types';

// El catálogo que también recorre el servidor (backend/progress/tests/test_economy.py): precios, temas y mascotas con lo
// que abre cada uno, lo de entrada y lo que ya no está. Los dos lados escriben lo suyo; este archivo los ata.
const CATALOG: {
  shop: Record<string, number>;
  retiredShop: string[];
  retiredThemes: string[];
  default: { theme: string; mascot: string };
  themes: { id: string; unlock: Unlock }[];
  mascots: { id: string; unlock: Unlock }[];
  accessories: { id: string; unlock: Unlock }[];
} = JSON.parse(readFileSync(resolve(__dirname, '../../../backend/progress/tests/fixtures/catalogo.json'), 'utf8'));

const TRACKS: TrackLike[] = [{ id: 'vim', worlds: [{ levels: [{ id: 'n1', title: 'N1' }, { id: 'jefe', title: 'J', boss: true }] }] }];
const NOW = '2026-12-01T10:00:00.000Z';

type Item = 'gorro' | 'lentes' | 'corona';
const bought = (item: Item, p: Progress = emptyProgress()): Progress => ({ ...p, purchases: { ...p.purchases, [item]: { at: NOW, price: 60 } } });
const withAchievement = (id: string, p: Progress): Progress => ({ ...p, achievements: { ...p.achievements, [id]: NOW } });
// El jefe del primer mundo da el bronce.
const bronzeIn = (track: string, p: Progress = emptyProgress()): Progress => ({
  ...p,
  levels: { ...p.levels, [levelKey(track, 'jefe')]: { stars: 1, completions: 1, firstAt: NOW, lastAt: NOW } },
});
/** Un look de antes de quedar solo Atlas: el tipo ya no conoce esos temas, el JSON guardado sí. */
const oldLook = (theme: string, rest: Partial<Look> = {}): Look => ({ ...DEFAULT_LOOK, ...rest, theme } as unknown as Look);

describe('catálogo', () => {
  it('trae un solo tema, Atlas', () => {
    expect(THEMES.map((t) => [t.id, t.name])).toEqual([['atlas', 'Atlas']]);
    expect(isThemeId('atlas')).toBe(true);
    for (const old of RETIRED_THEMES) expect(isThemeId(old)).toBe(false);
  });
  it('es el mismo que el del servidor: precios, temas y mascotas con lo que abre cada uno, lo de entrada y lo retirado', () => {
    expect(Object.fromEntries(Object.entries(SHOP_ITEMS).map(([id, item]) => [id, item.price]))).toEqual(CATALOG.shop);
    expect(THEMES.map(({ id, unlock }) => ({ id, unlock }))).toEqual(CATALOG.themes);
    expect(MASCOTS.map(({ id, unlock }) => ({ id, unlock }))).toEqual(CATALOG.mascots);
    expect(ACCESSORIES.map(({ id, unlock }) => ({ id, unlock }))).toEqual(CATALOG.accessories);
    expect({ theme: DEFAULT_LOOK.theme, mascot: DEFAULT_LOOK.mascot }).toEqual(CATALOG.default);
    expect([...RETIRED_THEMES]).toEqual(CATALOG.retiredThemes);
    expect([...RETIRED_SHOP_ITEMS]).toEqual(CATALOG.retiredShop);
  });
  it('lo que abre cada uno existe: el logro en ACHIEVEMENTS, el artículo en la tienda', () => {
    const achievements = new Set(ACHIEVEMENTS.map((a) => a.id));
    for (const { id, unlock } of [...THEMES, ...MASCOTS, ...ACCESSORIES]) {
      if (unlock.by === 'achievement') expect(achievements.has(unlock.id), `${id}: el logro «${unlock.id}»`).toBe(true);
      if (unlock.by === 'shop') expect(unlock.item in SHOP_ITEMS, `${id}: el artículo «${unlock.item}»`).toBe(true);
    }
  });
  it('owns: lo de por defecto es de todos; lo demás, comprado o ganado', () => {
    expect(owns(emptyProgress(), { by: 'default' })).toBe(true);
    expect(owns(emptyProgress(), { by: 'shop', item: 'corona' })).toBe(false);
    expect(owns(bought('corona'), { by: 'shop', item: 'corona' })).toBe(true);
    expect(owns(emptyProgress(), { by: 'achievement', id: 'michi' })).toBe(false);
    expect(owns(withAchievement('michi', emptyProgress()), { by: 'achievement', id: 'michi' })).toBe(true);
  });
});

describe('look', () => {
  it('sin look, Atlas y Peuco sin medalla', () => expect(currentLook(emptyProgress(), TRACKS)).toEqual(DEFAULT_LOOK));
  it('no se puede poner lo que no se tiene', () => {
    const p = setLook(emptyProgress(), { accessory: 'corona', medal: 'vim' }, TRACKS, new Date(NOW));
    expect(p.look).toEqual({ ...DEFAULT_LOOK, at: NOW });
    expect(currentLook(p, TRACKS)).toEqual(DEFAULT_LOOK);
  });
  it('un tema de antes (Cristal, Papel, Holograma o Misión espacial) se lee como Atlas, y el resto del look se conserva', () => {
    for (const old of RETIRED_THEMES) {
      const p = { ...bronzeIn('vim', bought('gorro')), look: oldLook(old, { medal: 'vim', accessory: 'gorro' }) };
      expect(currentLook(p, TRACKS)).toEqual({ theme: 'atlas', mascot: 'peuco', medal: 'vim', accessory: 'gorro' });
    }
  });
  it('una mascota de antes de Peuco (Michi, Prisma…) se lee como Peuco, y el resto del look se conserva', () => {
    for (const old of ['michi', 'prisma', 'cursi', 'termi']) {
      const look = { ...DEFAULT_LOOK, mascot: old, accessory: 'gorro' } as unknown as Look;
      expect(currentLook({ ...bought('gorro'), look }, TRACKS)).toEqual({ ...DEFAULT_LOOK, accessory: 'gorro' });
    }
  });
  it('comprado, ganado o con medalla, se puede poner', () => {
    const p = setLook(bought('gorro', bronzeIn('vim')), { accessory: 'gorro', medal: 'vim' }, TRACKS, new Date(NOW));
    expect(currentLook(p, TRACKS)).toEqual({ theme: 'atlas', mascot: 'peuco', medal: 'vim', accessory: 'gorro' });
  });
  it('una medalla de una pista que no está en el catálogo queda en null', () => {
    const p = { ...bronzeIn('otra'), look: { ...DEFAULT_LOOK, medal: 'otra' } };
    expect(currentLook(p, TRACKS).medal).toBeNull();
    expect(setLook(bronzeIn('otra'), { medal: 'otra' }, TRACKS, new Date(NOW)).look?.medal ?? null).toBeNull();
  });
  it('setLook aplica lo permitido y conserva el resto, sin tocar el progreso original', () => {
    const base = bought('gorro');
    const p = setLook(base, { accessory: 'gorro', medal: 'vim' }, TRACKS, new Date(NOW));
    expect(currentLook(p, TRACKS)).toEqual({ ...DEFAULT_LOOK, accessory: 'gorro' });
    expect(base.look).toBeUndefined();
  });
  it('setLook anota cuándo se eligió', () => {
    const p = setLook(bought('gorro'), { accessory: 'gorro' }, TRACKS, new Date(NOW));
    expect(p.look).toEqual({ theme: 'atlas', mascot: 'peuco', medal: null, accessory: 'gorro', at: NOW });
  });
});

describe('los accesorios', () => {
  it('se ponen solo si están comprados, uno a la vez, y se sacan con null', () => {
    expect(setLook(emptyProgress(), { accessory: 'gorro' }, TRACKS, new Date(NOW)).look?.accessory).toBeNull();
    const conGorro = setLook(bought('gorro'), { accessory: 'gorro' }, TRACKS, new Date(NOW));
    expect(currentLook(conGorro, TRACKS).accessory).toBe('gorro');
    // Cambiar a otro comprado lo reemplaza; a uno sin comprar, deja el que estaba.
    const ambos = bought('lentes', conGorro);
    expect(currentLook(setLook(ambos, { accessory: 'lentes' }, TRACKS, new Date(NOW)), TRACKS).accessory).toBe('lentes');
    expect(currentLook(setLook(conGorro, { accessory: 'corona' }, TRACKS, new Date(NOW)), TRACKS).accessory).toBe('gorro');
    expect(currentLook(setLook(conGorro, { accessory: null }, TRACKS, new Date(NOW)), TRACKS).accessory).toBeNull();
    // Cambiar la mascota no lo saca.
    expect(currentLook(setLook(conGorro, { mascot: 'peuco' }, TRACKS, new Date(NOW)), TRACKS).accessory).toBe('gorro');
  });

  it('un look guardado con un accesorio que no se compró, o de antes de los accesorios, se lee sin accesorio', () => {
    expect(currentLook({ ...emptyProgress(), look: { ...DEFAULT_LOOK, accessory: 'corona' } }, TRACKS).accessory).toBeNull();
    expect(currentLook({ ...emptyProgress(), look: { theme: 'atlas', mascot: 'peuco', medal: null } }, TRACKS).accessory).toBeNull();
  });
});

describe('la elección viaja entre dispositivos', () => {
  // Los dos dispositivos tienen el gorro y los lentes; cada uno elige uno a su hora.
  const both = bought('lentes', bought('gorro'));
  const choose = (accessory: 'gorro' | 'lentes', at: string) => setLook(both, { accessory }, TRACKS, new Date(at));
  const withLook = (accessory: 'gorro' | 'lentes'): Progress => ({ ...both, look: { ...DEFAULT_LOOK, accessory } });
  const EARLY = '2026-12-01T09:00:00.000Z';
  const LATE = '2026-12-01T21:00:00.000Z';

  it('dos dispositivos eligen en distinto orden y gana el último, se fusione desde cualquiera de los dos', () => {
    // El teléfono elige el gorro de mañana; el computador, los lentes de noche. Y al revés.
    for (const [phone, computer, last] of [
      [choose('gorro', EARLY), choose('lentes', LATE), 'lentes'],
      [choose('gorro', LATE), choose('lentes', EARLY), 'gorro'],
    ] as const) {
      expect(mergeProgress(phone, computer).look?.accessory).toBe(last);
      expect(mergeProgress(computer, phone).look?.accessory).toBe(last);
    }
  });

  it('un look sin fecha (de antes de anotarla) pierde contra uno con fecha', () => {
    const old = withLook('gorro');
    expect(mergeProgress(old, choose('lentes', EARLY)).look?.accessory).toBe('lentes');
    expect(mergeProgress(choose('lentes', EARLY), old).look?.accessory).toBe('lentes');
  });

  it('sin fecha en ninguno, o con uno solo, queda el que hay (el de este navegador primero)', () => {
    expect(mergeProgress(withLook('gorro'), withLook('lentes')).look?.accessory).toBe('gorro');
    expect(mergeProgress(emptyProgress(), withLook('gorro')).look?.accessory).toBe('gorro');
    expect(mergeProgress(emptyProgress(), emptyProgress()).look).toBeUndefined();
  });
});
