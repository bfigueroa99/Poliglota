// @vitest-environment jsdom
// El inicio de quien ya juega: la mascota que lo recibe, la tarjeta para seguir (con el repaso primero si hay) y las
// pistas en curso, arriba de la lista de todas.

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { BUNDLED_TRACKS } from '../content';
import { dayOf, type LevelRecord } from '../core/game';
import { axeViolations, network, renderApp, savedProgress, seedProgress } from '../test/utils';
import { FREE_NOTE_SHORT } from '../ui/common';
import { MASCOT_DEFS } from '../ui/mascots';

const AT = '2026-11-30T12:00:00.000Z';
const track = (id: string) => BUNDLED_TRACKS.find((t) => t.id === id)!;
const levelsOf = (id: string) => track(id).worlds.flatMap((w) => w.levels);

/** Los primeros `n` niveles de una pista jugados, el último `lastAt` el más nuevo. */
function played(id: string, n: number, lastAt = AT): Record<string, LevelRecord> {
  return Object.fromEntries(levelsOf(id).slice(0, n).map((l) => [`${id}/${l.id}`, { stars: 3, completions: 1, firstAt: AT, lastAt }]));
}

describe('la primera vez', () => {
  it('«Empezar» lleva directo a la lección del primer nivel del camino recomendado, con la meta «Normal»', async () => {
    // Sin el progreso sembrado: alguien que abre la app por primera vez.
    localStorage.clear();
    renderApp();
    const user = userEvent.setup();
    const mecanografia = track('mecanografia');
    const first = mecanografia.worlds[0].levels[0];
    // El botón dice por dónde parte: la primera pista del camino recomendado.
    expect(await screen.findByText(`Parte por ${mecanografia.name}, la primera del camino.`)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Empezar$/ }));
    expect(window.location.hash).toBe(`#nivel-mecanografia--${first.id}`);
    expect(await screen.findByRole('heading', { level: 1, name: first.title })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ir a los ejercicios' })).toBeInTheDocument();
    const saved = savedProgress();
    expect(saved.onboarded).toBe(true);
    expect(saved.lastTrack).toBe('mecanografia');
    expect(saved.dailyGoal).toBe(50);
  });

  it('elegir otra pista sigue a mano: la bienvenida la ofrece debajo, con la meta diaria', async () => {
    localStorage.clear();
    renderApp();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /^Python/ }));
    expect(screen.getByRole('group', { name: 'Meta diaria' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Empezar desde cero' })).toBeInTheDocument();
    // Lo elegido lleva su fecha: así vale en los demás dispositivos de la cuenta.
    await user.click(screen.getByRole('button', { name: /100 XP/ }));
    expect(savedProgress()).toMatchObject({ dailyGoal: 100, goalsAt: { daily: expect.any(String) } });
  });
  it('la bienvenida dice, a la vista, que es gratis, sin anuncios, sin esperar y que el progreso es tuyo (issue #164)', async () => {
    localStorage.clear();
    renderApp();
    const note = await screen.findByRole('note');
    // La corta (issue #187): la larga alargaba el héroe y escondía las pistas bajo el pliegue (portada.e2e.ts). Dice
    // lo mismo que pidió #164, punto por punto.
    expect(note.textContent).toBe(FREE_NOTE_SHORT);
    for (const point of [/gratis/i, /suscripción/, /anuncios/, /sin esperar vidas/, /progreso se exporta/, /CC BY-SA 4\.0/]) {
      expect(note.textContent).toMatch(point);
    }
    // Arriba, justo después de «Empezar» y antes de la lista de pistas: donde se decide quedarse, no al fondo. Y en el
    // mismo contenedor que «Empezar», junto a la pista por la que parte (a 390 px se dobla debajo). Que no alargue el
    // héroe en escritorio no se ve en jsdom: lo cuida e2e/estatico/portada.e2e.ts.
    const empezar = screen.getByRole('button', { name: /^Empezar$/ });
    expect(empezar.parentElement).toContainElement(note);
    const lista = screen.getByRole('heading', { level: 2, name: '¿Por dónde empiezas?' });
    expect(empezar.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(note.compareDocumentPosition(lista) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(await axeViolations()).toEqual([]);
  });

  // Guardia: esta pasa también sin el cambio; cuida que la nota no se cuele en el inicio de todos los días.
  it('quien ya juega no la ve en el inicio: queda en su perfil', async () => {
    seedProgress({ xp: 120, lastTrack: 'vim', levels: played('vim', 2) });
    renderApp();
    await screen.findByRole('heading', { level: 1, name: '¡Sigamos!' });
    // Ni la larga ni la corta (la corta viene en dos nodos de texto, que queryByText con su texto exacto no encontraría).
    expect(screen.queryByText(/sin suscripción/)).not.toBeInTheDocument();
  });
});

describe('el inicio de quien ya juega', () => {
  it('la mascota puesta lo recibe con una frase de saludo y la tarjeta lleva al nivel que sigue', async () => {
    seedProgress({ xp: 120, lastTrack: 'vim', levels: played('vim', 2), look: { theme: 'atlas', mascot: 'peuco', medal: null } });
    renderApp();
    expect(await screen.findByRole('heading', { level: 1, name: '¡Sigamos!' })).toBeInTheDocument();
    // El saludo es texto de la página, de la mascota puesta (Peuco), no la bienvenida de la primera vez.
    const saludos = MASCOT_DEFS.peuco.lines.saludo;
    expect(screen.getByText((text) => saludos.includes(text))).toBeInTheDocument();
    for (const line of MASCOT_DEFS.peuco.lines.bienvenida) expect(screen.queryByText(line)).not.toBeInTheDocument();

    // Por dónde seguir: la pista y el mundo, el nivel y el botón, que dice con qué nivel sigue.
    const next = levelsOf('vim')[2];
    const seguir = screen.getByRole('link', { name: `Continuar con «${next.title}»` });
    expect(seguir).toHaveAttribute('href', `#nivel-vim--${next.id}`);
    expect(seguir).toHaveClass('primary');
    const card = seguir.closest('.resume-card') as HTMLElement;
    expect(card).toHaveTextContent(`Vim · Mundo 1: ${track('vim').worlds[0].title}`);
    expect(within(card).getByRole('progressbar', { name: 'Avance en Vim' })).toHaveAttribute('aria-valuenow', '2');
    expect(await axeViolations()).toEqual([]);
  });

  it('con repaso pendiente, el repaso es lo principal y seguir queda como secundario', async () => {
    const vim = levelsOf('vim');
    seedProgress({ lastTrack: 'vim', levels: played('vim', 1), review: { [`vim/${vim[0].id}/0`]: { box: 1, due: dayOf(new Date()), misses: 1 } } });
    renderApp();
    expect(await screen.findByRole('link', { name: 'Repasar: 1 ejercicio' })).toHaveClass('primary');
    expect(screen.getByRole('link', { name: `Continuar con «${vim[1].title}»` })).not.toHaveClass('primary');
  });

  it('la meta cumplida se celebra: la mascota del saludo celebra', async () => {
    const today = dayOf(new Date());
    seedProgress({ lastTrack: 'vim', levels: played('vim', 1), dailyGoal: 20, daily: { day: today, xp: 40 }, history: { [today]: 40 } });
    const { container } = renderApp();
    await screen.findByRole('heading', { level: 1, name: '¡Sigamos!' });
    expect(container.querySelector('.hero-side svg.mascot')).toHaveClass('is-celebrando');
  });

  it('«En curso»: las otras pistas empezadas, de la más reciente a la más vieja, sin la de la tarjeta ni las terminadas', async () => {
    seedProgress({
      lastTrack: 'vim',
      levels: {
        ...played('vim', 1, '2026-11-30T12:00:00.000Z'),
        ...played('python', 1, '2026-11-28T12:00:00.000Z'),
        ...played('rust', 2, '2026-11-29T12:00:00.000Z'),
        // Bash entera: terminada, no está en curso.
        ...played('bash', levelsOf('bash').length),
      },
    });
    renderApp();
    const enCurso = await screen.findByRole('region', { name: 'En curso' });
    const links = within(enCurso).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['#pista-rust', '#pista-python']);
    expect(links[0]).toHaveTextContent(`Sigue: ${levelsOf('rust')[2].title}`);
    expect(within(links[0]).getByRole('progressbar', { name: 'Avance en Rust' })).toHaveAttribute('aria-valuenow', '2');
  });

  it('sin otras pistas empezadas, no hay sección «En curso»', async () => {
    seedProgress({ lastTrack: 'vim', levels: played('vim', 1) });
    renderApp();
    await screen.findByRole('heading', { level: 1, name: '¡Sigamos!' });
    expect(screen.queryByRole('region', { name: 'En curso' })).not.toBeInTheDocument();
  });
});

describe('el inicio sin servidor', () => {
  /** Abre la app con un servidor que responde con la sesión de `user` (null: sin sesión) y la cierra. */
  async function visitOnline(user: string | null) {
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: user ? { username: user } : null } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
      'GET progress/': () => ({ status: 200, json: { progress: null, updated_at: null } }),
      'PUT progress/': (body) => ({ status: 200, json: { progress: (body as { progress: unknown }).progress, updated_at: AT } }),
    };
    const app = renderApp();
    await waitFor(() => expect(network.calls.some((c) => c.path === 'tracks/?summary=1')).toBe(true));
    expect(network.unhandled).toEqual([]);
    app.unmount();
    network.routes = null;
  }
  const notice = () => screen.queryAllByRole('status').find((el) => el.textContent?.startsWith('Sin conexión con el servidor')) ?? null;
  /** Abre la app sin servidor y espera a que su pregunta por el servidor haya fallado. */
  async function openOffline() {
    network.calls = [];
    renderApp();
    await screen.findByRole('heading', { level: 1, name: '¡Sigamos!' });
    await waitFor(() => expect(network.calls.some((c) => c.path === 'auth/me/')).toBe(true));
    await act(() => new Promise((r) => setTimeout(r, 0)));
  }

  it('a quien tenía la sesión iniciada en este navegador le avisa que lo que juegue se sube cuando vuelva', async () => {
    seedProgress({ lastTrack: 'vim', levels: played('vim', 1) });
    await visitOnline('ana');
    renderApp();
    await screen.findByRole('heading', { level: 1, name: '¡Sigamos!' });
    await waitFor(() => expect(notice()).not.toBeNull());
    expect(notice()).toHaveTextContent(
      'Sin conexión con el servidor: lo que juegues queda en este navegador y se suma a la cuenta de ana la próxima vez que abras la app con conexión (o al volver a entrar, si la sesión venció).',
    );
    expect(await axeViolations()).toEqual([]);
  });

  it('mientras se pregunta por el servidor no afirma que no lo hay', async () => {
    seedProgress({ lastTrack: 'vim', levels: played('vim', 1) });
    await visitOnline('ana');
    renderApp();
    // Al montar, la pregunta todavía no volvió.
    expect(notice()).toBeNull();
    await waitFor(() => expect(notice()).not.toBeNull());
  });

  it('con servidor y la sesión abierta no hay aviso', async () => {
    seedProgress({ lastTrack: 'vim', levels: played('vim', 1) });
    await visitOnline('ana');
    await visitOnline('ana');
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ana' } } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
      'GET progress/': () => ({ status: 200, json: { progress: null, updated_at: null } }),
      'PUT progress/': (body) => ({ status: 200, json: { progress: (body as { progress: unknown }).progress, updated_at: AT } }),
    };
    network.calls = [];
    renderApp();
    await waitFor(() => expect(network.calls.some((c) => c.path === 'tracks/?summary=1')).toBe(true));
    expect(notice()).toBeNull();
  });

  it('el Perfil, sin servidor, dice lo mismo', async () => {
    seedProgress({ lastTrack: 'vim', levels: played('vim', 1) });
    await visitOnline('ana');
    renderApp('#perfil');
    expect(await screen.findByText(/se suma a la cuenta de/)).toHaveTextContent(
      'Sin conexión con el servidor: se suma a la cuenta de ana la próxima vez que abras la app con conexión (o al volver a entrar, si la sesión venció).',
    );
  });

  it('sin cuenta en este navegador, la app sola no avisa nada: es su forma normal de andar', async () => {
    seedProgress({ lastTrack: 'vim', levels: played('vim', 1) });
    await openOffline();
    expect(notice()).toBeNull();
  });

  it('si la sesión se cerró la última vez que hubo servidor, tampoco', async () => {
    seedProgress({ lastTrack: 'vim', levels: played('vim', 1) });
    await visitOnline('ana');
    await visitOnline(null);
    await openOffline();
    expect(notice()).toBeNull();
  });

  it('cerrar sesión en el Perfil también lo olvida', async () => {
    seedProgress({ lastTrack: 'vim', levels: played('vim', 1) });
    network.routes = {
      'GET auth/me/': () => ({ status: 200, json: { user: { username: 'ana' } } }),
      'GET csrf/': () => ({ status: 204 }),
      'GET tracks/?summary=1': () => ({ status: 200, json: { tracks: [] } }),
      'GET progress/': () => ({ status: 200, json: { progress: null, updated_at: null } }),
      'PUT progress/': (body) => ({ status: 200, json: { progress: (body as { progress: unknown }).progress, updated_at: AT } }),
      'POST auth/logout/': () => ({ status: 200, json: { user: null } }),
    };
    const user = userEvent.setup();
    const app = renderApp('#perfil');
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));
    await waitFor(() => expect(network.calls.some((c) => c.path === 'auth/logout/')).toBe(true));
    app.unmount();
    network.routes = null;
    await openOffline();
    expect(notice()).toBeNull();
  });
});
