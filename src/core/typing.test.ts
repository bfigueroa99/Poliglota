import { describe, expect, it } from 'vitest';
import { startTyping, typeKey, typingStats, typingVerdict } from './typing';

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
