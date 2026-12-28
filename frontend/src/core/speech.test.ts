import { describe, expect, it } from 'vitest';
import { pickSpanishVoice, type VoiceLike } from './speech';

const v = (name: string, lang: string, localService = true, isDefault = false): VoiceLike => ({ name, lang, localService, default: isDefault });

describe('pickSpanishVoice', () => {
  it('sin voces, o sin ninguna en español, no elige nada', () => {
    expect(pickSpanishVoice([], ['es-CL'])).toBeNull();
    expect(pickSpanishVoice([v('Samantha', 'en-US'), v('Thomas', 'fr-FR')], ['es-CL'])).toBeNull();
  });

  it('nunca elige una voz que lee en un servidor (localService falso): el texto no sale del dispositivo', () => {
    expect(pickSpanishVoice([v('Google español', 'es-ES', false)], ['es-ES'])).toBeNull();
    const local = v('Mónica', 'es-ES');
    expect(pickSpanishVoice([v('Google español', 'es-ES', false), local], ['es-ES'])).toBe(local);
  });

  it('prefiere la voz del idioma del sistema, en el orden del sistema', () => {
    const cl = v('Chile', 'es-CL');
    const mx = v('México', 'es-MX');
    const es = v('España', 'es-ES');
    expect(pickSpanishVoice([es, mx, cl], ['es-MX', 'es-CL'])).toBe(mx);
    expect(pickSpanishVoice([es, mx, cl], ['en-US', 'es-ES'])).toBe(es);
  });

  it('compara el idioma sin mayúsculas y con guion bajo (Android dice es_US)', () => {
    const us = v('Estados Unidos', 'es_US');
    expect(pickSpanishVoice([v('España', 'es-ES'), us], ['ES-us'])).toBe(us);
  });

  it('sin la del sistema, sigue un orden fijo: es-CL, es-419, es-US, es-MX, las demás de América, es-ES', () => {
    const voices = [v('España', 'es-ES'), v('Argentina', 'es-AR'), v('México', 'es-MX'), v('EE. UU.', 'es-US'), v('Latina', 'es-419'), v('Chile', 'es-CL')];
    const order: string[] = [];
    let left = voices;
    while (left.length) {
      const pick = pickSpanishVoice(left, ['en-US']);
      if (!pick) break;
      order.push(pick.lang);
      left = left.filter((x) => x !== pick);
    }
    expect(order).toEqual(['es-CL', 'es-419', 'es-US', 'es-MX', 'es-AR', 'es-ES']);
  });

  it('un sistema en «es» a secas no gana sobre el orden fijo, pero sí sobre otro idioma', () => {
    expect(pickSpanishVoice([v('España', 'es-ES'), v('Chile', 'es-CL')], ['es'])?.lang).toBe('es-CL');
    expect(pickSpanishVoice([v('Genérica', 'es')], ['en-US'])?.lang).toBe('es');
  });

  it('con dos voces del mismo idioma, la predeterminada y después por nombre: el mismo resultado siempre', () => {
    const a = v('Ana', 'es-CL');
    const b = v('Beatriz', 'es-CL', true, true);
    expect(pickSpanishVoice([a, b], [])).toBe(b);
    const c = v('Carla', 'es-CL');
    expect(pickSpanishVoice([c, a], [])).toBe(a);
    expect(pickSpanishVoice([a, c], [])).toBe(a);
  });

  it('no confunde otros idiomas que empiezan con «es» (estonio, et; ni «est»)', () => {
    expect(pickSpanishVoice([v('Estonia', 'et-EE'), v('Raro', 'est')], ['es-CL'])).toBeNull();
  });
});
