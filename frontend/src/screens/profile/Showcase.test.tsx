// @vitest-environment jsdom
// La vitrina del perfil («Tu estilo»): la mascota y sus accesorios, lo que falta y cómo se abre, la marca «Nuevo», el
// enlace `#perfil-estilo` que lleva a ella, la tienda con su confirmación y el modo claro u oscuro de «Ajustes». El tema
// no se elige: hay uno solo, Atlas.

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COINS_PER_QUEST } from '../../core/coins';
import type { MascotId, ThemeId } from '../../core/cosmetics';
import { BUNDLED_TRACKS, loadBundledTrack } from '../../content';
import { dayOf, emptyProgress, levelKey, type Progress } from '../../core/game';
import { exerciseKey } from '../../core/review';
import type { InputExercise, Track } from '../../core/types';
import { axeViolations, renderApp, renderWithGame, savedProgress, seedProgress } from '../../test/utils';
import { Profile } from '../Profile';
import { MASCOT_DEFS } from '../../ui/mascots';

const DAY = '2026-11-30T12:00:00.000Z';
const root = document.documentElement;

/** Niveles con 3 estrellas: diez cumplen «Perfeccionista», un logro que hoy no abre nada de la vitrina. */
const perfect = (n: number): Partial<Progress> => ({ stats: { ...emptyProgress().stats, perfectLevels: n } });
/** Monedas ganadas con misiones del día cumplidas (5 cada una). */
const withCoins = (n: number): Partial<Progress> => ({ monthly: { '2026-11': { quests: n / COINS_PER_QUEST } } });
/** El gorro, comprado antes de abrir la vitrina (en otro dispositivo, o antes de esta visita). */
const boughtGorro: Partial<Progress> = { purchases: { gorro: { at: DAY, price: 60 } } };

afterEach(() => {
  vi.restoreAllMocks();
  root.removeAttribute('data-theme');
});

const tile = (name: string) => screen.getByRole('button', { name });

describe('la mascota y sus accesorios', () => {
  it('lo que falta dice cómo se abre y cuánto falta', async () => {
    seedProgress({});
    renderWithGame(<Profile />);
    // El tema no se elige: hay uno solo.
    expect(screen.queryByRole('group', { name: 'Temas' })).not.toBeInTheDocument();
    expect(tile('Corona')).toBeDisabled();
    expect(tile('Corona')).toHaveAccessibleDescription(/Se compra en la tienda: 120 monedas/);
    // Dicho con texto, no solo con el candado.
    expect(screen.getByRole('group', { name: 'Accesorios' })).toHaveTextContent('Se compra en la tienda: 120 monedas');
    // Lo de entrada está abierto y puesto.
    expect(tile('Sin accesorio')).toHaveAttribute('aria-pressed', 'true');
    expect(tile('Peuco')).toHaveAttribute('aria-pressed', 'true');
    expect(tile('Peuco')).toHaveAccessibleDescription(/En uso/);
  });

  it('la mascota es una sola, Peuco: viene puesta, con su presentación, y se ve con cualquier look de antes', () => {
    // Un look guardado con Michi, una de las doce de antes, y Cristal, uno de los temas de antes, se lee como Peuco.
    seedProgress({
      achievements: { michi: DAY },
      look: { theme: 'cristal' as unknown as ThemeId, mascot: 'michi' as unknown as MascotId, medal: null },
    });
    renderWithGame(<Profile />);
    const group = screen.getByRole('group', { name: 'Mascota' });
    expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual([expect.stringContaining('Peuco')]);
    expect(tile('Peuco')).toHaveAttribute('aria-pressed', 'true');
    expect(group).toHaveTextContent(MASCOT_DEFS.peuco.tagline);
    expect(group.querySelector('svg.mascot-peuco')).not.toBeNull();
  });

  it('lo recién abierto lleva «Nuevo» solo la primera vez', () => {
    seedProgress(boughtGorro);
    const first = renderWithGame(<Profile />);
    expect(screen.getAllByText('Nuevo')).toHaveLength(1);
    expect(tile('Gorro de lana')).toHaveAccessibleDescription(/Nuevo/);
    first.unmount();
    renderWithGame(<Profile />);
    expect(screen.queryByText('Nuevo')).not.toBeInTheDocument();
  });

  it('sin localStorage la vitrina funciona igual (sin recordar lo visto)', async () => {
    seedProgress(boughtGorro);
    // Falla solo lo de la vitrina: el progreso se lee, así hay algo recién abierto que mostrar.
    const blocked = (key: string) => {
      if (key === 'poliglota:vitrina-vista:v1') throw new DOMException('El almacenamiento está bloqueado', 'SecurityError');
    };
    const { getItem, setItem } = Storage.prototype;
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, key: string) {
      blocked(key);
      return getItem.call(this, key);
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      blocked(key);
      setItem.call(this, key, value);
    });
    const user = userEvent.setup();
    const first = renderWithGame(<Profile />);
    expect(screen.getByText('Nuevo')).toBeInTheDocument();
    await user.click(tile('Gorro de lana'));
    expect(tile('Gorro de lana')).toHaveAttribute('aria-pressed', 'true');
    first.unmount();
    renderWithGame(<Profile />);
    expect(screen.getByText('Nuevo')).toBeInTheDocument();
  });
});

describe('quien ya jugaba', () => {
  /** Los primeros `n` niveles de una pista del contenido, jugados con 3 estrellas. */
  const played = (trackId: string, n: number): Progress['levels'] =>
    Object.fromEntries(
      BUNDLED_TRACKS.find((t) => t.id === trackId)!
        .worlds.flatMap((w) => w.levels)
        .slice(0, n)
        .map((l) => [levelKey(trackId, l.id), { stars: 3, completions: 1, firstAt: DAY, lastAt: DAY }]),
    );

  it('encuentra anotados los logros que su progreso ya ganó, y lo cerrado nunca dice «N de N»', () => {
    // De antes de esta versión: diez niveles de Vim, cinco de Mecanografía y tres puzzles de Tuberías, sin los logros que
    // eso abre anotados (antes se anotaban recién en la partida siguiente). Y diez niveles con 3 estrellas. Sus logros se
    // anotan aunque hoy no abran nada de la vitrina.
    seedProgress({
      levels: { ...played('vim', 10), ...played('mecanografia', 5) },
      puzzles: Object.fromEntries(['uno', 'dos', 'tres'].map((id) => [`tuberias/${id}`, { stars: 1, at: DAY }])),
      ...perfect(10),
    });
    renderWithGame(<Profile />);
    // Lo que sigue cerrado (lo de la tienda) dice cuánto falta: nunca que ya llegó.
    const locked = screen.getAllByRole('button').filter((b) => b.closest('.look-tile') && b.hasAttribute('disabled'));
    expect(locked.map((b) => b.textContent)).toEqual(['Lentes redondos', 'Bufanda', 'Gorro de lana', 'Corona']);
    for (const b of locked) expect(b).not.toHaveAccessibleDescription(/\b(\d+) de \1\b/);
    expect(savedProgress().achievements).toMatchObject({
      mundo: expect.any(String),
      michi: expect.any(String),
      tilde: expect.any(String),
      termi: expect.any(String),
      perfeccionista: expect.any(String),
    });
  });
});

describe('`#perfil-estilo` lleva a la vitrina', () => {
  /** Un ejercicio de escribir la respuesta, de verdad, con su clave del repaso. */
  async function inputExercise() {
    const rust = (await loadBundledTrack('rust')) as Track;
    const level = rust.worlds.flatMap((w) => w.levels).find((l) => l.exercises.some((e) => e.kind === 'input'))!;
    const ex = level.exercises.find((e): e is InputExercise => e.kind === 'input')!;
    return { ex, key: exerciseKey('rust', level.id, ex) };
  }

  it('desde el final de una partida: abre el perfil en «Tu estilo», con el foco en su título', async () => {
    // El enlace a `#perfil-estilo` lo lleva «Probarla», en el aviso de un logro que abre una mascota (Player.tsx; hoy
    // ninguno abre nada). Aquí se sigue desde el final de un repaso, otra pantalla de juego, sin la barra de navegación,
    // con el gorro recién comprado en otro dispositivo: lo nuevo está en la vitrina.
    const { ex, key } = await inputExercise();
    seedProgress({ ...boughtGorro, review: { [key]: { box: 1, due: dayOf(new Date()), misses: 1 } } });
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView');
    const user = userEvent.setup();
    renderApp('#repaso');
    await user.click(await screen.findByRole('textbox', { name: 'Tu respuesta' }));
    await user.paste(ex.answers[0]);
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.queryByRole('link', { name: /^Perfil/ })).toBeNull();

    await act(async () => {
      window.location.hash = '#perfil-estilo';
    });
    const showcase = await screen.findByRole('region', { name: 'Tu estilo' });
    const title = within(showcase).getByRole('heading', { level: 2, name: 'Tu estilo' });
    await waitFor(() => expect(title).toHaveFocus());
    // La vitrina sube hasta arriba de la pantalla (no se queda en el comienzo del perfil), y lo nuevo está ahí.
    expect(scrolled.mock.contexts).toContain(showcase);
    expect(tile('Gorro de lana')).toHaveAccessibleDescription(/Nuevo/);
    // Sigue siendo el perfil: la navegación lo marca.
    expect(screen.getByRole('link', { name: /^Perfil: rango/ })).toHaveAttribute('aria-current', 'page');
    expect(document.title).toBe('Perfil · Políglota');
    expect(await axeViolations()).toEqual([]);

    // «Perfil» en la navegación vuelve al comienzo, con el foco en el título de la pantalla, como siempre.
    await user.click(screen.getByRole('link', { name: /^Perfil: rango/ }));
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus());
  });

  it('el enlace sirve también al abrir la app (recargar la página)', async () => {
    seedProgress();
    renderApp('#perfil-estilo');
    const title = screen.getByRole('heading', { level: 2, name: 'Tu estilo' });
    await waitFor(() => expect(title).toHaveFocus());
  });
});

describe('la tienda', () => {
  it('comprar la corona pide confirmación, descuenta y se la pone a la mascota', async () => {
    seedProgress(withCoins(130));
    const user = userEvent.setup();
    renderWithGame(<Profile />);
    const shop = screen.getByRole('group', { name: 'Tienda' });
    expect(shop).toHaveTextContent('Tienes 130 monedas');
    await user.click(within(shop).getByRole('button', { name: /^120 monedas · Comprar/ }));

    const confirm = screen.getByRole('alertdialog', { name: 'Comprar Corona' });
    expect(confirm).toHaveAccessibleDescription('¿Comprar Corona por 120 monedas? Te quedan 10.');
    expect(savedProgress().purchases).toBeUndefined();
    await user.click(within(confirm).getByRole('button', { name: 'Comprar' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(shop).toHaveTextContent('Tienes 10 monedas');
    expect(within(shop).getByText('Ya es tuyo')).toBeInTheDocument();
    expect(savedProgress().purchases?.corona?.price).toBe(120);
    // Lo comprado se pone al tiro, y el foco va a su tarjeta (el botón de comprar ya no está).
    expect(tile('Corona')).toHaveAttribute('aria-pressed', 'true');
    expect(tile('Corona')).toHaveFocus();
    expect(savedProgress().look?.accessory).toBe('corona');
  });

  it('Esc cancela la compra y el foco vuelve a Comprar', async () => {
    seedProgress(withCoins(130));
    const user = userEvent.setup();
    renderWithGame(<Profile />);
    const buy = screen.getByRole('button', { name: /^120 monedas · Comprar/ });
    await user.click(buy);
    // Lo seguro primero: Cancelar.
    expect(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancelar' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(buy).toHaveFocus();

    await user.click(buy);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(buy).toHaveFocus();
    expect(savedProgress().purchases).toBeUndefined();
    expect(tile('Corona')).toBeDisabled();
    expect(tile('Sin accesorio')).toHaveAttribute('aria-pressed', 'true');
  });

  it('sin saldo no compra: dice cuánto falta', () => {
    seedProgress(withCoins(30));
    renderWithGame(<Profile />);
    const shop = screen.getByRole('group', { name: 'Tienda' });
    expect(shop).toHaveTextContent('Tienes 30 monedas');
    expect(within(shop).getByRole('button', { name: /^Te faltan 90 monedas/ })).toBeDisabled();
    expect(within(shop).getByRole('button', { name: /^Te faltan 10 monedas/ })).toBeDisabled();
    expect(within(shop).queryByRole('button', { name: /Comprar/ })).not.toBeInTheDocument();
  });

  it('comprar un accesorio se lo pone a la mascota; «Sin accesorio» se lo saca', async () => {
    seedProgress(withCoins(60));
    const user = userEvent.setup();
    renderWithGame(<Profile />);
    // Sin comprar, la tarjeta dice el precio y no se puede elegir.
    expect(tile('Lentes redondos')).toBeDisabled();
    expect(tile('Lentes redondos')).toHaveAccessibleDescription(/Se compra en la tienda: 40 monedas/);
    expect(tile('Sin accesorio')).toHaveAttribute('aria-pressed', 'true');

    const shop = screen.getByRole('group', { name: 'Tienda' });
    // En la tienda, el accesorio se ve puesto en la mascota de quien juega (decorativo).
    expect(shop.querySelector('.shop-art.is-accessory svg.mascot-peuco .acc-lentes')).not.toBeNull();
    await user.click(within(shop).getByRole('button', { name: /^40 monedas · Comprar/ }));
    await user.click(within(screen.getByRole('alertdialog', { name: 'Comprar Lentes redondos' })).getByRole('button', { name: 'Comprar' }));

    expect(shop).toHaveTextContent('Tienes 20 monedas');
    expect(tile('Lentes redondos')).toHaveAttribute('aria-pressed', 'true');
    expect(tile('Lentes redondos')).toHaveFocus();
    expect(savedProgress().look?.accessory).toBe('lentes');

    await user.click(tile('Sin accesorio'));
    expect(tile('Sin accesorio')).toHaveAttribute('aria-pressed', 'true');
    expect(tile('Lentes redondos')).toHaveAttribute('aria-pressed', 'false');
    expect(savedProgress().look?.accessory).toBeNull();
    expect(await axeViolations()).toEqual([]);
  });

  it('con una moneda menos que el precio: «Te falta 1 moneda»', () => {
    // 119: 23 misiones del día (115) y 4 estrellas de puzzles.
    seedProgress({
      monthly: { '2026-11': { quests: 23 } },
      puzzles: { 'laberinto/uno': { stars: 3, at: DAY }, 'regex/dos': { stars: 1, at: DAY } },
    });
    renderWithGame(<Profile />);
    const shop = screen.getByRole('group', { name: 'Tienda' });
    expect(shop).toHaveTextContent('Tienes 119 monedas.');
    const short = within(shop).getByRole('button', { name: /^Te falta 1 moneda(?!s)/ });
    expect(short).toBeDisabled();
    expect(short).toHaveTextContent(/^Te falta 1 moneda para Corona$/);
  });
});

describe('el modo, en Ajustes', () => {
  it('el modo Oscuro pone data-theme dark', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Profile />);
    const mode = screen.getByRole('combobox', { name: 'Modo' });
    expect(mode).toHaveDisplayValue('Automático');
    await user.selectOptions(mode, 'Oscuro');
    expect(root.dataset.theme).toBe('dark');
    expect(localStorage.getItem('poliglota:modo:v1')).toBe('dark');
    await user.selectOptions(mode, 'Automático');
    expect(root).not.toHaveAttribute('data-theme');
  });
});

it('sin faltas de axe', async () => {
  // Con algo «Nuevo» (el gorro, comprado antes) y saldo para la corona.
  seedProgress({ ...perfect(4), ...withCoins(180), ...boughtGorro });
  const user = userEvent.setup();
  const { container } = renderWithGame(<Profile />);
  expect(await axeViolations(container)).toEqual([]);
  // También con la confirmación de compra abierta.
  await user.click(screen.getByRole('button', { name: /^120 monedas · Comprar/ }));
  expect(await axeViolations(container)).toEqual([]);
});
