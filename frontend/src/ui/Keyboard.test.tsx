// @vitest-environment jsdom
// Las dos distribuciones del teclado de la pantalla (#238): cada carácter que piden las semillas tiene tecla y dedo en
// las dos, y las teclas que cambian de lugar entre Latinoamérica y España se dibujan y se nombran donde van.

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { KEYBOARD_LAYOUTS, type KeyboardLayout } from '../core/keyboardLayout';
import { axeViolations } from '../test/utils';
import { Keyboard, KeyboardLayoutContext, KeyHeatmap, planFor } from './Keyboard';

const SEEDS = resolve(__dirname, '../../../backend/content/seeds');

/** Lo que se tipea en una semilla: el texto de cada ejercicio de mecanografía y de cada paso de una animación de teclado. */
function typedTexts(node: unknown, out: string[] = []): string[] {
  if (Array.isArray(node)) for (const x of node) typedTexts(x, out);
  else if (node && typeof node === 'object') {
    const o = node as Record<string, unknown>;
    if (o.kind === 'typing' && typeof o.text === 'string') out.push(o.text);
    if (o.kind === 'typing' && Array.isArray(o.steps)) for (const s of o.steps as { text?: unknown }[]) if (typeof s.text === 'string') out.push(s.text);
    for (const v of Object.values(o)) typedTexts(v, out);
  }
  return out;
}

const seed = (file: string) => JSON.parse(readFileSync(resolve(SEEDS, file), 'utf8'));

function hintFor(ch: string, layout: KeyboardLayout) {
  const { unmount } = render(
    <KeyboardLayoutContext.Provider value={layout}>
      <Keyboard next={ch} hintId="hint" />
    </KeyboardLayoutContext.Provider>,
  );
  const text = document.getElementById('hint')!.textContent;
  unmount();
  return text;
}

describe('las dos distribuciones del teclado (#238)', () => {
  const typing = [...new Set(typedTexts(seed('mecanografia.json')).join(''))];

  it('la pista de mecanografía trae textos, con tildes, ñ y signos', () => {
    // El control positivo: si el recorrido no encontrara los textos, la prueba de abajo pasaría sin mirar nada.
    expect(typing.length).toBeGreaterThan(80);
    for (const ch of ['á', 'ñ', 'ü', '¿', '¡', '[', '{', '\\', '|']) expect(typing).toContain(ch);
  });

  it.each(KEYBOARD_LAYOUTS)('cada carácter de mecanografia.json tiene tecla y dedo en «%s»', (layout) => {
    expect(typing.filter((ch) => planFor(ch, layout).finger === null)).toEqual([]);
  });

  it.each(KEYBOARD_LAYOUTS)('cada carácter que se tipea en las demás semillas también, en «%s»', (layout) => {
    const all = [...new Set(readdirSync(SEEDS).filter((f) => f.endsWith('.json') && f !== 'order.json').flatMap((f) => typedTexts(seed(f))).join(''))];
    expect(all.filter((ch) => planFor(ch, layout).finger === null)).toEqual([]);
  });

  it('las mismas letras van con el mismo dedo en las dos', () => {
    for (const ch of 'abcdefghijklmnopqrstuvwxyzñ0123456789 ,.-') expect(planFor(ch, 'es').finger, ch).toBe(planFor(ch, 'latam').finger);
  });

  it('las teclas que cambian dicen su dedo y su modificador en cada una', () => {
    const cases: [string, string, string][] = [
      // [carácter, Latinoamérica, España]
      ['@', 'Meñique izquierdo, con AltGr', 'Anular izquierdo, con AltGr'],
      ['¡', 'Meñique derecho, con Mayús izquierda', 'Meñique derecho'],
      ['¿', 'Meñique derecho', 'Meñique derecho, con Mayús izquierda'],
      ['{', 'Meñique derecho', 'Meñique derecho, con AltGr'],
      ['[', 'Meñique derecho, con Mayús izquierda', 'Meñique derecho, con AltGr'],
      ['|', 'Meñique izquierdo', 'Meñique izquierdo, con AltGr'],
      ['#', 'Medio izquierdo, con Mayús derecha', 'Medio izquierdo, con AltGr'],
      ['\\', 'Meñique derecho, con AltGr', 'Meñique izquierdo, con AltGr'],
      ['á', 'Primero la tilde, luego la letra · Meñique izquierdo', 'Primero la tilde, luego la letra · Meñique izquierdo'],
    ];
    for (const [ch, latam, es] of cases) {
      expect(hintFor(ch, 'latam'), `${ch} latam`).toBe(latam);
      expect(hintFor(ch, 'es'), `${ch} es`).toBe(es);
    }
  });

  it('la ç y el € solo están en el de España; el ° solo en el latinoamericano', () => {
    expect(hintFor('ç', 'es')).toBe('Meñique derecho');
    expect(hintFor('Ç', 'es')).toBe('Meñique derecho, con Mayús izquierda');
    expect(hintFor('€', 'es')).toBe('Medio izquierdo, con AltGr');
    expect(hintFor('ç', 'latam')).toBe('Esta tecla no está en el teclado de la pantalla');
    expect(hintFor('°', 'es')).toBe('Esta tecla no está en el teclado de la pantalla');
    expect(hintFor('°', 'latam')).toBe('Meñique izquierdo, con Mayús derecha');
  });

  it('dibuja las teclas de la distribución elegida y, fuera de la app, la latinoamericana', async () => {
    const keys = () => [...document.querySelectorAll('.keyboard .kb-key')].map((k) => k.lastElementChild!.textContent);
    const { unmount } = render(<Keyboard next="a" />);
    expect(keys()).toContain('}');
    expect(keys()).not.toContain('Ç');
    unmount();
    render(
      <main>
        <KeyboardLayoutContext.Provider value="es">
          <Keyboard next="ç" />
        </KeyboardLayoutContext.Provider>
      </main>,
    );
    expect(keys()).toContain('Ç');
    expect(keys()).toContain('º');
    expect(keys()).not.toContain('}');
    expect(document.querySelector('.kb-key.on')!.lastElementChild!.textContent).toBe('Ç');
    expect(await axeViolations()).toEqual([]);
  });

  it('el mapa de calor pinta la tecla de la distribución elegida', () => {
    render(
      <KeyboardLayoutContext.Provider value="es">
        <KeyHeatmap heat={[{ key: 'ç', level: 'miss', misses: 2, meanMs: null }]} consistency={null} />
      </KeyboardLayoutContext.Provider>,
    );
    const miss = [...document.querySelectorAll('.kb-map .heat-miss')].map((k) => k.textContent);
    expect(miss).toEqual(['Ç']);
    expect(screen.getByText(/Con errores:/)).toHaveTextContent('ç 2 veces');
  });
});
