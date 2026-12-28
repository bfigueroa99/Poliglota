import { describe, expect, it } from 'vitest';
import { chooseLayout, layoutOf, newerKeyboard, parseKeyboard } from './keyboardLayout';
import { mergeProgress, emptyProgress } from './game';

const AT = '2026-12-23T12:00:00.000Z';

describe('la distribución del teclado (#238)', () => {
  it('sin elegir, es la latinoamericana', () => {
    expect(layoutOf(undefined)).toBe('latam');
    expect(layoutOf({ layout: 'es', at: AT })).toBe('es');
  });

  it('elegir anota cuándo', () => {
    expect(chooseLayout('es', new Date(AT))).toEqual({ layout: 'es', at: AT });
  });

  it('lee solo lo que el servidor acepta', () => {
    expect(parseKeyboard({ layout: 'es', at: AT })).toEqual({ layout: 'es', at: AT });
    expect(parseKeyboard({ layout: 'us', at: AT })).toBeNull();
    expect(parseKeyboard({ layout: 'es' })).toBeNull();
    expect(parseKeyboard({ layout: 'es', at: 'ayer' })).toBeNull();
    expect(parseKeyboard({ layout: 'es', at: AT, extra: 1 })).toBeNull();
    expect(parseKeyboard('es')).toBeNull();
    expect(parseKeyboard(['es'])).toBeNull();
    expect(parseKeyboard(null)).toBeNull();
  });

  it('de dos dispositivos gana la elección más nueva', () => {
    const old = { layout: 'latam' as const, at: '2026-12-01T10:00:00.000Z' };
    const now = { layout: 'es' as const, at: AT };
    expect(newerKeyboard(old, now)).toBe(now);
    expect(newerKeyboard(now, old)).toBe(now);
    expect(newerKeyboard(undefined, now)).toBe(now);
    expect(newerKeyboard(old, undefined)).toBe(old);
  });

  it('la fusión del progreso la conserva, y no la agrega si nadie la eligió', () => {
    const a = emptyProgress();
    const b = { ...emptyProgress(), keyboard: { layout: 'es' as const, at: AT } };
    expect(mergeProgress(a, b).keyboard).toEqual({ layout: 'es', at: AT });
    expect(mergeProgress(b, a).keyboard).toEqual({ layout: 'es', at: AT });
    expect('keyboard' in mergeProgress(a, emptyProgress())).toBe(false);
  });
});
