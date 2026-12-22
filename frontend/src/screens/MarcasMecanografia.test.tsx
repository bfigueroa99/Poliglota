// @vitest-environment jsdom
// Las marcas personales de la mecanografía libre (issue #178): una por tipo de texto, se ven en la pestaña, se guardan
// en el dispositivo y se celebran al superarlas. El tiempo es falso: `performance.now` devuelve un reloj que la prueba
// mueve, así que los PPM de cada carrera son exactos.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadTypingRecords, saveTypingRecords } from '../core/storage';
import type { Track } from '../core/types';
import { CODE_WORLD } from '../core/typing';
import { axeViolations, renderApp, seedProgress, typed } from '../test/utils';
import { play } from '../ui/sound';

vi.mock('../ui/sound', () => ({ play: vi.fn() }));

/** 25 caracteres: a una tecla cada 300 ms, 24 intervalos son 7,2 s y dan 25/5/(7,2/60) ≈ 41,7 → 42 PPM. */
const TEXT = 'hola mundo, que tal todo.';

/** Los textos de la pista de mecanografía, separados como en la pestaña: los del mundo de código y los demás. */
const track = JSON.parse(readFileSync(resolve(__dirname, '../../../backend/content/seeds/mecanografia.json'), 'utf8')) as Track;
const textsOf = (code: boolean) =>
  track.worlds.filter((w) => (w.id === CODE_WORLD) === code).flatMap((w) => w.levels.flatMap((l) => l.exercises.flatMap((e) => (e.kind === 'typing' ? [e.text] : []))));

let clock = 0;

beforeEach(() => {
  clock = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.mocked(play).mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function openTyping() {
  seedProgress();
  const user = userEvent.setup();
  renderApp('#practica');
  await user.click(screen.getByRole('tab', { name: 'Mecanografía' }));
  return { user, panel: screen.getByRole('tabpanel', { name: 'Mecanografía' }) };
}

/** Escribe `text` en el ejercicio abierto, una tecla cada `every` ms; `wrong` mete esa cantidad de errores al principio. */
async function typeIt(user: ReturnType<typeof userEvent.setup>, text: string, every: number, wrong = 0) {
  for (let i = 0; i < wrong; i++) await user.keyboard('x');
  for (const ch of text) {
    await user.keyboard(typed(ch));
    act(() => {
      clock += every;
    });
  }
}

/** Escribe el texto propio. */
async function race(user: ReturnType<typeof userEvent.setup>, panel: HTMLElement, every: number, wrong = 0) {
  await user.type(within(panel).getByRole('textbox', { name: 'Tu texto para escribir' }), TEXT);
  await user.click(within(panel).getByRole('button', { name: 'Usar mi texto' }));
  // La región que anuncia la marca ya está antes de terminar, vacía: así el lector de pantalla la lee al llenarse.
  expect(within(panel).getByRole('status', { name: 'Tu marca' })).toHaveTextContent('');
  await typeIt(user, TEXT, every, wrong);
}

const marks = (panel: HTMLElement) =>
  within(within(panel).getByRole('list', { name: 'Tus marcas' }))
    .getAllByRole('listitem')
    .map((li) => li.textContent);

const status = (panel: HTMLElement) => within(panel).getByRole('status', { name: 'Tu marca' });

/** El texto del ejercicio abierto, como lo lee el lector de pantalla. */
const current = (panel: HTMLElement) => within(panel).getByText(/^Texto a escribir: /).textContent!.replace(/^Texto a escribir: /, '');

describe('las marcas de la mecanografía libre', () => {
  it('la primera carrera deja la marca de su tipo de texto, se anuncia y se ve en la lista', async () => {
    const { user, panel } = await openTyping();
    expect(marks(panel)).toEqual(['Palabras: sin marca todavía', 'Código: sin marca todavía', 'Tus textos: sin marca todavía', 'Teclas débiles: sin marca todavía']);

    await race(user, panel, 300);
    await waitFor(() => expect(status(panel)).toHaveTextContent('Primera marca en Tus textos: 42 PPM con 100 % de precisión.'));
    expect(marks(panel)[2]).toBe('Tus textos: 42 PPM · 100 %');
    expect(loadTypingRecords()).toEqual({ propio: { wpm: 42, accuracy: 1 } });
    expect(play).toHaveBeenLastCalledWith('good');
    expect(await axeViolations()).toEqual([]);
  });

  it('un texto al azar de código cuenta para la marca de código, y uno de palabras para la de palabras', async () => {
    const { user, panel } = await openTyping();
    const code = within(panel).getByRole('button', { name: 'Código al azar' });
    await waitFor(() => expect(code).toBeEnabled());
    // Varios sorteos: cada uno sale de los textos del mundo de código, y hay más de dos para elegir.
    const seen = new Set<string>();
    for (const r of [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9]) {
      vi.spyOn(Math, 'random').mockReturnValue(r);
      await user.click(code);
      seen.add(current(panel));
    }
    for (const t of seen) expect(textsOf(true)).toContain(t);
    expect(seen.size).toBeGreaterThan(2);

    const text = current(panel);
    await typeIt(user, text, 300);
    await waitFor(() => expect(status(panel)).toHaveTextContent(/^Primera marca en Código: \d+ PPM con 100 % de precisión\.$/));
    expect(marks(panel)[1]).toMatch(/^Código: \d+ PPM · 100 %$/);
    expect(Object.keys(loadTypingRecords())).toEqual(['codigo']);

    vi.spyOn(Math, 'random').mockReturnValue(0);
    await user.click(within(panel).getByRole('button', { name: 'Un texto al azar' }));
    const words = current(panel);
    expect(textsOf(false)).toContain(words);
    await typeIt(user, words, 300);
    await waitFor(() => expect(status(panel)).toHaveTextContent(/^Primera marca en Palabras: /));
    expect(Object.keys(loadTypingRecords()).sort()).toEqual(['codigo', 'palabras']);
  });

  it('se celebra al superarla y, si no, dice cuánto hizo y cuál sigue siendo la marca', async () => {
    saveTypingRecords({ propio: { wpm: 30, accuracy: 0.97 } });
    const { user, panel } = await openTyping();
    expect(marks(panel)[2]).toBe('Tus textos: 30 PPM · 97 %');

    await race(user, panel, 300);
    const beaten = await within(status(panel)).findByText('¡Nueva marca en Tus textos! 42 PPM con 100 % de precisión (antes, 30 PPM con 97 %).');
    expect(beaten.tagName).toBe('STRONG');
    expect(marks(panel)[2]).toBe('Tus textos: 42 PPM · 100 %');
    expect(play).toHaveBeenLastCalledWith('win');
    expect(await axeViolations()).toEqual([]);

    // Otra vez el mismo texto, más lento: 25/5/(24·0,5/60) = 25 PPM.
    await user.click(within(panel).getByRole('button', { name: 'Escribirlo otra vez' }));
    await typeIt(user, TEXT, 500);
    await waitFor(() => expect(status(panel)).toHaveTextContent('Esta vez, 25 PPM con 100 % de precisión. Tu marca en Tus textos sigue en 42 PPM con 100 %.'));
    expect(play).toHaveBeenLastCalledWith('good');
    expect(loadTypingRecords()).toEqual({ propio: { wpm: 42, accuracy: 1 } });
  });

  it('con poca precisión no cuenta, y lo dice', async () => {
    const { user, panel } = await openTyping();
    // Dos errores en 27 teclas: 93 %.
    await race(user, panel, 300, 2);
    await waitFor(() => expect(status(panel)).toHaveTextContent('Esta vez, 42 PPM con 93 % de precisión: la marca cuenta desde 95 % de precisión.'));
    expect(marks(panel)[2]).toBe('Tus textos: sin marca todavía');
    expect(loadTypingRecords()).toEqual({});
  });
});
