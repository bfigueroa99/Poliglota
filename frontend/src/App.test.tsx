// @vitest-environment jsdom
// La app entera, pantalla por pantalla, con el contenido de verdad: lo que ve un jugador nuevo, el mapa, un
// nivel, la práctica, el perfil, el ranking y la cuenta. En cada pantalla, axe busca faltas de accesibilidad.

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { emptyProgress } from './core/game';
import { BUNDLED_TRACKS } from './content';
import { groupByArea } from './content/areas';
import { axeViolations, network, renderApp, savedProgress, seedProgress } from './test/utils';

const vim = BUNDLED_TRACKS.find((t) => t.id === 'vim')!;
const firstLevel = vim.worlds[0].levels[0];

describe('un jugador nuevo', () => {
  it('elige pista y meta en la bienvenida y entra a la primera lección', async () => {
    const user = userEvent.setup();
    renderApp();
    expect(screen.getByRole('heading', { level: 1, name: 'Aprende a programar jugando' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    // La primera vez, el primer paso va justo bajo el título: sin contadores en cero ni una segunda lista de pistas.
    expect(screen.queryByText('XP de hoy')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Todas las pistas' })).not.toBeInTheDocument();
    expect(screen.queryAllByRole('link', { name: /^Vim\b/ })).toEqual([]);

    // Cada pista se elige en su tarjeta, con su descripción y su tamaño: el nombre del botón empieza por la pista.
    const welcome = screen.getByRole('region', { name: '¿Por dónde empiezas?' });
    expect(within(welcome).getAllByRole('button')).toHaveLength(BUNDLED_TRACKS.length);
    // Agrupadas por área, cada sección con sus pistas en el orden de la app.
    for (const group of groupByArea(BUNDLED_TRACKS)) {
      const section = within(welcome).getByRole('region', { name: group.title });
      const names = within(section).getAllByRole('button').map((b) => b.textContent ?? '');
      expect(names.map((n, i) => n.startsWith(group.tracks[i].name))).toEqual(group.tracks.map(() => true));
    }
    const vimCard = within(welcome).getByRole('button', { name: /^Vim/ });
    const vimLevels = vim.worlds.reduce((n, w) => n + w.levels.length, 0);
    expect(vimCard).toHaveTextContent(`Vim${vim.tagline}${vimLevels} niveles · ${vim.worlds.length} mundos`);
    await user.click(vimCard);
    await user.click(within(welcome).getByRole('button', { name: 'Normal · 50 XP' }));
    expect(within(welcome).getByRole('button', { name: 'Normal · 50 XP' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(within(welcome).getByRole('button', { name: 'Empezar desde cero' }));

    expect(window.location.hash).toBe(`#nivel-vim--${firstLevel.id}`);
    expect(await screen.findByRole('heading', { level: 1, name: firstLevel.title })).toBeInTheDocument();
    expect(savedProgress()).toMatchObject({ onboarded: true, dailyGoal: 50, lastTrack: 'vim' });
  });
});

describe('las pantallas', () => {
  it('el inicio muestra las pistas agrupadas por área, y después la práctica y los puzzles', async () => {
    seedProgress();
    renderApp();
    const list = await screen.findByRole('region', { name: 'Pistas' });
    const groups = groupByArea(BUNDLED_TRACKS);
    expect(groups.map((g) => g.area)).toEqual(expect.arrayContaining(['tools', 'languages']));
    for (const group of groups) {
      const section = within(list).getByRole('region', { name: group.title });
      const links = within(section).getAllByRole('link');
      expect(links.map((a) => a.getAttribute('href'))).toEqual(group.tracks.map((t) => `#pista-${t.id}`));
    }
    const more = within(list).getByRole('region', { name: 'Práctica y puzzles' });
    expect(within(more).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#practica', '#puzzles']);
    expect(await axeViolations()).toEqual([]);
  });

  it('el mapa abre el primer nivel y deja el resto bloqueado', async () => {
    seedProgress();
    renderApp('#pista-vim');
    expect(await screen.findByRole('heading', { level: 1, name: 'Vim' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: new RegExp(firstLevel.title) })).toHaveAttribute('href', `#nivel-vim--${firstLevel.id}`);
    expect(screen.queryByRole('link', { name: new RegExp(vim.worlds[0].levels[1].title) })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('un nivel con contenido real: la lección y el primer ejercicio', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderApp(`#nivel-vim--${firstLevel.id}`);
    await user.click(await screen.findByRole('button', { name: 'Empezar' }));
    // La consigna del primer ejercicio, con el avance en cero.
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuenow', '0');
    expect(await axeViolations()).toEqual([]);
  });

  it('un nivel bloqueado no se puede jugar por enlace directo', async () => {
    seedProgress();
    renderApp(`#nivel-vim--${vim.worlds[0].levels[1].id}`);
    expect(await screen.findByText(/todavía está bloqueado/)).toBeInTheDocument();
  });

  it('la práctica: cada pestaña muestra su panel', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderApp('#practica');
    expect(screen.getByRole('heading', { level: 1, name: 'Práctica' })).toBeInTheDocument();
    for (const name of ['Repaso', 'Por pista', 'Vim libre', 'Mecanografía', 'Código']) {
      await user.click(screen.getByRole('tab', { name: new RegExp(`^${name}`) }));
      expect(screen.getByRole('tab', { name: new RegExp(`^${name}`) })).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('tabpanel', { name: new RegExp(`^${name}`) })).toBeInTheDocument();
      expect(await axeViolations(), `pestaña ${name}`).toEqual([]);
    }
  });

  it('el Vim libre responde a las teclas', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderApp('#practica');
    await user.click(screen.getByRole('tab', { name: 'Vim libre' }));
    const editor = screen.getByRole('textbox', { name: 'Editor Vim de práctica libre' });
    editor.focus();
    await user.keyboard('i');
    expect(screen.getByText('INSERTAR')).toBeInTheDocument();
    await user.keyboard('hola {Escape}');
    expect(screen.getByText('NORMAL')).toBeInTheDocument();
    // Lo escrito llega al texto, y el lector de pantalla lo lee en la descripción del editor.
    expect(editor).toHaveAccessibleDescription(/línea 1: hola /);
  });

  it('el perfil sin servidor explica dónde vive el progreso', async () => {
    seedProgress({ xp: 120 });
    renderApp('#perfil');
    expect(screen.getByRole('heading', { level: 2, name: 'Cuenta' })).toBeInTheDocument();
    expect(await screen.findByText(/Tu progreso vive en este navegador/)).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('el ranking sin servidor lo dice, en vez de quedarse cargando', async () => {
    seedProgress();
    renderApp('#ranking');
    expect(await screen.findByText('El ranking necesita conexión con el servidor.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('cambiar de pantalla mueve el foco al título y nombra la pestaña', async () => {
    seedProgress();
    renderApp('#pista-vim');
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Vim' });
    await waitFor(() => expect(h1).toHaveFocus());
    expect(document.title).toBe('Vim · Políglota');
  });
});

describe('el foco al entrar a una partida desde la app', () => {
  const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

  it('con el contenido ya cargado, el editor del reto conserva el foco: las teclas no se pierden', async () => {
    seedProgress();
    renderApp('#reto');
    expect(await screen.findByRole('textbox', { name: /Editor Vim/ })).toBeInTheDocument();
    // Se sale y se vuelve sin recargar: las pistas ya están en memoria y el editor aparece en el mismo cuadro.
    window.location.hash = '#practica';
    expect(await screen.findByRole('heading', { level: 1, name: 'Práctica' })).toBeInTheDocument();
    window.location.hash = '#reto';
    const editor = await screen.findByRole('textbox', { name: /Editor Vim/ });
    await nextFrame();
    await nextFrame();
    expect(editor).toHaveFocus();
  });
});

describe('con servidor', () => {
  /** Un backend de Django en miniatura: sin sesión, con un usuario «ana» que ya tenía progreso guardado. */
  function server(serverXp: number) {
    const stored = { ...emptyProgress(), onboarded: true, xp: serverXp };
    let uploaded: unknown = null;
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: null } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
      'POST auth/login/': (body) => {
        const { username, password } = body as { username: string; password: string };
        return username === 'ana' && password === 'clave-larga-123'
          ? { status: 200, json: { user: { username: 'ana' } } }
          : { status: 400, json: { error: 'Usuario o contraseña incorrectos.' } };
      },
      'GET progress/': () => ({ status: 200, json: { progress: stored, updated_at: '2026-11-29T12:00:00Z' } }),
      'PUT progress/': (body) => {
        uploaded = (body as { progress: unknown }).progress;
        return { status: 200, json: { progress: uploaded, updated_at: '2026-11-30T12:00:00Z' } };
      },
    };
    return { uploaded: () => uploaded as { xp: number } | null };
  }

  it('entrar suma el progreso del servidor al del navegador y sube el resultado', async () => {
    seedProgress({ xp: 40 });
    const backend = server(500);
    const user = userEvent.setup();
    renderApp('#perfil');

    await user.type(await screen.findByLabelText('Usuario'), 'ana');
    await user.type(screen.getByLabelText('Contraseña'), 'clave-larga-123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText(/Sesión iniciada como/)).toHaveTextContent('Sesión iniciada como ana');
    await waitFor(() => expect(screen.getByText('guardado en el servidor')).toBeInTheDocument(), { timeout: 3000 });
    expect(backend.uploaded()?.xp).toBeGreaterThanOrEqual(500);
    expect(savedProgress().xp).toBeGreaterThanOrEqual(500);
    expect(network.unhandled).toEqual([]);
    expect(await axeViolations()).toEqual([]);
  });

  it('mientras se pregunta por el servidor, el ranking no dice que no existe', async () => {
    seedProgress();
    server(0);
    network.routes!['GET leaderboard/?period=week'] = () => ({
      status: 200,
      json: { period: 'week', entries: [{ rank: 1, username: 'bruno', xp: 420 }], me: null },
    });
    renderApp('#ranking');
    // Al abrir, la app todavía no sabe si hay servidor: no puede afirmar que no lo hay.
    expect(screen.queryByText('El ranking necesita conexión con el servidor.')).not.toBeInTheDocument();
    expect(await screen.findByText('bruno')).toBeInTheDocument();
    expect(screen.queryByText('El ranking necesita conexión con el servidor.')).not.toBeInTheDocument();
    expect(network.unhandled).toEqual([]);
  });

  it('mientras se pregunta por el servidor, el perfil no dice que el progreso vive solo en el navegador', async () => {
    seedProgress();
    server(0);
    renderApp('#perfil');
    expect(screen.queryByText(/Tu progreso vive en este navegador/)).not.toBeInTheDocument();
    expect(await screen.findByLabelText('Usuario')).toBeInTheDocument();
  });

  it('una contraseña equivocada se explica en el formulario, sin perder lo escrito', async () => {
    seedProgress();
    server(0);
    const user = userEvent.setup();
    renderApp('#perfil');

    await user.type(await screen.findByLabelText('Usuario'), 'ana');
    await user.type(screen.getByLabelText('Contraseña'), 'otra');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Usuario o contraseña incorrectos.');
    expect(screen.getByLabelText('Usuario')).toHaveValue('ana');
    expect(network.calls.some((c) => c.method === 'PUT')).toBe(false);
    expect(network.unhandled).toEqual([]);
  });
});
