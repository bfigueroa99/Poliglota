// @vitest-environment jsdom
// Las marcas personales de la mecanografía libre (issue #178): una por tipo de texto, se ven en la pestaña, se guardan
// en el dispositivo y se celebran al superarlas. El tiempo es falso: `performance.now` devuelve un reloj que la prueba
// mueve, así que los PPM de cada carrera son exactos.

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadTypingRecords, saveTypingRecords } from '../core/storage';
import { axeViolations, renderApp, seedProgress, typed } from '../test/utils';

/** 25 caracteres: a una tecla cada 300 ms, 24 intervalos son 7,2 s y dan 25/5/(7,2/60) ≈ 41,7 → 42 PPM. */
const TEXT = 'hola mundo, que tal todo.';

let clock = 0;

beforeEach(() => {
  clock = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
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

/** Escribe el texto propio, una tecla cada `every` ms; `wrong` mete esa cantidad de errores al principio. */
async function race(user: ReturnType<typeof userEvent.setup>, panel: HTMLElement, every: number, wrong = 0) {
  await user.type(within(panel).getByRole('textbox', { name: 'Tu texto para escribir' }), TEXT);
  await user.click(within(panel).getByRole('button', { name: 'Usar mi texto' }));
  for (let i = 0; i < wrong; i++) await user.keyboard('x');
  for (const ch of TEXT) {
    await user.keyboard(typed(ch));
    act(() => {
      clock += every;
    });
  }
}

const marks = (panel: HTMLElement) =>
  within(within(panel).getByRole('list', { name: 'Tus marcas' }))
    .getAllByRole('listitem')
    .map((li) => li.textContent);

describe('las marcas de la mecanografía libre', () => {
  it('la primera carrera deja la marca de su tipo de texto, y se ve en la lista', async () => {
    const { user, panel } = await openTyping();
    expect(marks(panel)).toEqual(['Palabras: sin marca todavía', 'Código: sin marca todavía', 'Tus textos: sin marca todavía', 'Teclas débiles: sin marca todavía']);
    // El código tiene su propio botón (y su propia marca): los textos del mundo para programadores.
    const code = within(panel).getByRole('button', { name: 'Código al azar' });
    await waitFor(() => expect(code).toBeEnabled());
    await user.click(code);
    expect(within(panel).getByText(/^Texto a escribir: /)).toHaveTextContent(/[{}()=:]/);

    await race(user, panel, 300);
    expect(await within(panel).findByText('Primera marca en Tus textos: 42 PPM con 100 % de precisión.')).toBeInTheDocument();
    expect(marks(panel)[2]).toBe('Tus textos: 42 PPM · 100 %');
    expect(loadTypingRecords()).toEqual({ propio: { wpm: 42, accuracy: 1 } });
    expect(await axeViolations()).toEqual([]);
  });

  it('se celebra al superarla y, si no, dice cuánto hizo y cuál sigue siendo la marca', async () => {
    saveTypingRecords({ propio: { wpm: 30, accuracy: 0.97 } });
    const { user, panel } = await openTyping();
    expect(marks(panel)[2]).toBe('Tus textos: 30 PPM · 97 %');

    await race(user, panel, 300);
    const beaten = await within(panel).findByText('¡Nueva marca en Tus textos! 42 PPM con 100 % de precisión (antes, 30 PPM con 97 %).');
    expect(beaten.tagName).toBe('STRONG');
    expect(marks(panel)[2]).toBe('Tus textos: 42 PPM · 100 %');
    expect(await axeViolations()).toEqual([]);

    // Otra vez el mismo texto, más lento: 25/5/(24·0,5/60) = 25 PPM.
    await user.click(within(panel).getByRole('button', { name: 'Escribirlo otra vez' }));
    for (const ch of TEXT) {
      await user.keyboard(typed(ch));
      act(() => {
        clock += 500;
      });
    }
    expect(await within(panel).findByText('Esta vez, 25 PPM con 100 % de precisión. Tu marca en Tus textos sigue en 42 PPM con 100 %.')).toBeInTheDocument();
    expect(loadTypingRecords()).toEqual({ propio: { wpm: 42, accuracy: 1 } });
  });

  it('con poca precisión no cuenta, y lo dice', async () => {
    const { user, panel } = await openTyping();
    // Dos errores en 27 teclas: 93 %.
    await race(user, panel, 300, 2);
    expect(await within(panel).findByText('Esta vez, 42 PPM con 93 % de precisión: la marca cuenta desde 95 % de precisión.')).toBeInTheDocument();
    expect(marks(panel)[2]).toBe('Tus textos: sin marca todavía');
    expect(loadTypingRecords()).toEqual({});
  });
});
