// @vitest-environment jsdom
// El ajuste «Teclado: Latinoamérica / España» (#238), como lo usa el jugador: en la mecanografía, junto al teclado, y
// en el perfil. Lo elegido cambia el teclado dibujado y el dedo de cada tecla, se guarda en el progreso y no cambia el
// texto a escribir.

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axeViolations, renderApp, savedProgress, seedProgress } from '../test/utils';

const TEXT = '¡ça va!';

async function openTyping() {
  const user = userEvent.setup();
  renderApp('#practica');
  await user.click(screen.getByRole('tab', { name: 'Mecanografía' }));
  const panel = screen.getByRole('tabpanel', { name: 'Mecanografía' });
  await user.type(within(panel).getByRole('textbox', { name: 'Tu texto para escribir' }), TEXT);
  await user.click(within(panel).getByRole('button', { name: 'Usar mi texto' }));
  return { user, panel };
}

/** Lo que dice el teclado de la pantalla de la tecla que sigue (lo mismo que oye el lector, por `aria-describedby`). */
const hint = (panel: HTMLElement) => panel.querySelector('.kb-hint')!.textContent;

describe('la distribución del teclado (#238)', () => {
  it('en la mecanografía se elige junto al teclado: cambia la tecla y el dedo, el foco vuelve al texto y se guarda', async () => {
    seedProgress();
    const { user, panel } = await openTyping();
    const layout = within(panel).getByRole('combobox', { name: 'Teclado' });
    expect(layout).toHaveValue('latam');
    expect(within(layout).getAllByRole('option').map((o) => o.textContent)).toEqual(['Latinoamérica', 'España']);
    // En el latinoamericano el ¡ es Mayús + la tecla del ¿; en el de España tiene tecla propia.
    expect(hint(panel)).toBe('Meñique derecho, con Mayús izquierda');

    await user.selectOptions(layout, 'España');
    expect(hint(panel)).toBe('Meñique derecho');
    expect(within(panel).getByRole('textbox', { name: 'Escribe el texto' })).toHaveFocus();
    expect(layout).toHaveAccessibleDescription(/Las lecciones y sus preguntas siguen nombrando las teclas del latinoamericano/);
    expect(savedProgress().keyboard).toMatchObject({ layout: 'es' });
    // El texto no cambia: lo mismo de antes, para escribir.
    expect(within(panel).getByText(/^Texto a escribir: /)).toHaveTextContent(`Texto a escribir: ${TEXT}`);
    expect(await axeViolations()).toEqual([]);

    // Se sigue escribiendo, y la ç (que no está en el latinoamericano) tiene su tecla.
    await user.keyboard('¡');
    await waitFor(() => expect(hint(panel)).toBe('Meñique derecho'));
    expect(within(panel).getByRole('textbox', { name: 'Escribe el texto' })).toHaveFocus();
    await user.keyboard('ç');
    expect(hint(panel)).toBe('Meñique izquierdo');
    expect([...panel.querySelectorAll('.tc.done')].map((c) => c.textContent)).toEqual(['¡', 'ç']);
  });

  it('en el perfil, con lo guardado, y la mecanografía lo usa', async () => {
    seedProgress({ xp: 300, keyboard: { layout: 'es', at: '2026-12-23T12:00:00.000Z' } });
    const user = userEvent.setup();
    const { unmount } = renderApp('#perfil');
    const layout = screen.getByRole('combobox', { name: 'Teclado' });
    expect(layout).toHaveValue('es');
    expect(await axeViolations()).toEqual([]);
    await user.selectOptions(layout, 'Latinoamérica');
    expect(savedProgress().keyboard).toMatchObject({ layout: 'latam' });
    expect(layout).not.toHaveAccessibleDescription();
    await user.selectOptions(layout, 'España');
    unmount();

    const { panel } = await openTyping();
    expect(within(panel).getByRole('combobox', { name: 'Teclado' })).toHaveValue('es');
    expect(hint(panel)).toBe('Meñique derecho');
  });
});
