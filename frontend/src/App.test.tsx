// @vitest-environment jsdom
// La app entera, pantalla por pantalla, con el contenido de verdad: lo que ve un jugador nuevo, el mapa, un
// nivel, la práctica, el perfil, el ranking y la cuenta. En cada pantalla, axe busca faltas de accesibilidad.

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Leaderboard, LeaderboardEntry } from './api';
import { emptyProgress, type Progress } from './core/game';
import type { MedalGrade } from './core/medals';
import { BUNDLED_TRACKS } from './content';
import { groupByArea } from './content/areas';
import { PATH } from './content/path';
import { axeViolations, FRIENDS_ROUTE, network, renderApp, savedProgress, seedProgress } from './test/utils';

afterEach(() => {
  vi.restoreAllMocks();
});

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
    // Una por pista, más la del camino recomendado.
    expect(within(welcome).getAllByRole('button')).toHaveLength(BUNDLED_TRACKS.length + 1);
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

  it('sin saber por dónde empezar, sigue el camino recomendado: parte por su primera pista', async () => {
    const user = userEvent.setup();
    renderApp();
    const welcome = screen.getByRole('region', { name: '¿Por dónde empiezas?' });
    const first = BUNDLED_TRACKS.find((t) => t.id === PATH[0].tracks[0])!;
    expect(within(welcome).getByText(new RegExp(`parte por ${first.name}`))).toBeInTheDocument();
    await user.click(within(welcome).getByRole('button', { name: 'Seguir el camino recomendado' }));
    expect(within(welcome).getByText(first.name, { selector: 'strong' })).toBeInTheDocument();
    await user.click(within(welcome).getByRole('button', { name: 'Empezar desde cero' }));

    expect(window.location.hash).toBe(`#nivel-${first.id}--${first.worlds[0].levels[0].id}`);
    expect(savedProgress()).toMatchObject({ onboarded: true, lastTrack: first.id });
  });
});

describe('el camino recomendado del inicio', () => {
  const at = '2026-12-01T12:00:00.000Z';
  const played = { stars: 3, completions: 1, firstAt: at, lastAt: at };
  /** Los niveles de unas pistas, todos terminados. */
  const finished = (ids: string[]): Progress['levels'] =>
    Object.fromEntries(
      BUNDLED_TRACKS.filter((t) => ids.includes(t.id)).flatMap((t) => t.worlds.flatMap((w) => w.levels).map((l) => [`${t.id}/${l.id}`, played])),
    );

  const name = (id: string) => BUNDLED_TRACKS.find((t) => t.id === id)!.name;
  const maps = (path: HTMLElement) =>
    within(path)
      .queryAllByRole('link')
      .map((a) => a.getAttribute('href'))
      .filter((href) => href?.startsWith('#pista-'));

  it('muestra todas las pistas por etapa y lleva a la que sigue', async () => {
    const user = userEvent.setup();
    const typing = BUNDLED_TRACKS.find((t) => t.id === 'mecanografia')!;
    seedProgress({ levels: { ...finished([typing.id]), [`vim/${firstLevel.id}`]: played } });
    renderApp();
    const path = await screen.findByRole('region', { name: 'Camino recomendado' });

    // Las etapas en orden. La que va en curso trae sus pistas con un enlace a cada mapa; las demás, solo sus nombres,
    // para que el inicio no se alargue con 29 fichas.
    expect(within(path).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(
      PATH.map((s, i) => `Etapa ${i + 1}: ${s.title}`),
    );
    expect(maps(path)).toEqual(PATH[0].tracks.map((id) => `#pista-${id}`));
    for (const stage of PATH.slice(1)) expect(within(path).getByText(stage.tracks.map(name).join(' · '))).toBeInTheDocument();

    // Abierto, el camino entero: todas las pistas de la app, en su orden, cada una con su enlace.
    const toggle = within(path).getByRole('button', { name: 'Ver todas las pistas del camino' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(within(path).getByRole('button', { name: 'Ver menos' })).toHaveAttribute('aria-expanded', 'true');
    expect(maps(path)).toEqual(PATH.flatMap((s) => s.tracks).map((id) => `#pista-${id}`));
    expect(within(path).getByText(PATH[1].why)).toBeInTheDocument();

    // Mecanografía está terminada; Vim, empezada, es la que sigue: la única marcada como el paso actual.
    expect(within(path).getByText(`1 de ${BUNDLED_TRACKS.length} pistas`)).toBeInTheDocument();
    expect(within(path).getByRole('link', { name: `${typing.name} (terminada)` })).toBeInTheDocument();
    const next = within(path).getByRole('link', { name: /^Vim \d+ %$/ });
    expect(within(path).getAllByRole('link').filter((a) => a.hasAttribute('aria-current'))).toEqual([next]);
    expect(next).toHaveAttribute('aria-current', 'step');
    expect(within(path).getByText(/Te toca/)).toHaveTextContent(`Te toca Vim, en la etapa 1: ${PATH[0].title}.`);
    expect(within(path).getByRole('link', { name: 'Seguir con Vim' })).toHaveAttribute(
      'href',
      `#nivel-vim--${vim.worlds.flatMap((w) => w.levels)[1].id}`,
    );
    expect(await axeViolations()).toEqual([]);
  });

  it('una etapa terminada lo dice, y la que sigue es la primera pista sin terminar, aunque haya otras empezadas', async () => {
    seedProgress({ levels: { ...finished(PATH[0].tracks as string[]), [`rust/${BUNDLED_TRACKS.find((t) => t.id === 'rust')!.worlds[0].levels[0].id}`]: played } });
    renderApp();
    const path = await screen.findByRole('region', { name: 'Camino recomendado' });
    expect(within(path).getByRole('heading', { level: 3, name: `Etapa 1: ${PATH[0].title} (completa)` })).toBeInTheDocument();
    const first = BUNDLED_TRACKS.find((t) => t.id === PATH[1].tracks[0])!;
    expect(within(path).getByRole('link', { name: first.name })).toHaveAttribute('aria-current', 'step');
    expect(within(path).getByRole('link', { name: `Seguir con ${first.name}` })).toHaveAttribute(
      'href',
      `#nivel-${first.id}--${first.worlds[0].levels[0].id}`,
    );
  });

  it('con las bases de las herramientas, sigue con Programar y deja la que va más atrás para calentar', async () => {
    const bases = Object.fromEntries(
      BUNDLED_TRACKS.filter((t) => PATH[0].tracks.includes(t.id)).flatMap((t) => t.worlds[0].levels.map((l) => [`${t.id}/${l.id}`, played])),
    );
    seedProgress({ levels: bases });
    renderApp();
    const path = await screen.findByRole('region', { name: 'Camino recomendado' });
    const first = BUNDLED_TRACKS.find((t) => t.id === PATH[1].tracks[0])!;
    expect(within(path).getByText(/Te toca/)).toHaveTextContent(`Te toca ${first.name}, en la etapa 2: ${PATH[1].title}.`);
    // La herramienta con menos hecho (Vim es la más larga) queda para calentar, en su nivel siguiente.
    const tools = BUNDLED_TRACKS.filter((t) => PATH[0].tracks.includes(t.id));
    const share = (t: (typeof tools)[number]) => t.worlds[0].levels.length / t.worlds.flatMap((w) => w.levels).length;
    const behind = tools.reduce((a, t) => (share(t) < share(a) ? t : a));
    expect(within(path).getByRole('link', { name: `Calentar con ${behind.name}` })).toHaveAttribute(
      'href',
      `#nivel-${behind.id}--${behind.worlds[1].levels[0].id}`,
    );
    expect(await axeViolations()).toEqual([]);
  });

  it('con todo terminado, lo celebra y no propone nada', async () => {
    const user = userEvent.setup();
    seedProgress({ levels: finished(BUNDLED_TRACKS.map((t) => t.id)) });
    renderApp();
    const path = await screen.findByRole('region', { name: 'Camino recomendado' });
    expect(within(path).getByText('Hiciste el camino completo.')).toBeInTheDocument();
    expect(within(path).queryByRole('link', { name: /^Seguir con/ })).not.toBeInTheDocument();
    expect(within(path).getAllByRole('heading', { level: 3 }).every((h) => h.textContent?.endsWith('(completa)'))).toBe(true);
    await user.click(within(path).getByRole('button', { name: 'Ver todas las pistas del camino' }));
    expect(within(path).getByRole('link', { name: `${name('vim')} (terminada)` })).toBeInTheDocument();
    expect(within(path).getAllByRole('link').filter((a) => a.hasAttribute('aria-current'))).toEqual([]);
  });
});

describe('las pantallas', () => {
  it('un enlace con un `%` de más abre la app igual, y no una página en blanco', async () => {
    renderApp('#%');
    expect(await screen.findByRole('main')).toHaveTextContent('Lee una lección corta');
  });

  it('el inicio muestra las pistas agrupadas por área, y antes, las secciones que no son una pista; sin menú de navegación', async () => {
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
    const more = screen.getByRole('region', { name: 'Práctica, puzzles, talleres y ranking' });
    expect(within(more).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#practica', '#puzzles', '#talleres', '#ranking']);
    expect(more.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // El perfil (la cuenta y los ajustes) queda arriba, y no hay barra de secciones.
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Perfil' })).toHaveAttribute('href', '#perfil');
    expect(screen.queryByRole('navigation', { name: 'Principal' })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('el mapa abre el primer nivel y deja el resto bloqueado', async () => {
    seedProgress();
    renderApp('#pista-vim');
    expect(await screen.findByRole('heading', { level: 1, name: 'Vim' })).toBeInTheDocument();
    const first = screen.getByRole('link', { name: new RegExp(firstLevel.title) });
    expect(first).toHaveAttribute('href', `#nivel-vim--${firstLevel.id}`);
    // La mascota espera en el nivel que sigue, junto al «¡Aquí!»: decorativa, y en ningún otro nivel.
    expect(first.querySelector('.map-mascot svg.mascot')).toHaveAttribute('aria-hidden', 'true');
    expect(document.querySelectorAll('.map-mascot')).toHaveLength(1);
    expect(screen.queryByRole('link', { name: new RegExp(vim.worlds[0].levels[1].title) })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('un nivel con contenido real: la lección y el primer ejercicio', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderApp(`#nivel-vim--${firstLevel.id}`);
    await user.click(await screen.findByRole('button', { name: 'Ir a los ejercicios' }));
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

  it('la barra muestra el saldo, antes del rango, y lleva a la tienda de la vitrina', async () => {
    // 32 misiones del día cumplidas: 160 monedas ganadas.
    seedProgress({ monthly: { '2026-11': { quests: 32 } } });
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView');
    const user = userEvent.setup();
    renderApp('#practica');
    const bar = screen.getByRole('banner');
    // A la vista, la cifra; para los lectores, también la palabra.
    const coins = within(bar).getByRole('link', { name: '160 monedas' });
    expect(coins).toHaveTextContent(/^160 monedas$/);
    expect(coins.nextElementSibling).toBe(within(bar).getByRole('link', { name: /^Perfil: rango 1/ }));
    // «R1» a la vista; el título del chip dice qué es, para quien pasa el puntero sin saberlo.
    expect(within(bar).getByRole('link', { name: /^Perfil: rango 1/ })).toHaveAttribute('title', expect.stringMatching(/^Tu perfil · Rango 1 · .+: \d+ XP$/));
    expect(await axeViolations()).toEqual([]);

    await user.click(coins);
    expect(window.location.hash).toBe('#perfil-tienda');
    const shop = await screen.findByRole('group', { name: 'Tienda' });
    // La tienda misma, no el comienzo de «Tu estilo»: sube hasta arriba y su título toma el foco.
    await waitFor(() => expect(within(shop).getByRole('heading', { level: 3, name: 'Tienda' })).toHaveFocus());
    expect(scrolled.mock.contexts).toContain(shop);
    expect(within(shop).getByText(/^Tienes/)).toHaveTextContent('Tienes 160 monedas.');
    // Sigue siendo el perfil: la navegación lo marca.
    expect(screen.getByRole('link', { name: /^Perfil: rango/ })).toHaveAttribute('aria-current', 'page');
  });

  it('el saldo lleva a la tienda también si ya se está en ella', async () => {
    seedProgress({ monthly: { '2026-11': { quests: 32 } } });
    const user = userEvent.setup();
    renderApp('#perfil-tienda');
    const title = await screen.findByRole('heading', { level: 3, name: 'Tienda' });
    await waitFor(() => expect(title).toHaveFocus());
    // El jugador se va a otra parte de la página (aquí, a «Meta diaria») y vuelve a tocar el saldo: el enlace no cambia
    // la dirección, así que la página no se movería sola.
    screen.getByLabelText('Meta diaria').focus();
    await user.click(within(screen.getByRole('banner')).getByRole('link', { name: '160 monedas' }));
    expect(window.location.hash).toBe('#perfil-tienda');
    await waitFor(() => expect(title).toHaveFocus());
  });

  it('con una sola moneda, el chip dice «1 moneda»', () => {
    seedProgress({ puzzles: { 'laberinto/primeros-pasos': { stars: 1, at: '2026-11-30T12:00:00.000Z' } } });
    renderApp('#practica');
    expect(within(screen.getByRole('banner')).getByRole('link', { name: '1 moneda' })).toBeInTheDocument();
  });

  it('cambiar de pantalla mueve el foco al título y nombra la pestaña', async () => {
    seedProgress();
    renderApp('#pista-vim');
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Vim' });
    await waitFor(() => expect(h1).toHaveFocus());
    expect(document.title).toBe('Vim · Políglota');
  });

  it('el primer Tab cae en «Saltar al contenido», que lleva el foco al título sin cambiar de pantalla', async () => {
    seedProgress();
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView');
    const user = userEvent.setup();
    renderApp('#practica');
    const h1 = await screen.findByRole('heading', { level: 1 });
    await waitFor(() => expect(h1).toHaveFocus());
    // Desde el principio de la página, como quien llega con el teclado.
    (document.activeElement as HTMLElement).blur();
    await user.tab();
    const skip = screen.getByRole('link', { name: 'Saltar al contenido' });
    expect(skip).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(h1).toHaveFocus();
    expect(scrolled.mock.contexts).toContain(h1);
    expect(skip).toHaveAttribute('href', '#practica');
    expect(window.location.hash).toBe('#practica');
    expect(await axeViolations()).toEqual([]);
  });

  it('en el inicio también: el enlace lleva a su título', async () => {
    const user = userEvent.setup();
    renderApp();
    await user.tab();
    expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('heading', { level: 1, name: 'Aprende a programar jugando' })).toHaveFocus();
    expect(window.location.hash).toBe('');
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
      ...FRIENDS_ROUTE,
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
    await waitFor(() => expect(screen.getByText('guardado en el servidor')).toBeInTheDocument());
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

  describe('la medalla destacada en el ranking', () => {
    /** El ranking de la semana que manda el servidor; con `ana`, ella tiene la sesión iniciada. */
    function board(entries: LeaderboardEntry[], { me = null, ana = false }: { me?: Leaderboard['me']; ana?: boolean } = {}) {
      server(0);
      if (ana) network.routes!['GET auth/me/'] = () => ({ status: 200, json: { user: { username: 'ana' } } });
      network.routes!['GET leaderboard/?period=week'] = () => ({ status: 200, json: { period: 'week', entries, me } });
    }
    const row = (name: string) => screen.getByText(name, { exact: true }).closest('li')!;

    it('va junto al nombre, en las filas de los demás y en la propia', async () => {
      seedProgress();
      board(
        [
          { rank: 1, username: 'bruno', xp: 420, medal: { track: 'rust', grade: 'oro' } },
          { rank: 2, username: 'ana', xp: 300, medal: { track: 'bash', grade: 'epica' } },
        ],
        { me: { rank: 2, xp: 300, medal: { track: 'bash', grade: 'epica' } }, ana: true },
      );
      renderApp('#ranking');
      expect(await screen.findByText('bruno')).toBeInTheDocument();
      expect(within(row('bruno')).getByRole('img', { name: 'Medalla de oro de Rust' })).toBeInTheDocument();
      const mine = row('ana');
      expect(within(mine).getByRole('img', { name: 'Medalla épica de Bash' })).toBeInTheDocument();
      expect(within(mine).getByText('tú')).toBeInTheDocument();
      // El dibujo es decorativo: lo nombra la etiqueta de la medalla, no el SVG.
      expect(within(mine).getByRole('img').querySelector('svg.track-medal')).toHaveAttribute('aria-hidden', 'true');
      expect(await axeViolations()).toEqual([]);
      expect(network.unhandled).toEqual([]);
    });

    it('fuera de la tabla, va con tu puesto', async () => {
      seedProgress();
      board([{ rank: 1, username: 'bruno', xp: 420, medal: null }], { me: { rank: 34, xp: 120, medal: { track: 'vim', grade: 'bronce' } }, ana: true });
      renderApp('#ranking');
      const mine = (await screen.findByText(/^Tu puesto:/)).closest('p')!;
      expect(mine).toHaveTextContent('Tu puesto: 34 con 120 XP');
      expect(within(mine).getByRole('img', { name: 'Medalla de bronce de Vim' })).toBeInTheDocument();
      expect(await axeViolations()).toEqual([]);
    });

    it('sin medalla no hay hueco ni texto', async () => {
      seedProgress();
      // `null`, o sin el campo (un servidor de antes de las medallas). La de bruno muestra que las medallas se dibujan.
      board([
        { rank: 1, username: 'bruno', xp: 420, medal: { track: 'rust', grade: 'oro' } },
        { rank: 2, username: 'carla', xp: 300, medal: null },
        { rank: 3, username: 'dani', xp: 200 },
      ]);
      renderApp('#ranking');
      expect(await screen.findByText('bruno')).toBeInTheDocument();
      expect(within(row('bruno')).getByRole('img', { name: 'Medalla de oro de Rust' })).toBeInTheDocument();
      for (const [name, text] of [['carla', '2carla300'], ['dani', '3dani200']]) {
        expect(within(row(name)).queryByRole('img')).not.toBeInTheDocument();
        expect(row(name).querySelector('.lb-name')!.children).toHaveLength(0);
        expect(row(name).textContent?.replace(/\s/g, '')).toBe(text);
      }
    });

    it('la de una pista o un grado que la app no conoce no se muestra, y el resto de la fila sigue', async () => {
      seedProgress();
      board([
        { rank: 1, username: 'bruno', xp: 420, medal: { track: 'rust', grade: 'oro' } },
        { rank: 2, username: 'carla', xp: 300, medal: { track: 'cobol', grade: 'oro' } },
        { rank: 3, username: 'dani', xp: 200, medal: { track: 'rust', grade: 'diamante' as MedalGrade } },
      ]);
      renderApp('#ranking');
      expect(await screen.findByText('bruno')).toBeInTheDocument();
      expect(within(row('bruno')).getByRole('img', { name: 'Medalla de oro de Rust' })).toBeInTheDocument();
      for (const [name, text] of [['carla', '2carla300'], ['dani', '3dani200']]) {
        expect(within(row(name)).queryByRole('img')).not.toBeInTheDocument();
        expect(row(name).querySelector('.lb-name')!.children).toHaveLength(0);
        expect(row(name).textContent?.replace(/\s/g, '')).toBe(text);
      }
    });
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

  it('el teclado del teléfono no le pone mayúscula ni corrige el usuario', async () => {
    // El servidor ya no distingue mayúsculas en el nombre (accounts/backends.py), pero el autocorrector del
    // teléfono puede cambiar otras letras del usuario, y entonces no entra.
    seedProgress();
    server(0);
    renderApp('#perfil');

    const usuario = await screen.findByLabelText('Usuario');
    expect(usuario).toHaveAttribute('autocapitalize', 'off');
    expect(usuario).toHaveAttribute('autocorrect', 'off');
    expect(usuario).toHaveAttribute('spellcheck', 'false');
    expect(usuario).toHaveAttribute('autocomplete', 'username');
  });
});
