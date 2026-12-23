import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fullProgress } from '../test/fullProgress';
import { emptyProgress, mergeProgress, type Progress } from './game';
import { loadDailyShare, loadKeyStats, loadSeen, loadTypingRecords, parseKeyStats, parseProgress, parseTypingRecords, recordKeyStats, repairDates, saveDailyShare, saveKeyStats, saveSeen, saveTypingRecords } from './storage';
import { RENAMED_KEYS } from './renamedKeys';
import { KEY_DECAY, MAX_STORED_KEYS } from './typing';

const a = { hits: 3, misses: 1, ms: 600, timed: 2 };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('estadísticas de teclas guardadas en el dispositivo', () => {
  it('lee lo guardado y descarta lo que no entiende, sin fallar', () => {
    expect(parseKeyStats(JSON.stringify({ a, ñ: a }))).toEqual({ a, ñ: a });
    for (const raw of ['no es json', '[1, 2]', 'null', '"a"', '']) expect(parseKeyStats(raw)).toEqual({});
    const mixed = {
      a,
      ab: a, // no es una tecla
      ' ': a, // los espacios no se cuentan
      b: { ...a, hits: -1 },
      c: { hits: 1, misses: 0, ms: 10 }, // le falta un campo
      d: { ...a, ms: null },
      e: 'x',
      f: { ...a, misses: '1' },
    };
    expect(parseKeyStats(JSON.stringify(mixed))).toEqual({ a });
  });

  it('no deja pasar más de MAX_STORED_KEYS teclas', () => {
    const many = Object.fromEntries(Array.from({ length: MAX_STORED_KEYS + 3 }, (_, i) => [String.fromCodePoint(0x4e00 + i), { ...a, hits: i + 1 }]));
    expect(Object.keys(parseKeyStats(JSON.stringify(many)))).toHaveLength(MAX_STORED_KEYS);
  });

  it('se guarda en su propia clave, aparte del progreso', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
    expect(loadKeyStats()).toEqual({});
    saveKeyStats({ a });
    expect([...store.keys()]).toEqual(['poliglota:teclas:v1']);
    expect(loadKeyStats()).toEqual({ a });
  });

  it('sin almacenamiento, carga vacío y guardar no falla', () => {
    const fail = () => {
      throw new Error('bloqueado');
    };
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail });
    expect(loadKeyStats()).toEqual({});
    expect(() => saveKeyStats({ a })).not.toThrow();
  });
});

/** Un localStorage en memoria, para las pruebas que guardan. */
function memoryStorage(): Map<string, string> {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  return store;
}

describe('sumar lo de un texto a lo guardado', () => {
  it('acumula con decaimiento, guarda y devuelve lo nuevo', () => {
    memoryStorage();
    saveKeyStats({ a: { hits: 10, misses: 0, ms: 1000, timed: 10 } });
    const next = recordKeyStats({ a: { hits: 1, misses: 1, ms: 100, timed: 1 }, b: a });
    expect(next.a).toEqual({ hits: 10 * KEY_DECAY + 1, misses: 1, ms: 1000 * KEY_DECAY + 100, timed: 10 * KEY_DECAY + 1 });
    expect(next.b).toEqual(a);
    expect(loadKeyStats()).toEqual(next);
  });
});

describe('las marcas de la mecanografía libre (issue #178)', () => {
  it('lee lo guardado y descarta lo que no entiende, sin fallar', () => {
    const ok = { palabras: { wpm: 42, accuracy: 0.97 }, codigo: { wpm: 20, accuracy: 1 } };
    expect(parseTypingRecords(JSON.stringify(ok))).toEqual(ok);
    for (const raw of ['no es json', '[1, 2]', 'null', '"a"', '']) expect(parseTypingRecords(raw)).toEqual({});
    const mixed = {
      palabras: { wpm: 42, accuracy: 0.97 },
      otro: { wpm: 42, accuracy: 0.97 }, // no es un tipo de texto
      codigo: { wpm: 42.5, accuracy: 0.97 }, // los PPM se guardan enteros
      propio: { wpm: 42, accuracy: 1.5 },
      debiles: { wpm: 0, accuracy: 1 },
    };
    // Una marca imposible no se lee: quedaría imbatible.
    expect(parseTypingRecords(JSON.stringify({ palabras: { wpm: 1e9, accuracy: 1 }, codigo: { wpm: 300, accuracy: 1 }, propio: { wpm: 301, accuracy: 1 } }))).toEqual({ codigo: { wpm: 300, accuracy: 1 } });
    expect(parseTypingRecords(JSON.stringify(mixed))).toEqual({ palabras: { wpm: 42, accuracy: 0.97 } });
  });

  it('se guardan en su propia clave, aparte del progreso, y sin almacenamiento no falla', () => {
    const store = memoryStorage();
    expect(loadTypingRecords()).toEqual({});
    saveTypingRecords({ propio: { wpm: 30, accuracy: 0.98 } });
    expect([...store.keys()]).toEqual(['poliglota:marcas:v1']);
    expect(loadTypingRecords()).toEqual({ propio: { wpm: 30, accuracy: 0.98 } });
    const fail = () => {
      throw new Error('bloqueado');
    };
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail });
    expect(loadTypingRecords()).toEqual({});
    expect(() => saveTypingRecords({})).not.toThrow();
  });
});

describe('el texto para compartir del reto del día', () => {
  it('se guarda por día: el de otro día no vale', () => {
    const store = memoryStorage();
    expect(loadDailyShare('2026-11-30')).toBeNull();
    saveDailyShare('2026-11-30', 'Reto del día 30/11 · Rust ✓');
    expect([...store.keys()]).toEqual(['poliglota:reto:v1']);
    expect(loadDailyShare('2026-11-30')).toBe('Reto del día 30/11 · Rust ✓');
    expect(loadDailyShare('2026-12-01')).toBeNull();
  });

  it('lo que no entiende es como no tener nada', () => {
    const store = memoryStorage();
    for (const raw of ['no es json', '[]', '{"day": "2026-11-30"}', '{"day": 5, "text": "x"}']) {
      store.set('poliglota:reto:v1', raw);
      expect(loadDailyShare('2026-11-30')).toBeNull();
    }
  });
});

describe('lo que ya se vio en la vitrina del perfil', () => {
  it('se guarda en su propia clave y vuelve igual', () => {
    const store = memoryStorage();
    expect(loadSeen()).toEqual(new Set());
    saveSeen(new Set(['mascot:otra', 'mascot:peuco']));
    expect([...store.keys()]).toEqual(['poliglota:vitrina-vista:v1']);
    expect(loadSeen()).toEqual(new Set(['mascot:otra', 'mascot:peuco']));
  });

  it('lo que no entiende es como no haber visto nada; de una lista, solo los textos', () => {
    const store = memoryStorage();
    for (const raw of ['no es json', '{}', '"mascot:otra"', 'null']) {
      store.set('poliglota:vitrina-vista:v1', raw);
      expect(loadSeen()).toEqual(new Set());
    }
    store.set('poliglota:vitrina-vista:v1', '["mascot:otra", 5, null, "mascot:peuco"]');
    expect(loadSeen()).toEqual(new Set(['mascot:otra', 'mascot:peuco']));
  });

  it('sin almacenamiento, no se vio nada y guardar no falla', () => {
    const fail = () => {
      throw new Error('bloqueado');
    };
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail });
    expect(loadSeen()).toEqual(new Set());
    expect(() => saveSeen(new Set(['mascot:otra']))).not.toThrow();
  });
});

describe('el look de un progreso leído', () => {
  it('un accesorio que no es del catálogo se lee como ninguno, y uno que sí, se conserva', () => {
    const leer = (accessory: unknown) =>
      parseProgress(JSON.stringify({ version: 1, xp: 0, look: { theme: 'atlas', mascot: 'peuco', medal: null, accessory } }))?.look?.accessory;
    expect(leer('sombrero')).toBeNull();
    expect(leer(7)).toBeNull();
    expect(leer('gorro')).toBe('gorro');
    expect(leer(null)).toBeNull();
    // Un look de antes de los accesorios queda como estaba: sin el campo.
    expect(parseProgress(JSON.stringify({ version: 1, xp: 0, look: { theme: 'atlas', mascot: 'peuco', medal: null } }))?.look).not.toHaveProperty('accessory');
  });

  it('el repaso de un ejercicio reescrito pasa a su clave nueva, y el resto queda igual', () => {
    const [old, now] = Object.entries(RENAMED_KEYS)[0];
    const item = { box: 2, due: '2026-12-05', misses: 1 };
    const other = { box: 3, due: '2026-12-09', misses: 0 };
    const p = parseProgress(JSON.stringify({ version: 1, xp: 0, review: { [old]: item, 'vim/hjkl/0404d265': other } }));
    expect(p?.review).toEqual({ [now]: item, 'vim/hjkl/0404d265': other });
  });

  it('una mascota de antes de Peuco (o una que no existe) se lee como Peuco, sin tocar el resto del look', () => {
    // El servidor rechaza un look con una mascota que no conoce: así el progreso guardado con Prisma o Michi se sigue
    // subiendo entero.
    const leer = (mascot: unknown) =>
      parseProgress(JSON.stringify({ version: 1, xp: 0, look: { theme: 'atlas', mascot, medal: 'vim', accessory: 'gorro', at: '2026-12-01T12:00:00.000Z' } }))?.look;
    for (const old of ['prisma', 'cursi', 'termi', 'michi', 'semi', 'perro', 3]) {
      expect(leer(old)).toEqual({ theme: 'atlas', mascot: 'peuco', medal: 'vim', accessory: 'gorro', at: '2026-12-01T12:00:00.000Z' });
    }
    expect(leer('peuco')?.mascot).toBe('peuco');
  });

  it('un tema de antes de quedar solo Atlas (o uno que no existe) se lee como Atlas, sin tocar el resto del look', () => {
    const leer = (theme: unknown) =>
      parseProgress(JSON.stringify({ version: 1, xp: 0, look: { theme, mascot: 'peuco', medal: 'vim', accessory: 'gorro', at: '2026-12-01T12:00:00.000Z' } }))?.look;
    for (const old of ['cristal', 'papel', 'holograma', 'mision', 'neon', 3]) {
      expect(leer(old)).toEqual({ theme: 'atlas', mascot: 'peuco', medal: 'vim', accessory: 'gorro', at: '2026-12-01T12:00:00.000Z' });
    }
  });
});

describe('las fechas que la fusión compara como texto', () => {
  // Con la forma que pide el servidor (progress/validation.py): si no, rechaza el progreso entero.
  const bad = {
    version: 1,
    xp: 50,
    streak: { count: 4, best: 6, lastDay: 'zzzz' },
    daily: { day: '2026/12/01', xp: 30 },
    achievements: { 'primer-paso': '2026-11-28T14:00:00.000Z', jefe: 'pronto' },
    levels: {
      'vim/modos': { stars: 3, completions: 1, firstAt: '', lastAt: '2026-11-29T10:00:00.000Z' },
      'vim/hjkl': { stars: 2, completions: 1, firstAt: '2026-02-30T00:00:00.000Z', lastAt: 'zzzz' },
      'rust/hola-mundo': { stars: 1, completions: 1, firstAt: '2026-11-28T09:00:00.000Z', lastAt: '2026-11-28T09:00:00.000Z' },
    },
  };

  it('lo que no se lee se olvida y el resto se conserva, al leer y al llegar del servidor', () => {
    const p = parseProgress(JSON.stringify(bad))!;
    expect(p.streak).toEqual({ count: 4, best: 6, lastDay: null });
    expect(p.daily).toEqual({ day: '', xp: 0 });
    expect(p.achievements).toEqual({ 'primer-paso': '2026-11-28T14:00:00.000Z' });
    expect(p.levels['vim/modos']).toMatchObject({ stars: 3, firstAt: '2026-11-29T10:00:00.000Z', lastAt: '2026-11-29T10:00:00.000Z' });
    expect(p.levels['vim/hjkl']).toMatchObject({ stars: 2, firstAt: '1970-01-01T00:00:00.000Z', lastAt: '1970-01-01T00:00:00.000Z' });
    expect(p.levels['rust/hola-mundo']).toEqual(bad.levels['rust/hola-mundo']);
    // Lo mismo con lo que llega del servidor, que no pasa por parseProgress.
    const fixed = repairDates(bad as unknown as Progress);
    expect([fixed.streak, fixed.daily, fixed.achievements, fixed.levels]).toEqual([p.streak, p.daily, p.achievements, p.levels]);
  });

  it('un playedAt que no es fecha se olvida (el nivel cuenta desde firstAt); uno bueno queda', () => {
    const good = { stars: 1, completions: 1, firstAt: '2026-11-28T09:00:00.000Z', lastAt: '2026-12-01T09:00:00.000Z', playedAt: '2026-12-01T09:00:00.000Z' };
    const p = { ...emptyProgress(), levels: { 'vim/modos': { ...good, playedAt: 'ayer' }, 'vim/hjkl': good } };
    const fixed = repairDates(p);
    expect(fixed.levels['vim/modos']).toEqual({ stars: 1, completions: 1, firstAt: good.firstAt, lastAt: good.lastAt });
    expect(fixed.levels['vim/hjkl']).toEqual(good);
  });

  it('lo que la app escribe queda igual, también sin racha ni XP del día', () => {
    const p = { ...emptyProgress(), streak: { count: 1, best: 1, lastDay: '2026-12-22' }, daily: { day: '2026-12-22', xp: 10 } };
    expect(repairDates(p)).toEqual(p);
    expect(repairDates(emptyProgress())).toEqual(emptyProgress());
  });
});

describe('el progreso de ida y vuelta, con todos sus campos (issue #166)', () => {
  // `fullProgress` va tipado con todos los campos: uno nuevo del progreso entra en estas pruebas sin tocarlas.
  it('es el mismo que el servidor acepta en sus pruebas (backend/progress/tests/fixtures/progreso-completo.json)', () => {
    // Así un campo nuevo que llega aquí también tiene que pasar la validación del servidor (test_progress.py).
    const shared = JSON.parse(readFileSync(resolve(__dirname, '../../../backend/progress/tests/fixtures/progreso-completo.json'), 'utf8'));
    expect(shared).toEqual(fullProgress());
  });

  it('exportado como lo escribe el perfil y vuelto a leer, es el mismo campo por campo', () => {
    const full = fullProgress();
    expect(parseProgress(JSON.stringify(full, null, 2))).toEqual(full);
  });

  it('fusionado con una cuenta sin nada, o consigo mismo, no pierde ni cambia nada', () => {
    const full = fullProgress();
    expect(mergeProgress(full, emptyProgress())).toEqual(full);
    expect(mergeProgress(full, fullProgress())).toEqual(full);
    // Desde el otro lado (un navegador nuevo que entra a la cuenta), lo de la cuenta llega entero; la meta diaria es
    // la del navegador, que es la que se ve en esa pantalla.
    expect(mergeProgress(emptyProgress(), full)).toEqual({ ...full, dailyGoal: emptyProgress().dailyGoal });
  });
});

describe('los ajustes de lectura de un progreso leído (#237)', () => {
  const AT = '2026-12-23T12:00:00.000Z';
  const read = (reading: unknown) => parseProgress(JSON.stringify({ ...emptyProgress(), reading }));

  it('unos que el servidor aceptaría se leen tal cual', () => {
    expect(read({ size: 'xlarge', motion: 'reduce', at: AT })?.reading).toEqual({ size: 'xlarge', motion: 'reduce', at: AT });
  });

  it('unos que el servidor rechazaría se olvidan, sin perder el resto del progreso', () => {
    for (const bad of [{ size: 'enorme', motion: 'auto', at: AT }, { size: 'large', motion: 'auto', at: '2026-02-30T12:00:00.000Z' }, 'large']) {
      const p = read(bad);
      expect(p, JSON.stringify(bad)).not.toBeNull();
      expect(p && 'reading' in p, JSON.stringify(bad)).toBe(false);
    }
  });

  it('al fusionar dos dispositivos queda la elección más nueva, y la de uno solo si el otro no tiene', () => {
    const viejo = { size: 'large', motion: 'auto', at: '2026-12-20T10:00:00.000Z' } as const;
    const nuevo = { size: 'normal', motion: 'reduce', at: '2026-12-21T10:00:00.000Z' } as const;
    const con = (reading?: Progress['reading']): Progress => ({ ...emptyProgress(), ...(reading ? { reading } : {}) });
    expect(mergeProgress(con(viejo), con(nuevo)).reading).toEqual(nuevo);
    expect(mergeProgress(con(nuevo), con(viejo)).reading).toEqual(nuevo);
    expect(mergeProgress(con(), con(viejo)).reading).toEqual(viejo);
    expect('reading' in mergeProgress(con(), con())).toBe(false);
  });
});

describe('la distribución del teclado de un progreso leído (#238)', () => {
  const AT = '2026-12-23T12:00:00.000Z';
  const read = (keyboard: unknown) => parseProgress(JSON.stringify({ ...emptyProgress(), keyboard }));

  it('una que el servidor aceptaría se lee tal cual', () => {
    expect(read({ layout: 'es', at: AT })?.keyboard).toEqual({ layout: 'es', at: AT });
  });

  it('una que el servidor rechazaría se olvida, sin perder el resto del progreso', () => {
    for (const bad of [{ layout: 'us', at: AT }, { layout: 'es', at: '2026-02-30T12:00:00.000Z' }, 'es']) {
      const p = read(bad);
      expect(p, JSON.stringify(bad)).not.toBeNull();
      expect(p && 'keyboard' in p, JSON.stringify(bad)).toBe(false);
    }
  });
});
