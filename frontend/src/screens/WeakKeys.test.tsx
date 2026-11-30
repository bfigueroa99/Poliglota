// @vitest-environment jsdom
// Teclas débiles en la pestaña Mecanografía de Práctica: aparecen después de escribir lo suficiente, se dicen con
// texto (no solo con color) y se practican con palabras de la pista que las tienen.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { loadKeyStats } from '../core/storage';
import { axeViolations, renderApp, seedProgress } from '../test/utils';

describe('teclas débiles', () => {
  it('aparecen después de escribir lo suficiente, y se practican', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderApp('#practica');
    await user.click(screen.getByRole('tab', { name: 'Mecanografía' }));
    const panel = screen.getByRole('tabpanel', { name: 'Mecanografía' });
    expect(within(panel).getByText('Escribe un poco más para saber cuáles te cuestan: cada tecla necesita al menos 10 pulsaciones.')).toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: 'Practicar estas teclas' })).not.toBeInTheDocument();

    // Diez veces «asdf», con un error justo antes de cada f.
    await user.type(within(panel).getByRole('textbox', { name: 'Tu texto para escribir' }), Array(10).fill('asdf').join(' '));
    await user.click(within(panel).getByRole('button', { name: 'Usar mi texto' }));
    expect(screen.getByRole('textbox', { name: 'Escribe el texto' })).toHaveFocus();
    await user.keyboard(Array(10).fill('asdxf').join(' '));

    const list = await within(panel).findByRole('list', { name: 'Tus teclas débiles' });
    const items = within(list).getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toHaveLength(3);
    // Cada f vino después de un error: no hay un tiempo limpio que medir, solo los errores.
    expect(items[0]).toBe('f: 50 % de errores');
    expect(items[1]).toMatch(/^[asd]: 0 % de errores · \d+ ms en promedio$/);
    expect(Object.keys(loadKeyStats()).sort()).toEqual(['a', 'd', 'f', 's']);
    expect(await axeViolations()).toEqual([]);

    // La práctica arma un texto con palabras de la pista que tienen esas teclas, y el teclado las marca con texto.
    await user.click(within(panel).getByRole('button', { name: 'Practicar estas teclas' }));
    expect(screen.getByRole('textbox', { name: 'Escribe el texto' })).toHaveFocus();
    expect(within(panel).getByText(/^Texto a escribir: /)).toHaveTextContent(/f/);
    expect(within(panel).getByText(/^Con rayas en el teclado: tus teclas débiles \(f, [asd], [asd]\)\.$/)).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });
});
