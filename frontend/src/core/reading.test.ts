import { describe, expect, it } from 'vitest';
import { chooseReading, DEFAULT_READING, newerReading, parseReading, readingOf, reducesMotion, wantsContrast } from './reading';

const AT = '2026-12-23T12:00:00.000Z';

describe('los ajustes de lectura (#237)', () => {
  it('sin nada guardado valen los de entrada: letra normal, y movimiento y contraste según el sistema', () => {
    expect(readingOf(undefined)).toEqual({ size: 'normal', motion: 'auto', contrast: 'auto' });
    expect(DEFAULT_READING).toEqual({ size: 'normal', motion: 'auto', contrast: 'auto' });
  });

  it('cambiar uno conserva los otros y anota cuándo', () => {
    const big = chooseReading(undefined, { size: 'xlarge' }, new Date(AT));
    expect(big).toEqual({ size: 'xlarge', motion: 'auto', contrast: 'auto', at: AT });
    const later = new Date('2026-12-24T08:00:00.000Z');
    expect(chooseReading(big, { motion: 'reduce' }, later)).toEqual({ size: 'xlarge', motion: 'reduce', contrast: 'auto', at: later.toISOString() });
  });

  it('«según el sistema» pregunta al sistema; «sí» y «no» mandan sobre él', () => {
    expect(reducesMotion('auto', true)).toBe(true);
    expect(reducesMotion('auto', false)).toBe(false);
    expect(reducesMotion('reduce', false)).toBe(true);
    expect(reducesMotion('full', true)).toBe(false);
  });

  it('el contraste: lo guardado sin él sigue al sistema; «sí» y «no» mandan sobre él', () => {
    const before = { size: 'large', motion: 'full', at: AT } as const;
    expect(readingOf(before)).toEqual({ size: 'large', motion: 'full', contrast: 'auto' });
    expect(parseReading({ ...before, contrast: 'more' })).toEqual({ ...before, contrast: 'more' });
    expect(wantsContrast('auto', true)).toBe(true);
    expect(wantsContrast('auto', false)).toBe(false);
    expect(wantsContrast('more', false)).toBe(true);
    expect(wantsContrast('normal', true)).toBe(false);
  });

  it('al fusionar dos dispositivos gana la elección más nueva', () => {
    const a = { size: 'large', motion: 'auto', at: '2026-12-20T10:00:00.000Z' } as const;
    const b = { size: 'normal', motion: 'reduce', at: '2026-12-21T10:00:00.000Z' } as const;
    expect(newerReading(a, b)).toBe(b);
    expect(newerReading(b, a)).toBe(b);
    expect(newerReading(a, undefined)).toBe(a);
    expect(newerReading(undefined, b)).toBe(b);
    expect(newerReading(undefined, undefined)).toBeUndefined();
  });

  it('se lee solo lo que el servidor aceptaría', () => {
    expect(parseReading({ size: 'large', motion: 'full', at: AT })).toEqual({ size: 'large', motion: 'full', at: AT });
    for (const bad of [
      null,
      'large',
      [],
      { size: 'large', motion: 'full' },
      { size: 'enorme', motion: 'full', at: AT },
      { size: 'large', motion: 'si', at: AT },
      { size: 'large', motion: 'full', contrast: 'alto', at: AT },
      { size: 'large', motion: 'full', contrast: null, at: AT },
      { size: 'large', motion: 'full', at: 'ayer' },
      // Con la forma de una fecha pero fuera del calendario: el servidor la rechaza, y con ella todo el progreso.
      { size: 'large', motion: 'full', at: '2026-02-30T12:00:00.000Z' },
      { size: 'large', motion: 'full', at: '2026-12-23T24:00:00.000Z' },
      { size: 'large', motion: 'full', at: AT + '0'.repeat(100) },
      { size: 'large', motion: 'full', at: AT, extra: 1 },
    ]) {
      expect(parseReading(bad), JSON.stringify(bad)).toBeNull();
    }
  });
});
