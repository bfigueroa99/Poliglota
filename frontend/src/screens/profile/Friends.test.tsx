// @vitest-environment jsdom
// La racha con amigos en el perfil (issue #181): invitar con un código, aceptar viendo quién es, y dejar o bloquear. El
// servidor de la prueba guarda la lista y responde como friends/views.py.

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FriendsList } from '../../api';
import { dayOf } from '../../core/game';
import { axeViolations, network, renderApp, seedProgress } from '../../test/utils';

const DAY = `?day=${dayOf(new Date())}`;
const EMPTY: FriendsList = { friends: [], requests: [], sent: [], invite: null, blocked: [], limit: 5 };

let list: FriendsList;

/** Un servidor con la sesión de ana, su lista (`list`) y las rutas de más que pida la prueba. */
function serve(extra: NonNullable<typeof network.routes> = {}) {
  network.routes = {
    'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ana' } } }),
    'GET csrf/': () => ({ status: 204 }),
    'GET progress/': () => ({ status: 200, json: { progress: null, updated_at: null } }),
    'PUT progress/': (body) => ({ status: 200, json: { ...(body as object), updated_at: '2026-12-22T12:00:00Z' } }),
    'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
    [`GET friends/${DAY}`]: () => ({ status: 200, json: list }),
    ...extra,
  };
}

/** Una ruta que cambia la lista y la contesta. */
const change = (patch: Partial<FriendsList>, status = 200) => () => {
  list = { ...list, ...patch };
  return { status, json: list };
};

async function openFriends() {
  const user = userEvent.setup();
  renderApp('#perfil');
  const card = await screen.findByRole('region', { name: 'Racha con amigos' });
  await within(card).findByRole('button', { name: 'Enviar solicitud' });
  return { user, card };
}

beforeEach(() => {
  seedProgress();
  list = EMPTY;
});

describe('la racha con amigos', () => {
  it('sin cuenta no aparece ni se pide nada', async () => {
    serve({ 'GET auth/me/': () => ({ status: 200, json: { user: null } }) });
    renderApp('#perfil');
    expect(await screen.findByLabelText('Usuario')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Racha con amigos' })).not.toBeInTheDocument();
    expect(network.calls.some((c) => c.path.startsWith('friends/'))).toBe(false);
  });

  it('antes de compartir nada, dice qué verá la otra persona y con qué nombre', async () => {
    serve();
    const { card } = await openFriends();
    expect(card).toHaveTextContent('Los dos tienen que aceptar');
    expect(card).toHaveTextContent('solo el nombre de usuario');
    expect(card).toHaveTextContent('verá tu nombre de usuario (ana)');
    expect(await axeViolations()).toEqual([]);
  });

  it('muestra la racha compartida y si hoy ya jugaron los dos, sin nada más de la otra persona', async () => {
    list = {
      ...EMPTY,
      friends: [
        { id: 'f1', username: 'beto', days: 12, today: true },
        { id: 'f2', username: 'cami', days: 1, today: false },
        { id: 'f3', username: 'dani', days: 0, today: false },
      ],
    };
    serve();
    const { card } = await openFriends();
    const rows = within(within(card).getByRole('list', { name: 'Con quién compartes la racha' })).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('betoRacha de 12 díasHoy ya jugaron los dos.');
    expect(rows[1]).toHaveTextContent('camiRacha de 1 díaSuma otro cuando los dos jueguen hoy.');
    expect(rows[2]).toHaveTextContent('daniTodavía sin rachaEmpieza el día en que jueguen los dos.');
    expect(await axeViolations()).toEqual([]);
  });

  it('crea un código para copiar, dice hasta cuándo sirve y se puede anular', async () => {
    serve({
      [`POST friends/invite/${DAY}`]: change({ invite: { code: 'ABCDE23456', expiresAt: '2026-12-29T15:00:00Z' } }, 201),
      [`DELETE friends/invite/${DAY}`]: change({ invite: null }),
    });
    const { user, card } = await openFriends();
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await user.click(within(card).getByRole('button', { name: 'Crear un código' }));
    expect(await within(card).findByText('ABCDE-23456')).toBeInTheDocument();
    expect(card).toHaveTextContent('Sirve una vez y vence el 29 de diciembre.');
    // El botón que se apretó ya no está: el foco pasa a lo que sigue.
    expect(within(card).getByRole('button', { name: 'Copiar código' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(write).toHaveBeenCalledWith('ABCDE-23456');
    expect(await axeViolations()).toEqual([]);
    await user.click(within(card).getByRole('button', { name: 'Anular el código' }));
    expect(await within(card).findByRole('button', { name: 'Crear un código' })).toHaveFocus();
  });

  it('una solicitud muestra quién es, y aceptarla empieza la racha', async () => {
    list = { ...EMPTY, requests: [{ id: 'r1', username: 'beto' }] };
    serve({ [`POST friends/r1/accept/${DAY}`]: change({ requests: [], friends: [{ id: 'r1', username: 'beto', days: 1, today: true }] }) });
    const { user, card } = await openFriends();
    expect(card).toHaveTextContent('beto quiere compartir la racha contigo.');
    expect(await axeViolations()).toEqual([]);
    await user.click(within(card).getByRole('button', { name: 'Aceptar a beto' }));
    expect(await within(card).findByText('Racha de 1 día')).toBeInTheDocument();
    expect(within(card).getByRole('status', { name: 'Racha con amigos' })).toHaveTextContent('Ahora compartes la racha con beto.');
    expect(within(card).getByRole('heading', { name: 'Racha con amigos' })).toHaveFocus();
  });

  it('rechazar una solicitud la quita sin preguntar dos veces', async () => {
    list = { ...EMPTY, requests: [{ id: 'r1', username: 'beto' }] };
    serve({ [`DELETE friends/r1/${DAY}`]: change({ requests: [] }) });
    const { user, card } = await openFriends();
    await user.click(within(card).getByRole('button', { name: 'Rechazar a beto' }));
    await waitFor(() => expect(card).not.toHaveTextContent('beto quiere'));
  });

  it('usa un código; quien lo manda no ve de quién es hasta que lo acepten, y puede retirarla', async () => {
    serve({
      [`POST friends/redeem/${DAY}`]: change({ sent: [{ id: 's1', on: '2026-12-22' }] }),
      [`DELETE friends/s1/${DAY}`]: change({ sent: [] }),
    });
    const { user, card } = await openFriends();
    await user.type(within(card).getByLabelText('Código que te dieron'), 'abcde-23456{Enter}');
    expect(await within(card).findByText(/Solicitud enviada el 22 de diciembre/)).toBeInTheDocument();
    expect(network.calls.find((c) => c.path.startsWith('friends/redeem/'))?.body).toEqual({ code: 'abcde-23456' });
    expect(within(card).getByLabelText('Código que te dieron')).toHaveValue('');
    expect(await axeViolations()).toEqual([]);
    await user.click(within(card).getByRole('button', { name: 'Retirar la solicitud' }));
    await waitFor(() => expect(card).not.toHaveTextContent('Solicitud enviada el'));
  });

  it('un código que no sirve lo dice junto al campo, que conserva lo escrito', async () => {
    const error = 'Ese código no sirve: puede estar mal escrito, usado o vencido. Pide uno nuevo.';
    serve({ [`POST friends/redeem/${DAY}`]: () => ({ status: 404, json: { error } }) });
    const { user, card } = await openFriends();
    const input = within(card).getByLabelText('Código que te dieron');
    await user.type(input, 'ABCDE99999{Enter}');
    expect(await within(card).findByRole('alert')).toHaveTextContent(error);
    expect(input).toHaveValue('ABCDE99999');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(expect.stringContaining(error));
    expect(await axeViolations()).toEqual([]);
  });

  it.each([
    ['Dejar de compartir con beto', 'Sí, dejar', `DELETE friends/f1/${DAY}`, {}],
    ['Bloquear a beto', 'Sí, bloquear', `POST friends/f1/block/${DAY}`, { blocked: [{ id: 'b1', username: 'beto' }] }],
  ])('«%s» pregunta antes, Escape no hace nada y el sí lo quita', async (name, yes, route, patch) => {
    list = { ...EMPTY, friends: [{ id: 'f1', username: 'beto', days: 12, today: true }] };
    serve({ [route]: change({ friends: [], ...patch }) });
    const { user, card } = await openFriends();
    await user.click(within(card).getByRole('button', { name }));
    const dialog = within(card).getByRole('alertdialog');
    expect(dialog).toHaveTextContent('No se le avisa');
    expect(within(dialog).getByRole('button', { name: 'No, seguir compartiendo' })).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
    await user.keyboard('{Escape}');
    expect(within(card).queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(within(card).getByRole('button', { name })).toHaveFocus();
    expect(network.calls.some((c) => c.method !== 'GET' && c.path.startsWith('friends/'))).toBe(false);

    await user.click(within(card).getByRole('button', { name }));
    await user.click(within(card).getByRole('button', { name: yes }));
    await waitFor(() => expect(within(card).queryByText('Racha de 12 días')).not.toBeInTheDocument());
    expect(within(card).getByRole('heading', { name: 'Racha con amigos' })).toHaveFocus();
  });

  it('quien está bloqueado se puede desbloquear', async () => {
    list = { ...EMPTY, blocked: [{ id: 'b1', username: 'beto' }] };
    serve({ [`DELETE friends/blocks/b1/${DAY}`]: change({ blocked: [] }) });
    const { user, card } = await openFriends();
    await user.click(within(card).getByRole('button', { name: 'Desbloquear a beto' }));
    await waitFor(() => expect(within(card).queryByText('beto')).not.toBeInTheDocument());
  });

  it('si algo ya no está, lo dice y la lista se pone al día', async () => {
    list = { ...EMPTY, requests: [{ id: 'r1', username: 'beto' }] };
    serve({
      [`POST friends/r1/accept/${DAY}`]: () => {
        list = EMPTY;
        return { status: 404, json: { error: 'Eso ya no está. Puede que la otra persona lo haya quitado.' } };
      },
    });
    const { user, card } = await openFriends();
    await user.click(within(card).getByRole('button', { name: 'Aceptar a beto' }));
    expect(await within(card).findByRole('alert')).toHaveTextContent('Eso ya no está.');
    await waitFor(() => expect(card).not.toHaveTextContent('beto quiere'));
  });

  it('si la lista no carga, lo dice y se puede reintentar', async () => {
    let up = false;
    serve({ [`GET friends/${DAY}`]: () => (up ? { status: 200, json: list } : { status: 500, json: { error: 'x' } }) });
    const user = userEvent.setup();
    renderApp('#perfil');
    const card = await screen.findByRole('region', { name: 'Racha con amigos' });
    const retry = await within(card).findByRole('button', { name: 'Reintentar' });
    up = true;
    await user.click(retry);
    expect(await within(card).findByRole('button', { name: 'Crear un código' })).toBeInTheDocument();
  });
});
