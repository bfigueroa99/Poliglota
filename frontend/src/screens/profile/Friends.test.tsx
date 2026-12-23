// @vitest-environment jsdom
// La racha con amigos en el perfil (issue #181): invitar con un código, aceptar viendo quién es, y dejar o bloquear. El
// servidor de la prueba guarda la lista y responde como friends/views.py.

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FriendsList } from '../../api';
import { axeViolations, EMPTY_FRIENDS as EMPTY, network, renderApp, seedProgress } from '../../test/utils';


let list: FriendsList;

/** Un servidor con la sesión de ana, su lista (`list`) y las rutas de más que pida la prueba. */
function serve(extra: NonNullable<typeof network.routes> = {}) {
  network.routes = {
    'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ana' } } }),
    'GET csrf/': () => ({ status: 204 }),
    'GET progress/': () => ({ status: 200, json: { progress: null, updated_at: null } }),
    'PUT progress/': (body) => ({ status: 200, json: { ...(body as object), updated_at: '2026-12-22T12:00:00Z' } }),
    'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
    'GET friends/': () => ({ status: 200, json: list }),
    ...extra,
  };
}

/** Una ruta que cambia la lista y la contesta. */
const change = (patch: Partial<FriendsList>, status = 200) => () => {
  list = { ...list, ...patch };
  return { status, json: list };
};

async function openFriends(hash = '#perfil') {
  const user = userEvent.setup();
  renderApp(hash);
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

  it('muestra la racha compartida hasta ayer, sin decir si hoy ya jugaron', async () => {
    list = {
      ...EMPTY,
      friends: [
        { id: 'f1', username: 'beto', days: 15 },
        { id: 'f2', username: 'cami', days: 1 },
        { id: 'f3', username: 'dani', days: 0 },
      ],
    };
    serve();
    const { card } = await openFriends();
    const rows = within(within(card).getByRole('list', { name: 'Con quién compartes la racha' })).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('betoRacha de 15 díasCuenta hasta ayer.');
    expect(rows[1]).toHaveTextContent('camiRacha de 1 díaCuenta hasta ayer.');
    expect(rows[2]).toHaveTextContent('daniTodavía sin rachaEmpieza al día siguiente de que jueguen los dos.');
    expect(await axeViolations()).toEqual([]);
  });

  it('festeja 7, 30 y 100 días compartidos en la fila de esa persona, durante una semana', async () => {
    list = {
      ...EMPTY,
      friends: [
        { id: 'f1', username: 'beto', days: 7 },
        { id: 'f2', username: 'cami', days: 6 },
        { id: 'f3', username: 'dani', days: 36 },
        { id: 'f4', username: 'eli', days: 37 },
        { id: 'f5', username: 'fran', days: 100 },
      ],
    };
    serve();
    const { card } = await openFriends();
    const rows = within(within(card).getByRole('list', { name: 'Con quién compartes la racha' })).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('betoRacha de 7 días¡Cumplieron 7 días compartiendo la racha! 🎉Cuenta hasta ayer.');
    expect(rows[1]).not.toHaveTextContent('Cumplieron');
    expect(rows[2]).toHaveTextContent('¡Cumplieron 30 días compartiendo la racha!');
    expect(rows[3]).not.toHaveTextContent('Cumplieron');
    expect(rows[4]).toHaveTextContent('¡Cumplieron 100 días compartiendo la racha!');
    // El festejo es texto de la fila, no un aviso: nada lo anuncia por su cuenta ni se lleva el foco.
    expect(within(card).getByRole('status')).toHaveTextContent('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    for (const row of rows) expect(row.querySelector('[aria-live], [role]')).toBeNull();
    expect(card).not.toContainElement(document.activeElement as HTMLElement);
    expect(await axeViolations()).toEqual([]);
  });

  it('crea un código para copiar, dice hasta cuándo sirve y se puede anular', async () => {
    serve({
      'POST friends/invite/': change({ invite: { code: 'ABCDE23456', expiresAt: '2026-12-29T15:00:00Z' } }, 201),
      'DELETE friends/invite/': change({ invite: null }),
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

  it('el código también se da como enlace', async () => {
    list = { ...EMPTY, invite: { code: 'ABCDE23456', expiresAt: '2026-12-29T15:00:00Z' } };
    serve();
    const { user, card } = await openFriends();
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await user.click(within(card).getByRole('button', { name: 'Copiar enlace' }));
    expect(write).toHaveBeenCalledWith(`${window.location.origin}${window.location.pathname}#amigos-ABCDE23456`);
    expect(await within(card).findByText('Enlace copiado al portapapeles.')).toBeInTheDocument();
  });

  it('abrir el enlace deja el código puesto y lleva a la tarjeta, pero no envía nada hasta que se aprieta el botón', async () => {
    serve({ 'POST friends/redeem/': change({ sent: [{ id: 's1', on: '2026-12-22' }] }) });
    const { user, card } = await openFriends('#amigos-abcde23456');
    const input = within(card).getByLabelText('Código que te dieron');
    expect(input).toHaveValue('ABCDE-23456');
    await waitFor(() => expect(within(card).getByRole('heading', { name: 'Racha con amigos' })).toHaveFocus());
    expect(within(card).getByRole('status', { name: 'Racha con amigos' })).toHaveTextContent('El código del enlace ya está puesto.');
    expect(network.calls.some((c) => c.path === 'friends/redeem/')).toBe(false);
    expect(await axeViolations()).toEqual([]);

    await user.click(within(card).getByRole('button', { name: 'Enviar solicitud' }));
    expect(await within(card).findByText(/Solicitud enviada el/)).toBeInTheDocument();
    expect(network.calls.find((c) => c.path === 'friends/redeem/')?.body).toEqual({ code: 'ABCDE-23456' });
    // Usado, el código sale del campo y de la dirección: al recargar no vuelve.
    expect(input).toHaveValue('');
    expect(window.location.hash).toBe('#perfil');
  });

  it.each([
    ['usado, el código se olvida al cerrar sesión', true],
    ['sin usar, sigue ahí para quien entre', false],
  ])('%s, y el foco queda en la cuenta', async (_name, use) => {
    serve({ 'POST friends/redeem/': change({ sent: [{ id: 's1', on: '2026-12-22' }] }), 'POST auth/logout/': () => ({ status: 204 }) });
    const { user, card } = await openFriends('#amigos-ABCDE23456');
    if (use) {
      await user.click(within(card).getByRole('button', { name: 'Enviar solicitud' }));
      await within(card).findByText(/Solicitud enviada el/);
    }
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await screen.findByText('Sesión cerrada.');
    await new Promise((done) => window.requestAnimationFrame(done));
    expect(screen.getByRole('heading', { name: 'Cuenta' })).toHaveFocus();
    if (use) expect(screen.queryByText(/Te invitaron/)).not.toBeInTheDocument();
    else expect(screen.getByText(/Te invitaron/)).toBeInTheDocument();
  });

  it('un enlace que ya no sirve lo dice al enviar, y el código sigue ahí para compararlo', async () => {
    const error = 'Ese código no sirve: puede estar mal escrito, usado o vencido. Pide uno nuevo.';
    serve({ 'POST friends/redeem/': () => ({ status: 404, json: { error } }) });
    const { user, card } = await openFriends('#amigos-ABCDE23456');
    await user.click(within(card).getByRole('button', { name: 'Enviar solicitud' }));
    expect(await within(card).findByRole('alert')).toHaveTextContent(error);
    expect(within(card).getByLabelText('Código que te dieron')).toHaveValue('ABCDE-23456');
    expect(window.location.hash).toBe('#amigos-ABCDE23456');
  });

  it('abrir el enlace sin haber entrado dice qué falta, y al entrar el código está puesto', async () => {
    serve({
      'GET auth/me/': () => ({ status: 200, json: { user: null } }),
      'POST auth/login/': () => ({ status: 200, json: { user: { username: 'ana' } } }),
    });
    const user = userEvent.setup();
    renderApp('#amigos-ABCDE23456');
    const guest = await screen.findByRole('region', { name: 'Racha con amigos' });
    expect(guest).toHaveTextContent('Te invitaron a compartir la racha.');
    await waitFor(() => expect(within(guest).getByRole('heading')).toHaveFocus());
    expect(await axeViolations()).toEqual([]);

    await user.click(within(guest).getByRole('button', { name: 'Entrar o crear una cuenta' }));
    expect(screen.getByLabelText('Usuario')).toHaveFocus();
    await user.keyboard('ana{Tab}clave-de-ana{Enter}');
    expect(await screen.findByLabelText('Código que te dieron')).toHaveValue('ABCDE-23456');
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Racha con amigos' })).toHaveFocus());
    expect(network.calls.some((c) => c.path === 'friends/redeem/')).toBe(false);
  });

  it('abrir el enlace sin servidor lo dice, en vez de no mostrar nada', async () => {
    renderApp('#amigos-ABCDE23456');
    const guest = await screen.findByRole('region', { name: 'Racha con amigos' });
    expect(guest).toHaveTextContent('ahora no hay conexión con el servidor');
  });

  it('una solicitud muestra quién es, y aceptarla empieza la racha', async () => {
    list = { ...EMPTY, requests: [{ id: 'r1', username: 'beto' }] };
    serve({ 'POST friends/r1/accept/': change({ requests: [], friends: [{ id: 'r1', username: 'beto', days: 0 }] }) });
    const { user, card } = await openFriends();
    expect(card).toHaveTextContent('beto quiere compartir la racha contigo.');
    expect(await axeViolations()).toEqual([]);
    await user.click(within(card).getByRole('button', { name: 'Aceptar a beto' }));
    expect(await within(card).findByText('Todavía sin racha')).toBeInTheDocument();
    expect(within(card).getByRole('status', { name: 'Racha con amigos' })).toHaveTextContent('Ahora compartes la racha con beto.');
    expect(within(card).getByRole('heading', { name: 'Racha con amigos' })).toHaveFocus();
  });

  it('rechazar una solicitud la quita sin preguntar dos veces', async () => {
    list = { ...EMPTY, requests: [{ id: 'r1', username: 'beto' }] };
    serve({ 'DELETE friends/r1/': change({ requests: [] }) });
    const { user, card } = await openFriends();
    await user.click(within(card).getByRole('button', { name: 'Rechazar a beto' }));
    await waitFor(() => expect(card).not.toHaveTextContent('beto quiere'));
  });

  it('usa un código; quien lo manda no ve de quién es hasta que lo acepten, y puede retirarla', async () => {
    serve({
      'POST friends/redeem/': change({ sent: [{ id: 's1', on: '2026-12-22' }] }),
      'DELETE friends/s1/': change({ sent: [] }),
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
    serve({ 'POST friends/redeem/': () => ({ status: 404, json: { error } }) });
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
    ['Dejar de compartir con beto', 'Sí, dejar', 'DELETE friends/f1/', {}],
    ['Bloquear a beto', 'Sí, bloquear', 'POST friends/f1/block/', { blocked: [{ id: 'b1', username: 'beto' }] }],
  ])('«%s» pregunta antes, Escape no hace nada y el sí lo quita', async (name, yes, route, patch) => {
    list = { ...EMPTY, friends: [{ id: 'f1', username: 'beto', days: 12 }] };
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

  it('«No quiero compartir mi racha» pregunta antes, junto al botón, y deja la tarjeta sin códigos', async () => {
    list = {
      ...EMPTY,
      friends: [
        { id: 'f1', username: 'beto', days: 12 },
        { id: 'f2', username: 'cami', days: 3 },
      ],
      invite: { code: 'ABCDE23456', expiresAt: '2026-12-29T15:00:00Z' },
      blocked: [{ id: 'b1', username: 'dani' }],
    };
    serve({ 'POST friends/opt-out/': change({ friends: [], invite: null, sharing: false }) });
    const { user, card } = await openFriends();
    const button = within(card).getByRole('button', { name: 'No quiero compartir mi racha' });
    await user.click(button);
    const dialog = within(card).getByRole('alertdialog', { name: 'No compartir mi racha' });
    expect(dialog).toHaveAccessibleDescription(
      '¿No compartir tu racha con nadie? Se borran tus 2 rachas compartidas, con las solicitudes y el código que tengas, sin avisarle a nadie. Mientras tanto, nadie podrá pedirte compartirla. Si vuelves a compartir, lo borrado no vuelve: tendrás que invitar de nuevo. Tu propia racha sigue igual.',
    );
    // La pregunta queda donde se apretó, no arriba junto a la lista.
    expect(dialog.closest('.friends-opt-out')).not.toBeNull();
    expect(await axeViolations()).toEqual([]);
    await user.keyboard('{Escape}');
    expect(within(card).getByRole('button', { name: 'No quiero compartir mi racha' })).toHaveFocus();
    expect(network.calls.some((c) => c.method !== 'GET' && c.path.startsWith('friends/'))).toBe(false);

    await user.click(within(card).getByRole('button', { name: 'No quiero compartir mi racha' }));
    await user.click(within(card).getByRole('button', { name: 'Sí, no compartir' }));
    expect(await within(card).findByRole('button', { name: 'Volver a compartir mi racha' })).toBeInTheDocument();
    expect(within(card).getByRole('heading', { name: 'Racha con amigos' })).toHaveFocus();
    expect(within(card).getByRole('status')).toHaveTextContent('Ya no compartes tu racha con nadie.');
    expect(card).toHaveTextContent('Elegiste no compartir tu racha');
    for (const gone of ['Crear un código', 'Enviar solicitud', 'No quiero compartir mi racha']) {
      expect(within(card).queryByRole('button', { name: gone })).not.toBeInTheDocument();
    }
    expect(within(card).queryByLabelText('Código que te dieron')).not.toBeInTheDocument();
    // Los bloqueos quedan: se pueden mirar y quitar.
    expect(within(card).getByRole('button', { name: 'Desbloquear a dani' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it.each([
    [0, '¿No compartir tu racha con nadie? Se borran las solicitudes y el código que tengas, sin avisarle a nadie.'],
    [1, '¿No compartir tu racha con nadie? Se borra tu racha compartida, con las solicitudes'],
  ])('con %i rachas compartidas, la pregunta no promete terminar lo que no hay', async (count, text) => {
    list = { ...EMPTY, friends: count ? [{ id: 'f1', username: 'beto', days: 12 }] : [] };
    serve();
    const { user, card } = await openFriends();
    await user.click(within(card).getByRole('button', { name: 'No quiero compartir mi racha' }));
    expect(within(card).getByRole('alertdialog')).toHaveTextContent(text);
  });

  it('quien no comparte puede volver a hacerlo, y el foco va a crear un código', async () => {
    list = { ...EMPTY, sharing: false };
    serve({ 'DELETE friends/opt-out/': change({ sharing: true }) });
    const user = userEvent.setup();
    renderApp('#perfil');
    const card = await screen.findByRole('region', { name: 'Racha con amigos' });
    await user.click(await within(card).findByRole('button', { name: 'Volver a compartir mi racha' }));
    expect(await within(card).findByRole('button', { name: 'Crear un código' })).toHaveFocus();
    expect(within(card).getByRole('status')).toHaveTextContent('Ya puedes compartir tu racha otra vez.');
    expect(within(card).getByRole('button', { name: 'Enviar solicitud' })).toBeInTheDocument();
  });

  it('abrir un enlace sin compartir la racha dice que para responder hay que volver a compartirla', async () => {
    list = { ...EMPTY, sharing: false };
    serve({ 'DELETE friends/opt-out/': change({ sharing: true }) });
    const user = userEvent.setup();
    renderApp('#amigos-abcde23456');
    const card = await screen.findByRole('region', { name: 'Racha con amigos' });
    await within(card).findByRole('button', { name: 'Volver a compartir mi racha' });
    expect(within(card).getByRole('status')).toHaveTextContent('Te invitaron con un enlace, pero elegiste no compartir tu racha.');
    await user.click(within(card).getByRole('button', { name: 'Volver a compartir mi racha' }));
    // Al volver, el código del enlace sigue puesto, y enviar la solicitud sigue siendo un botón.
    expect(await within(card).findByLabelText('Código que te dieron')).toHaveValue('ABCDE-23456');
    expect(network.calls.some((c) => c.path === 'friends/redeem/')).toBe(false);
  });

  it('quien está bloqueado se puede desbloquear', async () => {
    list = { ...EMPTY, blocked: [{ id: 'b1', username: 'beto' }] };
    serve({ 'DELETE friends/blocks/b1/': change({ blocked: [] }) });
    const { user, card } = await openFriends();
    await user.click(within(card).getByRole('button', { name: 'Desbloquear a beto' }));
    await waitFor(() => expect(within(card).queryByText('beto')).not.toBeInTheDocument());
  });

  it('si algo ya no está, lo dice y la lista se pone al día', async () => {
    list = { ...EMPTY, requests: [{ id: 'r1', username: 'beto' }] };
    serve({
      'POST friends/r1/accept/': () => {
        list = EMPTY;
        return { status: 404, json: { error: 'Eso ya no está. Puede que la otra persona lo haya quitado.' } };
      },
    });
    const { user, card } = await openFriends();
    await user.click(within(card).getByRole('button', { name: 'Aceptar a beto' }));
    expect(await within(card).findByRole('alert')).toHaveTextContent('Eso ya no está.');
    await waitFor(() => expect(card).not.toHaveTextContent('beto quiere'));
  });

  describe('en un servidor que la apagó (una instalación escolar)', () => {
    const OFF = () => ({ status: 404, json: { error: 'Este servidor no tiene la racha con amigos.' } });

    it('no aparece, ni siquiera para decir que no está', async () => {
      serve({ 'GET friends/': OFF });
      renderApp('#perfil');
      await waitFor(() => expect(network.calls.some((c) => c.path === 'friends/')).toBe(true));
      await waitFor(() => expect(screen.queryByRole('region', { name: 'Racha con amigos' })).not.toBeInTheDocument());
      expect(screen.queryByText('No se pudo cargar.')).not.toBeInTheDocument();
    });

    it('a quien abre un enlace le dice que aquí no sirve, haya entrado o no', async () => {
      serve({ 'GET friends/': OFF });
      renderApp('#amigos-ABCDE23456');
      // La tarjeta de siempre aparece mientras se pregunta, y la reemplaza la que dice que no está.
      await screen.findByText(/Este servidor no tiene la racha con amigos/);
      const card = screen.getByRole('region', { name: 'Racha con amigos' });
      expect(card).not.toHaveTextContent('Te invitaron');
      expect(within(card).queryByRole('textbox')).not.toBeInTheDocument();
      expect(await axeViolations()).toEqual([]);
    });

    it('sin sesión, el enlace también lo dice en vez de pedir una cuenta', async () => {
      serve({ 'GET auth/me/': () => ({ status: 200, json: { user: null } }), 'GET friends/': OFF });
      renderApp('#amigos-ABCDE23456');
      await screen.findByText(/Este servidor no tiene la racha con amigos/);
      const guest = screen.getByRole('region', { name: 'Racha con amigos' });
      expect(guest).not.toHaveTextContent('Te invitaron');
      expect(within(guest).queryByRole('button', { name: 'Entrar o crear una cuenta' })).not.toBeInTheDocument();
    });

    it('si el servidor contesta después de enfocar la tarjeta del enlace, el foco sigue en su título', async () => {
      let answer!: () => void;
      const late = new Promise<void>((resolve) => (answer = resolve));
      serve({ 'GET auth/me/': () => ({ status: 200, json: { user: null } }), 'GET friends/': () => late.then(OFF) });
      renderApp('#amigos-ABCDE23456');
      const guest = await screen.findByRole('region', { name: 'Racha con amigos' });
      await waitFor(() => expect(within(guest).getByRole('heading')).toHaveFocus());
      answer();
      await screen.findByText(/Este servidor no tiene la racha con amigos/);
      const title = screen.getByRole('heading', { name: 'Racha con amigos' });
      expect(title).toHaveFocus();
      expect(title).toHaveAccessibleDescription(/Este servidor no tiene la racha con amigos/);
    });

    it('si la apagan mientras se mira, lo dice y el foco queda en la tarjeta', async () => {
      list = { ...EMPTY, requests: [{ id: 'r1', username: 'beto' }] };
      serve({ 'POST friends/r1/accept/': OFF });
      const { user, card } = await openFriends();
      network.routes!['GET friends/'] = OFF;
      await user.click(within(card).getByRole('button', { name: 'Aceptar a beto' }));
      const off = await screen.findByText(/Este servidor no tiene la racha con amigos, así que/);
      expect(screen.queryByText('beto quiere compartir la racha contigo.')).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Racha con amigos' })).toHaveFocus();
      expect(off).toBeInTheDocument();
    });

    it('un código que se usa justo cuando la apagan lo dice igual', async () => {
      serve({ 'POST friends/redeem/': OFF });
      const { user, card } = await openFriends();
      // Que termine la subida inicial antes: si no, la lista que dice que la apagaron la pediría la sincronización, y no el
      // código rechazado.
      await waitFor(() => expect(network.calls.some((c) => c.method === 'PUT' && c.path === 'progress/')).toBe(true));
      // Y que la lista que pide la sincronización al terminar ya haya llegado.
      await waitFor(() => expect(network.calls.at(-1)?.path).toBe('friends/'));
      network.routes!['GET friends/'] = OFF;
      await user.type(within(card).getByLabelText('Código que te dieron'), 'ABCDE23456');
      await user.click(within(card).getByRole('button', { name: 'Enviar solicitud' }));
      expect(await screen.findByText(/Este servidor no tiene la racha con amigos, así que/)).toBeInTheDocument();
      const after = network.calls.slice(network.calls.findIndex((c) => c.path === 'friends/redeem/') + 1);
      expect(after.map((c) => `${c.method} ${c.path}`)).toEqual(['GET friends/']);
      expect(screen.getByRole('heading', { name: 'Racha con amigos' })).toHaveFocus();
    });
  });

  it('si la lista no carga, lo dice y se puede reintentar', async () => {
    let up = false;
    serve({ 'GET friends/': () => (up ? { status: 200, json: list } : { status: 500, json: { error: 'x' } }) });
    const user = userEvent.setup();
    renderApp('#perfil');
    const card = await screen.findByRole('region', { name: 'Racha con amigos' });
    const retry = await within(card).findByRole('button', { name: 'Reintentar' });
    up = true;
    await user.click(retry);
    expect(await within(card).findByRole('button', { name: 'Crear un código' })).toBeInTheDocument();
  });
});
