// @vitest-environment jsdom
// La vitrina del perfil («Tu estilo»): elegir tema y mascota, lo que falta y cómo se abre, la marca «Nuevo», el enlace
// «Probarla» que lleva a ella, la tienda con su confirmación y el modo claro u oscuro de «Ajustes».

import { readFileSync } from 'node:fs';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COINS_PER_QUEST } from '../../core/coins';
import { THEMES, type ThemeId } from '../../core/cosmetics';
import { BUNDLED_TRACKS, loadBundledTrack } from '../../content';
import { dayOf, emptyProgress, levelKey, type Progress } from '../../core/game';
import { exerciseKey } from '../../core/review';
import type { InputExercise, Track } from '../../core/types';
import { axeViolations, renderApp, renderWithGame, savedProgress, seedProgress } from '../../test/utils';
import { forgetSkinLoads, skinLayers } from '../../themes';
import { Profile } from '../Profile';
import { SKIN_ART } from './Showcase';

const DAY = '2026-11-30T12:00:00.000Z';
const root = document.documentElement;
const realLayers = { ...skinLayers };

/** Niveles con 3 estrellas: diez cumplen «Perfeccionista», un logro que hoy no abre nada de la vitrina. */
const perfect = (n: number): Partial<Progress> => ({ stats: { ...emptyProgress().stats, perfectLevels: n } });
/** Monedas ganadas con misiones del día cumplidas (5 cada una). */
const withCoins = (n: number): Partial<Progress> => ({ monthly: { '2026-11': { quests: n / COINS_PER_QUEST } } });

beforeEach(() => {
  // Las capas se simulan: aquí importa qué tema queda puesto, no cómo se ve.
  for (const { id } of THEMES) if (skinLayers[id]) skinLayers[id] = () => Promise.resolve();
});

afterEach(() => {
  vi.restoreAllMocks();
  Object.assign(skinLayers, realLayers);
  forgetSkinLoads();
  root.removeAttribute('data-skin');
  root.removeAttribute('data-theme');
});

const tile = (name: string) => screen.getByRole('button', { name });

describe('temas y mascotas', () => {
  it('lo que falta dice cómo se abre y cuánto falta', async () => {
    seedProgress({});
    renderWithGame(<Profile />);
    expect(tile('Misión espacial')).toBeDisabled();
    expect(tile('Misión espacial')).toHaveAccessibleDescription(/Se abre con «Explorador»/);
    // Dicho con texto, no solo con el candado.
    expect(screen.getByRole('group', { name: 'Temas' })).toHaveTextContent('Se abre con «Explorador»');
    expect(tile('Michi')).toBeDisabled();
    expect(tile('Michi')).toHaveAccessibleDescription(/Se abre con «Gato en el teclado»: 0 de 10/);
    // Rulo, el caracol, no se gana con una parte de la app sino con constancia: siete días seguidos.
    expect(tile('Rulo')).toBeDisabled();
    expect(tile('Rulo')).toHaveAccessibleDescription(/Se abre con «Una semana»/);
    // Holograma no se gana: se compra.
    expect(tile('Holograma')).toBeDisabled();
    expect(tile('Holograma')).toHaveAccessibleDescription(/Se compra en la tienda/);
    // Lo de entrada está abierto y puesto; Papel, el de entrada de antes, abierto.
    expect(tile('Cristal')).toHaveAttribute('aria-pressed', 'true');
    expect(tile('Papel')).toBeEnabled();
    expect(tile('Prisma')).toHaveAttribute('aria-pressed', 'true');
    expect(tile('Prisma')).toHaveAccessibleDescription(/En uso/);
    // Cursi, la de entrada de antes, abierta para todos.
    expect(tile('Cursi')).toBeEnabled();
  });

  it('elegir una mascota la pone y queda marcada', async () => {
    seedProgress({ achievements: { michi: DAY } });
    const user = userEvent.setup();
    renderWithGame(<Profile />);
    const michi = tile('Michi');
    expect(michi).toHaveAttribute('aria-pressed', 'false');
    for (let i = 0; i < 60 && document.activeElement !== michi; i++) await user.tab();
    expect(michi).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(michi).toHaveAttribute('aria-pressed', 'true');
    expect(michi).toHaveAccessibleDescription(/En uso/);
    expect(tile('Prisma')).toHaveAttribute('aria-pressed', 'false');
    expect(savedProgress().look?.mascot).toBe('michi');
  });

  it('elegir un tema lo pone: mientras baja su capa lo dice, y queda marcado', async () => {
    let finish = () => {};
    skinLayers.papel = () => new Promise<void>((resolve) => (finish = resolve));
    seedProgress({});
    const user = userEvent.setup();
    renderWithGame(<Profile />);
    await user.click(tile('Papel'));
    expect(tile('Papel')).toHaveAttribute('aria-pressed', 'true');
    expect(tile('Papel')).toHaveAccessibleDescription(/Cargando…/);
    finish();
    await waitFor(() => expect(root.dataset.skin).toBe('papel'));
    expect(tile('Papel')).toHaveAccessibleDescription(/En uso/);
    expect(tile('Cristal')).toHaveAttribute('aria-pressed', 'false');
    expect(savedProgress().look?.theme).toBe('papel');
  });

  it('un tema cuya capa no bajó no se da por puesto: lo dice y queda marcado el que se ve', async () => {
    skinLayers.papel = () => Promise.reject(new Error('Unable to preload CSS'));
    seedProgress({ look: { theme: 'papel', mascot: 'cursi', medal: null } });
    const user = userEvent.setup();
    renderWithGame(<Profile />);
    const failed = 'No se pudo bajar Papel: se ve Cristal hasta que recargues la página.';
    expect(await screen.findByText(failed)).toHaveAttribute('role', 'status');
    expect(root.dataset.skin).toBe('cristal');
    expect(tile('Papel')).toHaveAttribute('aria-pressed', 'false');
    expect(tile('Cristal')).toHaveAttribute('aria-pressed', 'true');

    // Volver a elegirlo no lo pone (la capa no se pide de nuevo hasta recargar): lo sigue diciendo.
    await user.click(tile('Papel'));
    expect(screen.getByText(failed)).toBeInTheDocument();
    expect(tile('Papel')).toHaveAttribute('aria-pressed', 'false');
    expect(root.dataset.skin).toBe('cristal');

    // Con Cristal, lo que se ve es lo puesto: el aviso se va.
    await user.click(tile('Cristal'));
    await waitFor(() => expect(screen.queryByText(failed)).not.toBeInTheDocument());
    expect(tile('Cristal')).toHaveAttribute('aria-pressed', 'true');
  });

  it('lo recién abierto lleva «Nuevo» solo la primera vez', () => {
    seedProgress({ achievements: { michi: DAY } });
    const first = renderWithGame(<Profile />);
    expect(screen.getAllByText('Nuevo')).toHaveLength(1);
    expect(tile('Michi')).toHaveAccessibleDescription(/Nuevo/);
    first.unmount();
    renderWithGame(<Profile />);
    expect(screen.queryByText('Nuevo')).not.toBeInTheDocument();
  });

  it('sin localStorage la vitrina funciona igual (sin recordar lo visto)', async () => {
    seedProgress({ achievements: { michi: DAY } });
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
    await user.click(tile('Michi'));
    expect(tile('Michi')).toHaveAttribute('aria-pressed', 'true');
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

  it('encuentra abierto, con «Nuevo», lo que su progreso ya ganó: nunca «N de N» con candado', () => {
    // De antes de esta versión: diez niveles de Vim, cinco de Mecanografía y tres puzzles de Tuberías, sin los logros que
    // eso abre anotados (antes se anotaban recién en la partida siguiente). Y diez niveles con 3 estrellas: su logro se
    // anota aunque hoy no abra nada.
    seedProgress({
      levels: { ...played('vim', 10), ...played('mecanografia', 5) },
      puzzles: Object.fromEntries(['uno', 'dos', 'tres'].map((id) => [`tuberias/${id}`, { stars: 1, at: DAY }])),
      ...perfect(10),
    });
    renderWithGame(<Profile />);
    // Diez niveles de Vim completan su primer mundo: «Explorador» abre Misión espacial. Y los diez con 3 estrellas,
    // «Perfeccionista», abren a Axo.
    for (const name of ['Michi', 'Tilde', 'Termi', 'Misión espacial', 'Axo']) {
      expect(tile(name)).toBeEnabled();
      expect(tile(name)).toHaveAccessibleDescription(/Nuevo/);
    }
    // Lo que sigue cerrado dice cuánto falta: nunca que ya llegó.
    const locked = screen.getAllByRole('button').filter((b) => b.closest('.look-tile') && b.hasAttribute('disabled'));
    expect(locked.map((b) => b.textContent)).toEqual(['Holograma', 'Patito', 'Bichi', 'Rulo', 'Pulpi', 'Moka', 'Semi', 'Lentes redondos', 'Bufanda', 'Gorro de lana', 'Corona']);
    for (const b of locked) expect(b).not.toHaveAccessibleDescription(/\b(\d+) de \1\b/);
    expect(savedProgress().achievements).toMatchObject({ michi: expect.any(String), tilde: expect.any(String), termi: expect.any(String), perfeccionista: expect.any(String) });
  });
});

describe('«Probarla» lleva a la vitrina', () => {
  /** Un ejercicio de escribir la respuesta, de verdad, con su clave del repaso. */
  async function inputExercise() {
    const rust = (await loadBundledTrack('rust')) as Track;
    const level = rust.worlds.flatMap((w) => w.levels).find((l) => l.exercises.some((e) => e.kind === 'input'))!;
    const ex = level.exercises.find((e): e is InputExercise => e.kind === 'input')!;
    return { ex, key: exerciseKey('rust', level.id, ex) };
  }

  it('desde el aviso del logro: abre el perfil en «Tu estilo», con el foco en su título', async () => {
    // Un acierto más en el repaso abre a Patito («Pato de goma»).
    const { ex, key } = await inputExercise();
    seedProgress({ counts: { review: 19, bugs: 0 }, review: { [key]: { box: 1, due: dayOf(new Date()), misses: 1 } } });
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView');
    const user = userEvent.setup();
    renderApp('#repaso');
    await user.click(await screen.findByRole('textbox', { name: 'Tu respuesta' }));
    await user.paste(ex.answers[0]);
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    const logro = screen.getByText('Pato de goma').closest('.achievement') as HTMLElement;
    expect(logro).toHaveTextContent('Abre la mascota Patito');

    await user.click(within(logro).getByRole('link', { name: 'Probarla' }));
    const showcase = await screen.findByRole('region', { name: 'Tu estilo' });
    const title = within(showcase).getByRole('heading', { level: 2, name: 'Tu estilo' });
    await waitFor(() => expect(title).toHaveFocus());
    // La vitrina sube hasta arriba de la pantalla (no se queda en el comienzo del perfil), y lo nuevo está ahí.
    expect(scrolled.mock.contexts).toContain(showcase);
    expect(tile('Patito')).toHaveAccessibleDescription(/Nuevo/);
    // Sigue siendo el perfil: la navegación lo marca.
    expect(screen.getByRole('link', { name: 'Perfil' })).toHaveAttribute('aria-current', 'page');
    expect(document.title).toBe('Perfil · Políglota');
    expect(await axeViolations()).toEqual([]);

    // «Perfil» en la navegación vuelve al comienzo, con el foco en el título de la pantalla, como siempre.
    await user.click(screen.getByRole('link', { name: 'Perfil' }));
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
  it('comprar Holograma pide confirmación, descuenta y lo pone', async () => {
    seedProgress(withCoins(160));
    const user = userEvent.setup();
    renderWithGame(<Profile />);
    const shop = screen.getByRole('group', { name: 'Tienda' });
    expect(shop).toHaveTextContent('Tienes 160 monedas');
    await user.click(within(shop).getByRole('button', { name: /^150 monedas · Comprar/ }));

    const confirm = screen.getByRole('alertdialog', { name: 'Comprar Holograma' });
    expect(confirm).toHaveAccessibleDescription('¿Comprar Holograma por 150 monedas? Te quedan 10.');
    expect(savedProgress().purchases).toBeUndefined();
    await user.click(within(confirm).getByRole('button', { name: 'Comprar' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(shop).toHaveTextContent('Tienes 10 monedas');
    expect(within(shop).getByText('Ya es tuyo')).toBeInTheDocument();
    expect(savedProgress().purchases?.holograma?.price).toBe(150);
    // Lo comprado se pone al tiro, y el foco va a su tarjeta (el botón de comprar ya no está).
    await waitFor(() => expect(root.dataset.skin).toBe('holograma'));
    expect(tile('Holograma')).toHaveAttribute('aria-pressed', 'true');
    expect(tile('Holograma')).toHaveFocus();
    expect(savedProgress().look?.theme).toBe('holograma');
  });

  it('Esc cancela la compra y el foco vuelve a Comprar', async () => {
    seedProgress(withCoins(160));
    const user = userEvent.setup();
    renderWithGame(<Profile />);
    const buy = screen.getByRole('button', { name: /^150 monedas · Comprar/ });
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
    expect(root.dataset.skin).not.toBe('holograma');
  });

  it('sin saldo no compra: dice cuánto falta', () => {
    seedProgress(withCoins(30));
    renderWithGame(<Profile />);
    const shop = screen.getByRole('group', { name: 'Tienda' });
    expect(shop).toHaveTextContent('Tienes 30 monedas');
    expect(within(shop).getByRole('button', { name: /^Te faltan 120 monedas/ })).toBeDisabled();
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
    expect(shop.querySelector('.shop-art.is-accessory svg.mascot-prisma .acc-lentes')).not.toBeNull();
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
    // 149: 29 misiones del día (145) y 4 estrellas de puzzles.
    seedProgress({
      monthly: { '2026-11': { quests: 29 } },
      puzzles: { 'laberinto/uno': { stars: 3, at: DAY }, 'regex/dos': { stars: 1, at: DAY } },
    });
    renderWithGame(<Profile />);
    const shop = screen.getByRole('group', { name: 'Tienda' });
    expect(shop).toHaveTextContent('Tienes 149 monedas.');
    const short = within(shop).getByRole('button', { name: /^Te falta 1 moneda(?!s)/ });
    expect(short).toBeDisabled();
    expect(short).toHaveTextContent(/^Te falta 1 moneda para Holograma$/);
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
  seedProgress({ ...perfect(4), ...withCoins(160), achievements: { michi: DAY } });
  const user = userEvent.setup();
  const { container } = renderWithGame(<Profile />);
  expect(await axeViolations(container)).toEqual([]);
  // También con la confirmación de compra abierta.
  await user.click(screen.getByRole('button', { name: /^150 monedas · Comprar/ }));
  expect(await axeViolations(container)).toEqual([]);
});

// La miniatura de cada tema no puede usar los tokens de su capa (las capas se bajan solo si el tema está puesto): lleva
// sus colores escritos, y esta prueba avisa si se separan de la capa.
const THEMES_DIR = fileURLToPath(new NodeURL('../../themes/', import.meta.url));

/** El valor de un token de una capa en un modo, siguiendo los `var(--x)` (en claro, lo que no redefine sale del oscuro). */
function layerToken(theme: ThemeId, mode: 'light' | 'dark', name: string): string | undefined {
  const css = readFileSync(`${THEMES_DIR}${theme}.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const block = (selector: string) => {
    const at = css.indexOf(`${selector} {`);
    const body = css.slice(at + selector.length + 2, css.indexOf('}', at));
    return new Map([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim().replace(/\s+/g, ' ')]));
  };
  const dark = block(`:root[data-skin='${theme}']`);
  const light = block(`:root[data-skin='${theme}'][data-theme='light']`);
  const lookup = (n: string) => (mode === 'light' ? (light.get(n) ?? dark.get(n)) : dark.get(n));
  let value = lookup(name);
  for (let m = /^var\((--[\w-]+)\)$/.exec(value ?? ''); m; m = /^var\((--[\w-]+)\)$/.exec(value ?? '')) value = lookup(m[1]);
  return value;
}

describe.each(THEMES.map((t) => t.id))('la miniatura de %s', (theme) => {
  it('lleva los colores de su capa, en claro y en oscuro', () => {
    const colors = Object.entries(SKIN_ART[theme]);
    expect(colors.length).toBeGreaterThanOrEqual(6);
    for (const [key, [light, dark]] of colors) {
      const token = `--${key.replace(/[A-Z0-9]/g, (c) => `-${c.toLowerCase()}`)}`;
      expect([light, dark], `${theme} ${token}`).toEqual([layerToken(theme, 'light', token), layerToken(theme, 'dark', token)]);
    }
  });
});
