// @vitest-environment jsdom
// «Borrar mi cuenta» (#181): pregunta en la página, pide la contraseña y, si el servidor la borró, la tarjeta vuelve
// al formulario. Lo jugado en el navegador se borra también, salvo que se desmarque la casilla.

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axeViolations, FRIENDS_ROUTE, network, renderApp, seedProgress } from '../../test/utils';
import { deleteWarning } from './DeleteAccount';

type Route = NonNullable<typeof network.routes>[string];

function withAccount(deleteRoute: Route) {
  network.routes = {
    ...FRIENDS_ROUTE,
    'GET csrf/': () => ({ status: 204 }),
    'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ana' } } }),
    'GET progress/': () => ({ status: 200, json: { progress: null } }),
    'PUT progress/': (body) => ({ status: 200, json: { progress: (body as { progress: unknown }).progress, updated_at: '2026-12-23T00:00:00Z' } }),
    'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
    'POST auth/delete/': deleteRoute,
  };
}

async function openConfirm() {
  const user = userEvent.setup();
  renderApp('#perfil');
  const opener = await screen.findByRole('button', { name: 'Borrar mi cuenta' });
  opener.focus();
  await user.keyboard('{Enter}');
  const dialog = screen.getByRole('alertdialog', { name: 'Borrar mi cuenta' });
  return { user, opener, dialog };
}

describe('borrar la cuenta', () => {
  it('pregunta qué se borra, lleva el foco a la contraseña y «No, conservarla» no pide nada', async () => {
    seedProgress({ xp: 300 });
    withAccount(() => ({ status: 200, json: { user: null } }));
    const { user, opener, dialog } = await openConfirm();
    expect(dialog).toHaveAccessibleDescription(deleteWarning('ana', true));
    expect(within(dialog).getByRole('checkbox', { name: 'Borrar también lo jugado en este navegador' })).toBeChecked();
    expect(within(dialog).getByLabelText('Tu contraseña')).toHaveFocus();
    expect(opener).toHaveAttribute('aria-expanded', 'true');
    expect(await axeViolations()).toEqual([]);

    await user.tab();
    expect(within(dialog).getByRole('button', { name: 'No, conservarla' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    expect(opener).toHaveAttribute('aria-expanded', 'false');

    // Escape también cierra, y devuelve el foco al botón.
    await user.keyboard('{Enter}');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    expect(network.calls.some((c) => c.path === 'auth/delete/')).toBe(false);
  });

  it('sin contraseña no pide nada y lo dice junto al campo', async () => {
    seedProgress();
    withAccount(() => ({ status: 200, json: { user: null } }));
    const { user, dialog } = await openConfirm();
    await user.click(within(dialog).getByRole('button', { name: 'Sí, borrar mi cuenta' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Escribe tu contraseña para borrar la cuenta.');
    const field = within(dialog).getByLabelText('Tu contraseña');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription('Escribe tu contraseña para borrar la cuenta.');
    expect(field).toHaveFocus();
    expect(network.calls.some((c) => c.path === 'auth/delete/')).toBe(false);
    expect(await axeViolations()).toEqual([]);
  });

  it('con la contraseña mal, lo dice, vacía el campo y la cuenta sigue', async () => {
    seedProgress();
    withAccount(() => ({ status: 400, json: { errors: { password: ['La contraseña no es correcta.'] } } }));
    const { user, dialog } = await openConfirm();
    await user.keyboard('otra{Enter}');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('La contraseña no es correcta.');
    const field = within(dialog).getByLabelText('Tu contraseña');
    expect(field).toHaveValue('');
    expect(field).toHaveFocus();
    expect(screen.getByText(/Sesión iniciada como/)).toHaveTextContent('Sesión iniciada como ana');
    expect(network.calls.filter((c) => c.path === 'auth/delete/').map((c) => c.body)).toEqual([{ password: 'otra' }]);
    expect(await axeViolations()).toEqual([]);
  });

  it('sin conexión, dice que la cuenta sigue igual', async () => {
    seedProgress();
    withAccount(() => ({ status: 200, json: { user: null } }));
    const fetchStub = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      if (String(input).endsWith('auth/delete/')) throw new TypeError('Failed to fetch');
      return fetchStub(input, init);
    });
    const { user, dialog } = await openConfirm();
    await user.keyboard('caracol-azul-1987{Enter}');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'No se pudo hablar con el servidor: la cuenta sigue igual. Prueba de nuevo en un rato.',
    );
    expect(screen.getByText(/Sesión iniciada como/)).toBeInTheDocument();
  });

  it('con la contraseña bien, la borra: la tarjeta vuelve al formulario, dice «Cuenta borrada.» y borra lo jugado aquí', async () => {
    seedProgress({ xp: 300 });
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    withAccount(async () => {
      await gate;
      return { status: 200, json: { user: null } };
    });
    const { user, dialog } = await openConfirm();
    // La subida inicial termina antes de borrar: después, ninguna otra.
    await waitFor(() => expect(network.calls.some((c) => c.method === 'PUT')).toBe(true));
    const before = network.calls.length;
    await user.keyboard('caracol-azul-1987{Enter}');
    const card = screen.getByRole('heading', { level: 2, name: 'Cuenta' }).closest('section')!;
    await waitFor(() => expect(within(card).getByText('Borrando la cuenta…')).toBeInTheDocument());
    // Un segundo Enter mientras espera no envía otra vez.
    await user.keyboard('{Enter}');
    expect(await axeViolations()).toEqual([]);
    release();

    const heading = await screen.findByRole('heading', { level: 2, name: 'Cuenta' });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(within(heading.closest('section')!).getByRole('status')).toHaveTextContent('Cuenta borrada.');
    expect(screen.getByLabelText('Usuario')).toBeInTheDocument();
    expect(dialog).not.toBeInTheDocument();
    // El token CSRF fresco antes del POST, y un solo POST. La lista de amigos se pide sola tras cada subida.
    const mine = network.calls.slice(before).map((c) => `${c.method} ${c.path}`).filter((c) => c !== 'GET friends/');
    expect(mine.slice(0, 2)).toEqual(['GET csrf/', 'POST auth/delete/']);
    expect(mine.filter((c) => c === 'POST auth/delete/')).toHaveLength(1);
    // Con la casilla marcada (así viene), lo jugado en este navegador también se borra, y no se sube a ninguna parte.
    await waitFor(() => expect(JSON.parse(localStorage.getItem('poliglota:progreso:v1')!).xp).toBe(0));
    await new Promise((r) => setTimeout(r, 900)); // más que los 800 ms que espera una subida
    expect(network.calls.slice(before).some((c) => c.method === 'PUT')).toBe(false);
    expect(network.unhandled).toEqual([]);
    expect(await axeViolations()).toEqual([]);
  });

  it('sin la casilla, avisa que la próxima cuenta que entre se lleva lo jugado, y lo deja en el navegador', async () => {
    seedProgress({ xp: 300 });
    withAccount(() => ({ status: 200, json: { user: null } }));
    const { user, dialog } = await openConfirm();
    const box = within(dialog).getByRole('checkbox', { name: 'Borrar también lo jugado en este navegador' });
    await user.click(box);
    expect(box).not.toBeChecked();
    expect(dialog).toHaveAccessibleDescription(deleteWarning('ana', false));
    expect(dialog).toHaveTextContent('la próxima cuenta que entre aquí se lo lleva');
    expect(await axeViolations()).toEqual([]);

    await user.type(within(dialog).getByLabelText('Tu contraseña'), 'caracol-azul-1987{Enter}');
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Cuenta' })).toHaveFocus());
    expect(JSON.parse(localStorage.getItem('poliglota:progreso:v1')!).xp).toBe(300);
    expect(screen.getByText(/300 XP en total/)).toBeInTheDocument();
  });

  it('al cerrar la pregunta, la casilla vuelve a venir marcada', async () => {
    seedProgress();
    withAccount(() => ({ status: 200, json: { user: null } }));
    const { user, opener, dialog } = await openConfirm();
    await user.click(within(dialog).getByRole('checkbox', { name: 'Borrar también lo jugado en este navegador' }));
    await user.click(within(dialog).getByRole('button', { name: 'No, conservarla' }));
    await user.click(opener);
    expect(screen.getByRole('checkbox', { name: 'Borrar también lo jugado en este navegador' })).toBeChecked();
  });
});
