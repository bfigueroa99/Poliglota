import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateExercise } from '../content/validate';
import type { Track } from './types';
import {
  addKeyStats,
  afterPause,
  canReachAccuracy,
  heatSummary,
  KEY_DECAY,
  KEY_SAMPLES_CAP,
  keyHeatmap,
  MAX_KEY_MS,
  MAX_RELOAD_PAUSE_MS,
  MAX_STORED_KEYS,
  MIN_CONSISTENCY_SAMPLES,
  MIN_KEY_SAMPLES,
  PRACTICE_MODE_LABELS,
  PRACTICE_MODES,
  RECORD_MIN_ACCURACY,
  RECORD_MIN_CHARS,
  SLOW_FACTOR,
  textId,
  parseTypingDraft,
  recordAttempt,
  resumeTyping,
  startTyping,
  typeKey,
  typingConsistency,
  typingDraft,
  typingStats,
  typingTexts,
  typingVerdict,
  WEAK_THRESHOLD,
  weakKeys,
  weakKeyText,
  type KeyStat,
  type KeyStats,
  type TypingRecords,
} from './typing';

const typeAll = (text: string, keys: string[], msPerKey: number) => {
  let s = startTyping();
  keys.forEach((k, i) => {
    s = typeKey(s, text, k, i * msPerKey);
  });
  return s;
};

describe('mecanografía', () => {
  it('avanza con la tecla correcta y se queda con un error', () => {
    let s = startTyping();
    s = typeKey(s, 'ab', 'a', 0);
    expect(s).toMatchObject({ pos: 1, errors: 0, lastError: false, startedAt: 0 });
    s = typeKey(s, 'ab', 'x', 100);
    expect(s).toMatchObject({ pos: 1, errors: 1, lastError: true, keystrokes: 2 });
    s = typeKey(s, 'ab', 'b', 200);
    expect(s).toMatchObject({ pos: 2, finishedAt: 200, lastError: false });
    expect(typeKey(s, 'ab', 'c', 300)).toBe(s);
  });

  it('los saltos de línea se tipean como \\n', () => {
    const s = typeAll('a\nb', ['a', '\n', 'b'], 100);
    expect(s.finishedAt).not.toBeNull();
  });

  it('calcula palabras por minuto y precisión', () => {
    // 10 caracteres (2 palabras) en 6 segundos = 20 PPM; 1 error en 11 teclas.
    const text = 'hola mundo';
    const keys = ['h', 'x', ...'ola mundo'];
    let s = startTyping();
    keys.forEach((k, i) => {
      s = typeKey(s, text, k, i * 600);
    });
    const st = typingStats(s, 99999);
    expect(st.elapsedMs).toBe(6000);
    expect(st.wpm).toBeCloseTo(20);
    expect(st.accuracy).toBeCloseTo(10 / 11);
  });

  it('el veredicto compara con la meta, como el par', () => {
    const ex = { targetWpm: 20, minAccuracy: 0.9 };
    expect(typingVerdict({ wpm: 19, accuracy: 1 }, ex)).toBe('over');
    expect(typingVerdict({ wpm: 25, accuracy: 0.85 }, ex)).toBe('over');
    expect(typingVerdict({ wpm: 21, accuracy: 0.95 }, ex)).toBe('par');
    expect(typingVerdict({ wpm: 27, accuracy: 0.99 }, ex)).toBe('under');
    expect(typingVerdict({ wpm: 27, accuracy: 0.96 }, { targetWpm: 20 })).toBe('par');
  });
});

describe('mecanografía: un texto a medias (#240)', () => {
  const text = 'hola mundo';

  it('lo que va de un texto se sigue igual: posición, errores, estadísticas por tecla y tiempo hasta la última tecla', () => {
    // «h», un error, «ola»: 5 teclas, 1 error, 4 caracteres, 2,4 s de la primera a la última.
    const before = typeAll(text, ['h', 'x', 'o', 'l', 'a'], 600);
    const draft = typingDraft(before, text)!;
    expect(draft).toEqual({ text: textId(text), pos: 4, keystrokes: 5, errors: 1, elapsedMs: 2400, keys: before.keys, spaces: before.spaces, intervals: before.intervals });
    // Recargada, la página tiene otro reloj: el tiempo se sigue desde lo que llevaba.
    const s = resumeTyping(draft, 50_000);
    expect(s).toMatchObject({ pos: 4, keystrokes: 5, errors: 1, startedAt: 47_600, lastAt: null, lastError: false, finishedAt: null });
    expect(s).not.toHaveProperty('text');
  });

  it('recargar no es una pausa gratis: la pausa hasta retomar cuenta igual que sin recargar', () => {
    // Las mismas teclas, con 8 s de pausa tras «hola»: de un tirón, y recargando en la pausa.
    const pause = 8000;
    const rest = [...' mundo'];
    let straight = typeAll(text, ['h', 'x', 'o', 'l', 'a'], 600);
    rest.forEach((ch, i) => {
      straight = typeKey(straight, text, ch, 2400 + pause + 600 * i);
    });
    const draft = typingDraft(typeAll(text, ['h', 'x', 'o', 'l', 'a'], 600), text)!;
    // Se retoma 7,4 s después de la última tecla, y la siguiente llega 600 ms después: 8 s, como de un tirón.
    let reloaded = resumeTyping(afterPause(draft, pause - 600), 50_000);
    rest.forEach((ch, i) => {
      reloaded = typeKey(reloaded, text, ch, 50_000 + 600 * (i + 1));
    });
    expect(typingStats(reloaded, 0)).toEqual(typingStats(straight, 0));
    expect(typingStats(reloaded, 0).elapsedMs).toBe(13_400);
    // La tecla que sigue a la recarga no se cronometra: mide la vuelta, no la velocidad.
    expect(reloaded.intervals).toHaveLength(draft.intervals.length + rest.length - 1);
  });

  it('la pausa de una recarga suma a lo más MAX_RELOAD_PAUSE_MS, y nunca resta', () => {
    const draft = typingDraft(typeAll(text, ['h', 'o'], 600), text)!;
    expect(afterPause(draft, 10 * 60 * 60 * 1000).elapsedMs).toBe(600 + MAX_RELOAD_PAUSE_MS);
    expect(afterPause(draft, -5000).elapsedMs).toBe(600);
  });

  it('sin empezar o ya terminado, no hay nada a medias', () => {
    expect(typingDraft(startTyping(), text)).toBeNull();
    expect(typingDraft(typeAll('ab', ['a', 'b'], 100), 'ab')).toBeNull();
  });

  it('la precisión de la meta deja de estar al alcance cuando ni el resto sin errores llega', () => {
    // 10 caracteres y 95 %: con un error, 10/11 ≈ 91 %. Con 90 %, un error todavía alcanza (10/11 ≥ 0,9); dos no.
    expect(canReachAccuracy({ errors: 0 }, { text })).toBe(true);
    expect(canReachAccuracy({ errors: 1 }, { text })).toBe(false);
    expect(canReachAccuracy({ errors: 1 }, { text, minAccuracy: 0.9 })).toBe(true);
    expect(canReachAccuracy({ errors: 2 }, { text, minAccuracy: 0.9 })).toBe(false);
  });

  it('se lee tal como se guardó, y uno que no cuadra consigo mismo no se lee', () => {
    const draft = typingDraft(typeAll(text, ['h', 'x', 'o', 'l', 'a'], 600), text)!;
    expect(parseTypingDraft(JSON.parse(JSON.stringify(draft)))).toEqual(draft);
    // Cada tecla avanza o es un error: la posición es lo que no fue error.
    expect(parseTypingDraft({ ...draft, errors: 0 })).toBeNull();
    expect(parseTypingDraft({ ...draft, pos: 5 })).toBeNull();
    expect(parseTypingDraft({ ...draft, errors: 6 })).toBeNull();
    expect(parseTypingDraft({ ...draft, keystrokes: 0, pos: 0, errors: 0 })).toBeNull();
    // Y cada tecla quedó anotada una vez en el carácter que tocaba.
    expect(parseTypingDraft({ ...draft, keystrokes: 6, pos: 5 })).toBeNull();
    expect(parseTypingDraft({ ...draft, keys: { ...draft.keys, o: { ...draft.keys.o, misses: 0 } } })).toBeNull();
    expect(parseTypingDraft({ ...draft, elapsedMs: -1 })).toBeNull();
    expect(parseTypingDraft({ ...draft, intervals: [MAX_KEY_MS + 1] })).toBeNull();
    expect(parseTypingDraft({ ...draft, intervals: [1, 2, 3, 4, 5] })).toBeNull();
    expect(parseTypingDraft({ ...draft, keys: { h: { hits: -1, misses: 0, ms: 0, timed: 0 } } })).toBeNull();
    expect(parseTypingDraft({ ...draft, keys: { hola: { hits: 1, misses: 0, ms: 0, timed: 0 } } })).toBeNull();
    expect(parseTypingDraft({ ...draft, spaces: [] })).toBeNull();
    expect(parseTypingDraft({ ...draft, text: undefined })).toBeNull();
    expect(parseTypingDraft(null)).toBeNull();
  });

  it('la huella del texto cambia si cambia el texto, aunque tenga el mismo largo', () => {
    expect(textId('hola mundo')).toBe(textId('hola mundo'));
    expect(textId('hola mundo')).not.toBe(textId('hola munda'));
    expect(textId('ab')).not.toBe(textId('ba'));
  });

  it('con el reloj de verdad, que tiene decimales, se guarda y se lee igual', () => {
    const draft = typingDraft(typeAll(text, ['h', 'x', 'o'], 433.7), text)!;
    expect(draft.elapsedMs).toBe(867);
    expect(parseTypingDraft(JSON.parse(JSON.stringify(draft)))).toEqual(draft);
  });
});

describe('mecanografía: estadísticas por tecla', () => {
  it('cuenta, por carácter esperado, aciertos, errores y el tiempo desde la tecla anterior', () => {
    let s = startTyping();
    s = typeKey(s, 'abc', 'a', 1000); // la primera no tiene anterior: no se cronometra
    s = typeKey(s, 'abc', 'b', 1200);
    s = typeKey(s, 'abc', 'x', 1300); // error: se esperaba la c
    s = typeKey(s, 'abc', 'c', 1700); // justo después de un error: mide la corrección, no la velocidad
    expect(s.keys).toEqual({
      a: { hits: 1, misses: 0, ms: 0, timed: 0 },
      b: { hits: 1, misses: 0, ms: 200, timed: 1 },
      c: { hits: 1, misses: 1, ms: 0, timed: 0 },
    });
  });

  it('no cuenta espacios ni saltos de línea, y una pausa larga pesa como MAX_KEY_MS', () => {
    const s = typeAll('a b\nc', ['a', ' ', 'b', '\n', 'c'], 0);
    expect(Object.keys(s.keys)).toEqual(['a', 'b', 'c']);
    let t = startTyping();
    t = typeKey(t, 'ab', 'a', 0);
    t = typeKey(t, 'ab', 'b', 60_000);
    expect(t.keys.b).toEqual({ hits: 1, misses: 0, ms: MAX_KEY_MS, timed: 1 });
  });

  it('acumula con decaimiento: lo guardado de una tecla pesa menos cada vez que se vuelve a escribir', () => {
    const stored: KeyStats = { a: { hits: 10, misses: 0, ms: 3000, timed: 10 }, z: { hits: 4, misses: 1, ms: 900, timed: 3 } };
    const session: KeyStats = { a: { hits: 2, misses: 1, ms: 500, timed: 2 }, b: { hits: 1, misses: 0, ms: 250, timed: 1 } };
    expect(KEY_DECAY).toBe(0.9);
    expect(addKeyStats(stored, session)).toEqual({
      a: { hits: 11, misses: 1, ms: 3200, timed: 11 },
      b: { hits: 1, misses: 0, ms: 250, timed: 1 },
      // No se escribió: queda igual, porque no hay nada más nuevo que diga cómo va.
      z: { hits: 4, misses: 1, ms: 900, timed: 3 },
    });
  });

  it('ninguna tecla pasa de KEY_SAMPLES_CAP muestras: se escala todo y los promedios se mantienen', () => {
    const stored: KeyStats = { a: { hits: 400, misses: 100, ms: 120_000, timed: 400 } };
    const a = addKeyStats(stored, { a: { hits: 50, misses: 0, ms: 15_000, timed: 50 } }).a;
    expect(a.hits + a.misses).toBeCloseTo(KEY_SAMPLES_CAP);
    expect(a.ms / a.timed).toBeCloseTo(300);
    expect(a.misses / (a.hits + a.misses)).toBeCloseTo(90 / 500);
  });

  it('guarda a lo más MAX_STORED_KEYS teclas: se van las de menos muestras', () => {
    const glyph = (i: number) => String.fromCodePoint(0x4e00 + i);
    const many: KeyStats = Object.fromEntries(
      Array.from({ length: MAX_STORED_KEYS + 5 }, (_, i) => [glyph(i), { hits: i + 1, misses: 0, ms: 0, timed: 0 }]),
    );
    const out = addKeyStats({}, many);
    expect(Object.keys(out)).toHaveLength(MAX_STORED_KEYS);
    expect(out[glyph(0)]).toBeUndefined();
    expect(out[glyph(MAX_STORED_KEYS + 4)]).toBeDefined();
  });
});

describe('mecanografía: teclas débiles', () => {
  /** `n` muestras con esa tasa de error y ese tiempo medio por acierto. */
  const stat = (n: number, errorRate: number, meanMs: number): KeyStat => {
    const misses = Math.round(n * errorRate);
    return { hits: n - misses, misses, ms: meanMs * (n - misses), timed: n - misses };
  };
  const steady: KeyStats = Object.fromEntries([...'asdfjk'].map((k) => [k, stat(40, 0.02, 300)]));

  it('combina lentitud y errores; débil es la que cuesta un 20 % más que el promedio, y si son menos de 3 se completa', () => {
    const weak = weakKeys({ ...steady, ñ: stat(40, 0.02, 600), q: stat(40, 0.25, 300), l: stat(40, 0.02, 330) });
    expect(weak.map((w) => w.key)).toEqual(['q', 'ñ', 'l']);
    expect(weak[0].score).toBeGreaterThan(WEAK_THRESHOLD);
    expect(weak[1].score).toBeGreaterThan(WEAK_THRESHOLD);
    expect(weak[2].score).toBeLessThanOrEqual(WEAK_THRESHOLD);
    expect(weak[0]).toMatchObject({ errorRate: 0.25, meanMs: 300, samples: 40 });
  });

  it('entrega a lo más 5: las que más cuestan', () => {
    const fine = Object.fromEntries([...'asdfghjklñzx'].map((k) => [k, stat(40, 0, 300)]));
    const bad = Object.fromEntries([...'qwertyu'].map((k, i) => [k, stat(40, 0.1 + i * 0.05, 300)]));
    expect(weakKeys({ ...fine, ...bad }).map((w) => w.key)).toEqual(['u', 'y', 't', 'r', 'e']);
  });

  it('pide un mínimo de muestras por tecla, y al menos 3 teclas para comparar', () => {
    expect(weakKeys({ ...steady, z: stat(MIN_KEY_SAMPLES - 1, 0.5, 2000) }).map((w) => w.key)).not.toContain('z');
    expect(weakKeys({ a: stat(40, 0.02, 300), q: stat(40, 0.3, 900) })).toEqual([]);
    expect(weakKeys({})).toEqual([]);
  });

  it('no cuenta espacios ni saltos de línea', () => {
    const keys = weakKeys({ ...steady, ' ': stat(100, 0.5, 900), '\n': stat(100, 0.5, 900) }).map((w) => w.key);
    expect(keys).not.toContain(' ');
    expect(keys).not.toContain('\n');
  });
});

describe('mecanografía: práctica de teclas débiles', () => {
  const texts = ['pan, queso, aceitunas y vino.', 'quiero sopa de papa', 'El niño pequeño soñó con una montaña.', '¿qué? ¿cómo? ¡sí!'];

  it('arma palabras limpias que tienen las letras débiles, sacadas de los textos', () => {
    const text = weakKeyText(['ñ', 'q'], texts, 1)!;
    const words = text.split(' ');
    expect(words.length).toBeGreaterThanOrEqual(6);
    expect(words.every((w) => /[ñq]/.test(w) && /^\p{L}+$/u.test(w))).toBe(true);
    expect(text).toContain('ñ');
    expect(text).toContain('q');
  });

  it('prefiere palabras de verdad a los ejercicios de dedos (ñpñ, ñññ), si las hay', () => {
    const drills = ['ñpñ ñññ lñl ñpñ', 'el niño soñó con la montaña'];
    const words = weakKeyText(['ñ'], drills, 3)!.split(' ');
    expect(new Set(words)).toEqual(new Set(['niño', 'soñó', 'montaña']));
    expect(weakKeyText(['ñ'], ['ñpñ ñññ'], 3)!.split(' ').every((w) => w === 'ñpñ' || w === 'ñññ')).toBe(true);
  });

  it('para un signo, usa la palabra con su signo', () => {
    const words = weakKeyText([','], texts, 1)!.split(' ');
    expect(words.every((w) => w.includes(','))).toBe(true);
  });

  it('es la misma con la misma semilla', () => {
    expect(weakKeyText(['a', 'o'], texts, 42)).toBe(weakKeyText(['a', 'o'], texts, 42));
  });

  it('no admite una palabra de más de 150 caracteres, ni siquiera como primera', () => {
    const oversized = 'a'.repeat(151);
    expect(weakKeyText(['a'], [oversized], 1)).toBeNull();
    expect(weakKeyText(['a'], [oversized, 'mar'], 1)!.split(' ').every((w) => w === 'mar')).toBe(true);
  });

  it('sin palabras para esas teclas, no hay texto', () => {
    expect(weakKeyText(['ç'], texts, 1)).toBeNull();
    expect(weakKeyText([], texts, 1)).toBeNull();
  });

  it('con la pista de mecanografía de verdad, cada texto se puede escribir: pasa la validación del contenido', () => {
    const seed = resolve(__dirname, '../../../backend/content/seeds/mecanografia.json');
    const track: Track = JSON.parse(readFileSync(seed, 'utf8'));
    const source = typingTexts(track);
    expect(source.length).toBe(track.worlds.flatMap((w) => w.levels).flatMap((l) => l.exercises).filter((e) => e.kind === 'typing').length);
    const chars = new Set([...source.join('')]);
    const keys = [...chars].filter((c) => !/\s/.test(c));
    for (const [i, k] of keys.entries()) {
      for (const weak of [[k], [k, 'a', 'ñ', ',', 'Q']]) {
        const text = weakKeyText(weak, source, i);
        expect(text, `teclas ${weak.join(' ')}`).not.toBeNull();
        expect(validateExercise({ kind: 'typing', prompt: 'p', explain: 'e', text: text!, targetWpm: 20 })).toEqual([]);
        expect([...text!].every((c) => chars.has(c))).toBe(true);
      }
    }
  });
});

describe('marcas personales de la práctica libre (issue #178)', () => {
  const long = 40;

  it('la primera carrera que cuenta es la marca, con las cifras como se muestran', () => {
    const { records, outcome } = recordAttempt({}, 'palabras', { wpm: 41.6, accuracy: 0.9712 }, long);
    expect(outcome).toEqual({ kind: 'first', record: { wpm: 42, accuracy: 0.97 } });
    expect(records).toEqual({ palabras: { wpm: 42, accuracy: 0.97 } });
  });

  it('se supera con más PPM, o con los mismos y más precisión; cada tipo de texto tiene la suya', () => {
    const start: TypingRecords = { palabras: { wpm: 42, accuracy: 0.97 }, codigo: { wpm: 20, accuracy: 1 } };
    const faster = recordAttempt(start, 'palabras', { wpm: 45.2, accuracy: 0.96 }, long);
    expect(faster.outcome).toEqual({ kind: 'beaten', record: { wpm: 45, accuracy: 0.96 }, previous: { wpm: 42, accuracy: 0.97 } });
    expect(faster.records).toEqual({ palabras: { wpm: 45, accuracy: 0.96 }, codigo: { wpm: 20, accuracy: 1 } });
    // 42,4 se muestra 42: igual en PPM, y con más precisión.
    expect(recordAttempt(start, 'palabras', { wpm: 42.4, accuracy: 0.99 }, long).outcome.kind).toBe('beaten');
    // 25 PPM de prosa no tocan la marca de código, y al revés.
    expect(recordAttempt(start, 'codigo', { wpm: 25, accuracy: 1 }, long).records.palabras).toEqual(start.palabras);
  });

  it('si no la supera, la marca queda y dice cuánto hizo esta vez', () => {
    const start: TypingRecords = { propio: { wpm: 42, accuracy: 0.97 } };
    const slower = recordAttempt(start, 'propio', { wpm: 41.6, accuracy: 0.96 }, long);
    expect(slower.outcome).toEqual({ kind: 'kept', record: { wpm: 42, accuracy: 0.97 }, attempt: { wpm: 42, accuracy: 0.96 } });
    expect(slower.records).toBe(start);
  });

  it('no cuenta con menos precisión que la mínima, ni en un texto corto o sin PPM', () => {
    const start: TypingRecords = { debiles: { wpm: 10, accuracy: 1 } };
    const sloppy = recordAttempt(start, 'debiles', { wpm: 80, accuracy: 0.9 }, long);
    expect(sloppy.outcome).toEqual({ kind: 'inaccurate', attempt: { wpm: 80, accuracy: 0.9 } });
    expect(sloppy.records).toBe(start);
    expect(RECORD_MIN_ACCURACY).toBe(0.95);
    expect(recordAttempt(start, 'debiles', { wpm: 80, accuracy: 1 }, RECORD_MIN_CHARS - 1).outcome).toEqual({ kind: 'short' });
    // Menos de un segundo: typingStats da 0 PPM.
    expect(recordAttempt({}, 'debiles', { wpm: 0, accuracy: 1 }, long).outcome).toEqual({ kind: 'short' });
  });

  it('cada tipo de texto tiene su nombre', () => {
    expect(PRACTICE_MODES.map((m) => PRACTICE_MODE_LABELS[m])).toEqual(['Palabras', 'Código', 'Tus textos', 'Teclas débiles']);
  });
});

describe('mapa de calor y consistencia de un texto (issue #177)', () => {
  it('guarda el tiempo de cada acierto cronometrado, con el mismo tope que las teclas', () => {
    // a (sin cronometrar: es la primera), b a los 100 ms, un error, c corrige (sin cronometrar), d tras una pausa larga.
    let s = startTyping();
    s = typeKey(s, 'abcd', 'a', 0);
    s = typeKey(s, 'abcd', 'b', 100);
    s = typeKey(s, 'abcd', 'x', 300);
    s = typeKey(s, 'abcd', 'c', 400);
    s = typeKey(s, 'abcd', 'd', 400 + MAX_KEY_MS + 500);
    expect(s.intervals).toEqual([100, MAX_KEY_MS]);
  });

  it('los espacios también miden el ritmo, aunque no tengan estadística de tecla', () => {
    const s = typeAll('a b', ['a', ' ', 'b'], 150);
    expect(s.intervals).toEqual([150, 150]);
    expect(Object.keys(s.keys)).toEqual(['a', 'b']);
  });

  it('los errores y tiempos del espacio y del salto de línea van aparte: sirven al mapa, no a las teclas débiles', () => {
    // a, b, una x donde tocaba el espacio, el espacio (corrige: sin cronometrar), c, d.
    const s = typeAll('ab cd', ['a', 'b', 'x', ' ', 'c', 'd'], 100);
    expect(Object.keys(s.keys).sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(s.spaces).toEqual({ ' ': { hits: 1, misses: 1, ms: 0, timed: 0 } });
    const t = typeAll('a\nb', ['a', '\n', 'b'], 100);
    expect(t.spaces).toEqual({ '\n': { hits: 1, misses: 0, ms: 100, timed: 1 } });
    expect(keyHeatmap({ ...s.keys, ...s.spaces })[0]).toEqual({ key: ' ', level: 'miss', misses: 1, meanMs: null });
  });

  it('la consistencia es 1 menos la variación relativa del ritmo: 100 % con un ritmo parejo', () => {
    const parejo = Array(MIN_CONSISTENCY_SAMPLES).fill(200);
    expect(typingConsistency(parejo)).toBe(1);
    // Mitad a 100 ms y mitad a 300: media 200, desviación 100, variación 0,5.
    const disparejo = [...Array(5).fill(100), ...Array(5).fill(300)];
    expect(typingConsistency(disparejo)).toBeCloseTo(0.5);
    // Muy disparejo: no baja de 0.
    expect(typingConsistency([...Array(9).fill(10), 2000])).toBe(0);
  });

  it('sin suficientes tiempos no hay consistencia que decir', () => {
    expect(typingConsistency(Array(MIN_CONSISTENCY_SAMPLES - 1).fill(200))).toBeNull();
    expect(typingConsistency(Array(MIN_CONSISTENCY_SAMPLES).fill(0))).toBeNull();
  });

  it('marca cada tecla del texto: con errores, lenta (SLOW_FACTOR veces el promedio) o bien', () => {
    const keys: KeyStats = {
      a: { hits: 3, misses: 0, ms: 300, timed: 3 },
      s: { hits: 2, misses: 2, ms: 200, timed: 1 },
      d: { hits: 2, misses: 0, ms: 600, timed: 2 },
      f: { hits: 1, misses: 1, ms: 0, timed: 0 },
      g: { hits: 1, misses: 0, ms: 0, timed: 0 },
    };
    // Promedio del texto: 1100 ms en 6 aciertos ≈ 183 ms; d va a 300 ms, más de 1,5 veces.
    expect(300 / (1100 / 6)).toBeGreaterThanOrEqual(SLOW_FACTOR);
    expect(keyHeatmap(keys)).toEqual([
      { key: 's', level: 'miss', misses: 2, meanMs: 200 },
      { key: 'f', level: 'miss', misses: 1, meanMs: null },
      { key: 'd', level: 'slow', misses: 0, meanMs: 300 },
      { key: 'a', level: 'ok', misses: 0, meanMs: 100 },
      { key: 'g', level: 'ok', misses: 0, meanMs: null },
    ]);
  });

  it('justo bajo el umbral no es lenta, y sin tiempos no hay lentas', () => {
    const keys: KeyStats = {
      a: { hits: 1, misses: 0, ms: 100, timed: 1 },
      b: { hits: 1, misses: 0, ms: 140, timed: 1 },
    };
    // Promedio 120: b está a 140/120 < 1,5.
    expect(keyHeatmap(keys).map((h) => h.level)).toEqual(['ok', 'ok']);
    expect(keyHeatmap({ a: { hits: 1, misses: 0, ms: 0, timed: 0 } })).toEqual([{ key: 'a', level: 'ok', misses: 0, meanMs: null }]);
    expect(keyHeatmap({})).toEqual([]);
  });

  it('heatSummary resume el resultado para anunciarlo: la consistencia y cuántas teclas tuvieron errores', () => {
    // 10 tiempos parejos de 100 ms, una x donde tocaba la b y otra donde tocaba el espacio.
    const s = typeAll('abcd efghij', ['a', 'x', 'b', 'c', 'd', 'x', ' ', 'e', 'f', 'g', 'h', 'i', 'j'], 100);
    expect(s.intervals).toHaveLength(MIN_CONSISTENCY_SAMPLES - 2);
    expect(heatSummary(s)).toBe('Consistencia sin medir. 2 teclas con errores.');
    const parejo = typeAll('abcdefghijk', [...'abcdefghijk'], 100);
    expect(heatSummary(parejo)).toBe('Consistencia 100 %. Sin teclas con errores.');
    const uno = typeAll('abcdefghijkl', ['a', 'x', ...'bcdefghijkl'], 100);
    expect(heatSummary(uno)).toBe('Consistencia 100 %. 1 tecla con errores.');
  });
});
