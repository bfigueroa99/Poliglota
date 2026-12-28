// @vitest-environment jsdom
// La sección Puzzles jugada desde la app, como la juega alguien: las entradas (navegación, inicio y Práctica), el
// índice con todo abierto, la pantalla de un puzzle, un puzzle de cada tipo resuelto de punta a punta (con la XP, las
// estrellas guardadas y los logros), que repetir no dé XP y mejorar sí, y la revancha del fantasma. Con axe.

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dayOf, type Progress } from '../core/game';
import { AUTOMATAS } from '../puzzles/automatas/puzzles';
import { COMPUERTAS } from '../puzzles/compuertas/puzzles';
import { GHOST_PUZZLES } from '../puzzles/fantasma/puzzles';
import { FABRICA } from '../puzzles/fabrica/puzzles';
import { INVERNADERO } from '../puzzles/invernadero/puzzles';
import { LABERINTOS } from '../puzzles/laberinto/data';
import { CASES } from '../puzzles/misterio/cases';
import { REGEX_PUZZLES } from '../puzzles/regex/puzzles';
import { KATAS } from '../puzzles/banco/katas';
import { TRANSMISIONES } from '../puzzles/transmisiones/days';
import { deviceSeed, inputFor } from '../puzzles/transmisiones/rules';
import { fillAutomaton } from '../test/automatas';
import { fillCircuit } from '../test/compuertas';
import { axeViolations, renderApp, savedProgress, seedProgress, typed, vimTyped } from '../test/utils';

// El Misterio SQL corre SQLite en un worker; jsdom no tiene workers, así que corre en el mismo hilo.
vi.mock('../puzzles/misterio/client', async () => (await import('../test/sql')).clientHere);

/** Sin misiones hoy: así la XP guardada es solo la de los puzzles (las misiones tienen sus pruebas en core/). */
function seed(patch: Partial<Progress> = {}): Progress {
  return seedProgress({ quests: { day: dayOf(new Date()), list: [], counts: {}, done: [] }, ...patch });
}

const kindSection = (name: string) => screen.getByRole('region', { name });
const aviso = () => screen.getByRole('region', { name: /^(¡Puzzle resuelto!|¡Mejoraste tus estrellas!|Resuelto otra vez)$/ });
const primeros = LABERINTOS[0];
const KEY = `laberinto/${primeros.id}`;

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('las entradas a Puzzles', () => {
  it('la navegación principal, una tarjeta en el inicio y un enlace en Práctica', async () => {
    seed();
    const user = userEvent.setup();
    renderApp();
    expect(screen.getByRole('link', { name: /^Puzzles ?Laberintos de Vim/ })).toHaveAttribute('href', '#puzzles');
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    await user.click(within(nav).getByRole('link', { name: 'Puzzles' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Puzzles' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Puzzles' })).toHaveAttribute('aria-current', 'page');
    expect(document.title).toBe('Puzzles · Políglota');

    await user.click(within(nav).getByRole('link', { name: 'Práctica' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Práctica' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Puzzles ?Laberintos de Vim/ })).toHaveAttribute('href', '#puzzles');
  });
});

describe('la lección que enlaza a su puzzle', () => {
  it('«Autómatas finitos deterministas» lleva al primer puzzle de Autómatas; pasa axe', async () => {
    seed();
    renderApp('#nivel-teoria-de-la-computacion--afd');
    expect(await screen.findByRole('heading', { level: 1, name: 'Autómatas finitos deterministas' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Autómatas' });
    expect(link).toHaveAttribute('href', `#puzzle-automatas--${AUTOMATAS[0].id}`);
    expect(link.closest('p')).toHaveTextContent('Para practicar lo mismo de otra forma, prueba el puzzle Autómatas.');
    expect(await axeViolations()).toEqual([]);
  });

  it('«Compuertas y álgebra booleana» lleva al primer puzzle de Compuertas; pasa axe', async () => {
    // Es el primero del segundo mundo: se abre con el jefe del primero dominado.
    const at = '2026-12-20T10:00:00.000Z';
    seed({ levels: { 'arquitectura/jefe-datos': { stars: 3, completions: 2, firstAt: at, lastAt: at, mastery: 2 } } });
    renderApp('#nivel-arquitectura--compuertas');
    expect(await screen.findByRole('heading', { level: 1, name: 'Compuertas y álgebra booleana' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Compuertas' });
    expect(link).toHaveAttribute('href', `#puzzle-compuertas--${COMPUERTAS[0].id}`);
    expect(link.closest('p')).toHaveTextContent('Para practicar lo mismo de otra forma, prueba el puzzle Compuertas.');
    expect(await axeViolations()).toEqual([]);
  });

  it('un nivel sin puzzle no muestra el enlace', async () => {
    seed();
    renderApp('#nivel-vim--modos');
    expect(await screen.findByRole('heading', { level: 1, name: 'Una tecla, dos modos' })).toBeInTheDocument();
    expect(screen.queryByText(/Para practicar lo mismo de otra forma/)).not.toBeInTheDocument();
  });
});

describe('el índice', () => {
  it('un apartado por tipo, con su frase, su avance y su cómo se juega; todo abierto (salvo los días por llegar) y un recomendado', async () => {
    // El 1 de diciembre de 2026: la primera Transmisión ya llegó y las otras once no.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 1, 12));
    const at = '2026-11-20T10:00:00.000Z';
    seed({ puzzles: { [KEY]: { stars: 2, at }, 'regex/ecos': { stars: 3, at } } });
    const user = userEvent.setup();
    renderApp('#puzzles');
    // La sección se carga aparte (React.lazy): la primera vez llega un momento después.
    expect(await screen.findByRole('heading', { level: 1, name: 'Puzzles' })).toBeInTheDocument();
    expect(screen.getByText(/de 95 puzzles resueltos/)).toHaveTextContent('2 de 95 puzzles resueltos · 5 de 285 estrellas');
    expect(await axeViolations()).toEqual([]);

    const names = ['Laberinto Vim', 'Crucigrama de regex', 'Tuberías de Bash', 'Ramas de Git', 'Carrera contra el fantasma', 'Invernadero', 'Fábrica', 'Banco de pruebas'];
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([...names, 'Transmisiones', 'Misterio SQL', 'Autómatas', 'Compuertas']);
    for (const name of names) {
      const section = kindSection(name);
      // Juego libre: los ocho puzzles de cada tipo son enlaces, sin candados.
      const items = within(within(section).getByRole('list', { name: `Puzzles de ${name}` })).getAllByRole('listitem');
      expect(items).toHaveLength(8);
      for (const item of items) expect(within(item).getByRole('link')).toHaveAttribute('href', expect.stringMatching(/^#puzzle-/));
      expect(within(section).getByRole('progressbar', { name: `Estrellas en ${name}` })).toBeInTheDocument();
    }
    // Las Transmisiones llegan una por día: hoy, la primera es un enlace y las otras dicen cuándo llegan, sin enlace.
    const radio = kindSection('Transmisiones');
    const days = within(within(radio).getByRole('list', { name: 'Puzzles de Transmisiones' })).getAllByRole('listitem');
    expect(days).toHaveLength(12);
    expect(within(days[0]).getByRole('link')).toHaveAttribute('href', `#puzzle-transmisiones--${TRANSMISIONES[0].id}`);
    expect(within(days[1]).queryByRole('link')).not.toBeInTheDocument();
    expect(days[1]).toHaveTextContent(TRANSMISIONES[1].title);
    expect(days[1]).toHaveTextContent('Llega el 2 de diciembre');
    expect(days[11]).toHaveTextContent('Llega el 12 de diciembre');
    expect(within(radio).getByRole('link', { name: `Recomendado: ${TRANSMISIONES[0].title}` })).toBeInTheDocument();

    const lab = kindSection('Laberinto Vim');
    expect(within(lab).getByText(/Recoge las monedas y sal del laberinto/)).toBeInTheDocument();
    expect(within(lab).getByText(/de 24 estrellas/)).toHaveTextContent('2 de 24 estrellas · 1 de 8 puzzles resueltos');
    // Cada ficha dice su dificultad con palabras y sus estrellas, si ya se resolvió.
    expect(within(lab).getByRole('link', { name: `${primeros.title} Fácil 2 de 3 estrellas` })).toHaveAttribute('href', `#puzzle-${KEY.replace('/', '--')}`);
    // El recomendado es el siguiente sin resolver: el botón y su ficha marcada.
    const next = LABERINTOS[1];
    expect(within(lab).getByRole('link', { name: `Recomendado: ${next.title}` })).toHaveAttribute('href', `#puzzle-laberinto--${next.id}`);
    expect(within(lab).getByRole('link', { name: `Recomendado ${next.title} Fácil Sin resolver` })).toBeInTheDocument();
    const regex = kindSection('Crucigrama de regex');
    expect(within(regex).getByRole('link', { name: `Recomendado: ${REGEX_PUZZLES[0].title}` })).toBeInTheDocument();
    expect(within(regex).getByRole('link', { name: 'Ecos Difícil 3 de 3 estrellas' })).toBeInTheDocument();

    // El cómo se juega está plegado y se abre.
    const howTo = within(lab).getByText('Cómo se juega');
    expect(howTo.closest('details')).not.toHaveAttribute('open');
    await user.click(howTo);
    expect(howTo.closest('details')).toHaveAttribute('open');
    expect(within(lab).getByText(/Solo cuenta dónde queda el cursor/)).toBeVisible();
    expect(await axeViolations()).toEqual([]);
  });
});

describe('la pantalla de un puzzle', () => {
  it('el tipo en el h1, el título en un h2, Salir y el cómo se juega abierto la primera vez, una sola vez', async () => {
    seed();
    renderApp(`#puzzle-${KEY.replace('/', '--')}`);
    expect(await screen.findByRole('heading', { level: 1, name: 'Laberinto Vim' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: primeros.title })).toBeInTheDocument();
    expect(screen.getByText('Fácil')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Salir' })).toHaveAttribute('href', '#puzzles');
    // Sin barra de navegación: es una pantalla de juego.
    expect(screen.queryByRole('navigation', { name: 'Principal' })).not.toBeInTheDocument();
    expect(document.title).toBe(`${primeros.title} · Puzzles · Políglota`);
    // El laberinto trae su propio cómo se juega en los datos; la pantalla lo muestra una vez, abierto la primera vez.
    expect(screen.getAllByText('Cómo se juega')).toHaveLength(1);
    expect(screen.getByText('Cómo se juega').closest('details')).toHaveAttribute('open');
    // El editor se queda con el foco: las primeras teclas no se pierden.
    const editor = screen.getByRole('textbox', { name: /Laberinto Vim/ });
    await new Promise((r) => requestAnimationFrame(r));
    expect(editor).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
  });

  it('sin editor, el foco va al título; con un tipo ya jugado, el cómo se juega empieza plegado', async () => {
    seed({ puzzles: { 'regex/ecos': { stars: 1, at: '2026-11-20T10:00:00.000Z' } } });
    renderApp(`#puzzle-regex--${REGEX_PUZZLES[1].id}`);
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Crucigrama de regex' });
    await waitFor(() => expect(h1).toHaveFocus());
    expect(screen.getByText('Cómo se juega').closest('details')).not.toHaveAttribute('open');
  });

  it('«Jugar de nuevo» vuelve a empezar y, si el tipo no toma el foco, lo deja en el título del puzzle', async () => {
    seed();
    const user = userEvent.setup();
    renderApp('#puzzle-tuberias--paginas-perdidas');
    await user.click(await screen.findByRole('button', { name: 'Agregar grep' }));
    await user.click(screen.getByRole('radio', { name: '404' }));
    await user.click(screen.getByRole('button', { name: 'Agregar wc' }));
    expect(aviso()).toHaveAccessibleName('¡Puzzle resuelto!');
    expect(await axeViolations()).toEqual([]);
    await user.click(within(aviso()).getByRole('button', { name: 'Jugar de nuevo' }));
    expect(screen.queryByRole('heading', { name: '¡Resuelto!' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Agregar grep' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Páginas perdidas' })).toHaveFocus());
  });

  it('una Transmisión que todavía no llega dice cuándo llega y no se juega', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 1, 23, 59));
    seed();
    renderApp(`#puzzle-transmisiones--${TRANSMISIONES[1].id}`);
    expect(await screen.findByRole('heading', { level: 1, name: 'Transmisiones' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: TRANSMISIONES[1].title })).toBeInTheDocument();
    expect(screen.getByText(/^Esta transmisión llega el 2 de diciembre\./)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a Puzzles' })).toHaveAttribute('href', '#puzzles');
    expect(await axeViolations()).toEqual([]);
  });

  it('un puzzle que no existe lo dice y lleva de vuelta a la sección', async () => {
    seed();
    renderApp('#puzzle-laberinto--no-existe');
    expect(await screen.findByRole('heading', { level: 1, name: 'Ese puzzle no existe' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a Puzzles' })).toHaveAttribute('href', '#puzzles');
  });
});

describe('resolver un puzzle de cada tipo desde la app', () => {
  it('cada uno da su XP, guarda sus estrellas y sus logros, y el índice lo muestra', { timeout: 30_000 }, async () => {
    // El 1 de diciembre de 2026: ya llegó la primera Transmisión.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 1, 12));
    seed();
    const user = userEvent.setup();
    renderApp('#puzzles');
    expect(await screen.findByRole('heading', { level: 1, name: 'Puzzles' })).toBeInTheDocument();

    /** Del índice al recomendado de un tipo. */
    async function open(kind: string, title: string) {
      await user.click(within(kindSection(kind)).getByRole('link', { name: `Recomendado: ${title}` }));
      expect(await screen.findByRole('heading', { level: 2, name: title })).toBeInTheDocument();
    }
    /** El aviso de resuelto: estrellas, XP y el camino de vuelta. */
    async function solved(xp: number, achievement?: string) {
      const box = aviso();
      expect(box).toHaveAccessibleName('¡Puzzle resuelto!');
      expect(within(box).getByRole('img', { name: '3 de 3 estrellas' })).toBeInTheDocument();
      expect(within(box).getByText(`+${xp} XP`)).toBeInTheDocument();
      // Junto a la XP, las monedas: una por estrella.
      expect(within(box).getByText('+3 monedas')).toBeInTheDocument();
      if (achievement) expect(within(box).getByText(achievement)).toBeInTheDocument();
      // Ninguno de estos es el último de la sección: siempre hay un siguiente (el último lo prueba core/puzzles.test.ts).
      expect(within(box).getByRole('link', { name: 'Siguiente puzzle' })).toBeInTheDocument();
      expect(await axeViolations()).toEqual([]);
      await user.click(within(box).getByRole('link', { name: 'Volver a Puzzles' }));
      expect(await screen.findByRole('heading', { level: 1, name: 'Puzzles' })).toBeInTheDocument();
    }

    // Laberinto: con las teclas de su solución, en el par.
    await open('Laberinto Vim', primeros.title);
    await user.keyboard(vimTyped(primeros.solution));
    expect(screen.getByText('Ganaste 30 XP y 3 monedas.')).toBeInTheDocument();
    await solved(30, 'Primer puzzle');
    expect(savedProgress().puzzles?.[KEY]).toMatchObject({ stars: 3 });
    expect(savedProgress().xp).toBe(30);
    expect(savedProgress().achievements).toHaveProperty('primer-puzzle');
    expect(within(kindSection('Laberinto Vim')).getByRole('link', { name: `${primeros.title} Fácil 3 de 3 estrellas` })).toBeInTheDocument();
    expect(within(kindSection('Laberinto Vim')).getByRole('link', { name: `Recomendado: ${LABERINTOS[1].title}` })).toBeInTheDocument();

    // Crucigrama: letra por letra desde la primera casilla (cada letra pasa a la siguiente).
    const cross = REGEX_PUZZLES[0];
    await open('Crucigrama de regex', cross.title);
    await user.click(screen.getByRole('textbox', { name: 'Fila 1, columna 1' }));
    await user.keyboard(cross.solution.join(''));
    await solved(30);
    expect(savedProgress().puzzles?.[`regex/${cross.id}`]).toMatchObject({ stars: 3 });

    // Tuberías: grep con el patrón 404 y después wc, el par.
    await open('Tuberías de Bash', 'Páginas perdidas');
    await user.click(screen.getByRole('button', { name: 'Agregar grep' }));
    await user.click(screen.getByRole('radio', { name: '404' }));
    await user.click(screen.getByRole('button', { name: 'Agregar wc' }));
    await solved(30);
    expect(savedProgress().puzzles?.['tuberias/paginas-perdidas']).toMatchObject({ stars: 3 });

    // Invernadero: la solución de referencia en JavaScript, reproducida al instante.
    const row = INVERNADERO[0];
    await open('Invernadero', row.title);
    const editor = screen.getByRole('textbox', { name: 'Tu programa · JavaScript' });
    await user.clear(editor);
    await user.click(editor);
    await user.paste(row.solution);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Velocidad' }), 'Al instante');
    await user.click(screen.getByRole('button', { name: 'Ejecutar' }));
    // El programa corre aparte: el aviso llega cuando termina la reproducción.
    expect(await screen.findByText('¡Meta cumplida! Gastaste 10 de batería (par 10).')).toBeInTheDocument();
    await solved(30);
    expect(savedProgress().puzzles?.[`invernadero/${row.id}`]).toMatchObject({ stars: 3 });

    // Fábrica: la solución de referencia arma la primera cinta y la fábrica corre al instante.
    const cinta = FABRICA[0];
    await open('Fábrica', cinta.title);
    const builder = screen.getByRole('textbox', { name: 'Tu programa · JavaScript' });
    await user.clear(builder);
    await user.click(builder);
    await user.paste(cinta.solution);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Velocidad' }), 'Al instante');
    await user.click(screen.getByRole('button', { name: 'Ejecutar' }));
    expect(await screen.findByText(/^¡Pedido cumplido en el tic \d+! Tu fábrica cuesta 7 \(par 7\)\.$/)).toBeInTheDocument();
    await solved(30);
    expect(savedProgress().puzzles?.[`fabrica/${cinta.id}`]).toMatchObject({ stars: 3 });

    // Banco de pruebas: la solución clara de la primera kata, enviada a la primera.
    const kata = KATAS[0];
    await open('Banco de pruebas', kata.title);
    const solution = screen.getByRole('textbox', { name: 'Tu solución · JavaScript' });
    await user.clear(solution);
    await user.click(solution);
    await user.paste(kata.solutions[0].javascript);
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(await screen.findByRole('region', { name: 'Aceptada' })).toBeInTheDocument();
    await solved(30);
    expect(savedProgress().puzzles?.[`banco/${kata.id}`]).toMatchObject({ stars: 3 });

    // Transmisiones: las dos respuestas de la entrada de este dispositivo, escritas a mano.
    const day = TRANSMISIONES[0];
    await open('Transmisiones', day.title);
    const input = inputFor(day, deviceSeed());
    await user.type(screen.getByRole('textbox', { name: 'Respuesta de la parte 1' }), `${day.solve1(input)}{Enter}`);
    await user.type(screen.getByRole('textbox', { name: 'Respuesta de la parte 2' }), `${day.solve2(input)}{Enter}`);
    // El siguiente se salta las Transmisiones que no llegan: es el primer caso del Misterio SQL.
    await solved(30);
    expect(savedProgress().puzzles?.[`transmisiones/${day.id}`]).toMatchObject({ stars: 3 });

    // Misterio SQL: la consulta que lo resuelve y, con su fila a la vista, la acusación a la primera.
    const mystery = CASES[0];
    await open('Misterio SQL', mystery.title);
    const query = screen.getByRole('textbox', { name: 'Tu consulta (SQL)' });
    await user.clear(query);
    await user.click(query);
    await user.paste(mystery.solution);
    await user.click(screen.getByRole('button', { name: 'Ejecutar' }));
    expect(await screen.findByRole('cell', { name: mystery.answer })).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: '¿Quién fue? Escribe su nombre completo' }), `${mystery.answer}{Enter}`);
    // Es el primero de los tres casos: le sigue «La muestra perdida».
    await solved(30);
    expect(savedProgress().puzzles?.[`misterio/${mystery.id}`]).toMatchObject({ stars: 3 });

    // Autómatas: la tabla del autómata de referencia, enviada a la primera.
    const automaton = AUTOMATAS[0];
    await open('Autómatas', automaton.title);
    await fillAutomaton(user, automaton.solution);
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    await solved(30);
    expect(savedProgress().puzzles?.[`automatas/${automaton.id}`]).toMatchObject({ stars: 3 });

    // Compuertas: la solución guardada, cableada con las listas, y Probar.
    const circuit = COMPUERTAS[0];
    await open('Compuertas', circuit.title);
    await fillCircuit(user, circuit, circuit.solution);
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    await solved(30);
    expect(savedProgress().puzzles?.[`compuertas/${circuit.id}`]).toMatchObject({ stars: 3 });

    // Ramas de Git: los dos comandos de la solución.
    await open('Ramas de Git', 'Una rama para probar');
    await user.type(screen.getByRole('textbox', { name: 'Tu comando' }), 'git switch -c radar{Enter}git commit{Enter}');
    await solved(30);

    // Fantasma: el texto sin errores, mucho antes que el rival de la primera vez. Con eso, uno de cada tipo.
    const ghost = GHOST_PUZZLES[0];
    await open('Carrera contra el fantasma', ghost.title);
    expect(screen.getByRole('textbox', { name: 'Escribe el texto' })).toHaveFocus();
    await user.keyboard(typed(ghost.text));
    await solved(30, 'Todo terreno');

    const saved = savedProgress();
    expect(saved.xp).toBe(360);
    expect(Object.keys(saved.puzzles ?? {}).sort()).toEqual(
      ['fantasma/haiku-del-bug', KEY, `regex/${cross.id}`, 'tuberias/paginas-perdidas', 'ramas/primera-rama', `invernadero/${row.id}`, `fabrica/${cinta.id}`, `banco/${kata.id}`, `transmisiones/${day.id}`, `misterio/${mystery.id}`, `automatas/${automaton.id}`, `compuertas/${circuit.id}`].sort(),
    );
    expect(Object.values(saved.puzzles ?? {}).every((r) => r.stars === 3 && !Number.isNaN(Date.parse(r.at)))).toBe(true);
    expect(saved.achievements).toHaveProperty('todo-terreno');
    // Resolver algo nuevo sostiene la racha; las misiones vieron doce aciertos.
    expect(saved.streak.count).toBe(1);
    expect(saved.quests?.counts.right).toBe(12);
    expect(screen.getByText(/de 95 puzzles resueltos/)).toHaveTextContent('12 de 95 puzzles resueltos · 36 de 285 estrellas');
  });
});

describe('el último puzzle de la sección', () => {
  it('al resolverlo no ofrece «Siguiente puzzle»: «Volver a Puzzles» pasa a ser el botón principal', async () => {
    seed();
    const user = userEvent.setup();
    const last = COMPUERTAS[COMPUERTAS.length - 1];
    renderApp(`#puzzle-compuertas--${last.id}`);
    await screen.findByRole('heading', { level: 2, name: last.title });
    await fillCircuit(user, last, last.solution);
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    const box = aviso();
    expect(box).toHaveAccessibleName('¡Puzzle resuelto!');
    expect(within(box).queryByRole('link', { name: 'Siguiente puzzle' })).not.toBeInTheDocument();
    expect(within(box).getByRole('link', { name: 'Volver a Puzzles' })).toHaveClass('btn', 'primary');
    expect(await axeViolations()).toEqual([]);
  });
});

describe('repetir y mejorar', () => {
  it('mejorar da la XP de las estrellas nuevas; repetir (de nuevo o con Reiniciar) no da nada ni baja lo guardado', async () => {
    const first = '2026-11-01T09:00:00.000Z';
    seed({ xp: 100, puzzles: { [KEY]: { stars: 1, at: first } } });
    const user = userEvent.setup();
    renderApp(`#puzzle-${KEY.replace('/', '--')}`);
    expect(await screen.findByText('Tu mejor:')).toBeInTheDocument();
    expect(screen.getByText('Tu mejor:').parentElement).toContainElement(screen.getByRole('img', { name: '1 de 3 estrellas' }));

    // De 1 a 3 estrellas: 2 × 10 XP, y la fecha de la primera vez no cambia.
    await user.keyboard(vimTyped(primeros.solution));
    expect(aviso()).toHaveAccessibleName('¡Mejoraste tus estrellas!');
    expect(within(aviso()).getByText('+20 XP')).toBeInTheDocument();
    expect(savedProgress().xp).toBe(120);
    expect(savedProgress().puzzles?.[KEY]).toEqual({ stars: 3, at: first });
    expect(savedProgress().streak.count).toBe(1);

    // Jugar de nuevo remonta el laberinto: igual de bien no da XP.
    await user.click(screen.getByRole('button', { name: 'Jugar de nuevo' }));
    expect(screen.queryByRole('region', { name: /resuelto|Mejoraste/i })).not.toBeInTheDocument();
    expect(screen.getByText(`Teclas: 0 / par ${primeros.par}`)).toBeInTheDocument();
    // El laberinto nuevo toma el foco solo: se sigue con el teclado.
    await waitFor(() => expect(screen.getByRole('textbox', { name: /Laberinto Vim/ })).toHaveFocus());
    await user.keyboard(vimTyped(primeros.solution));
    expect(aviso()).toHaveAccessibleName('Resuelto otra vez');
    expect(within(aviso()).queryByText(/^\+\d+ XP$/)).not.toBeInTheDocument();
    expect(within(aviso()).getByText('Sin XP esta vez: ya lo habías resuelto así. Mejora tus estrellas para ganar más.')).toBeInTheDocument();
    expect(savedProgress().xp).toBe(120);

    // Reiniciar dentro del mismo laberinto y salir con dos teclas de más: 2 estrellas, sin XP y sin bajar las 3.
    await user.click(screen.getByRole('button', { name: 'Reiniciar' }));
    await user.keyboard(vimTyped(`lh${primeros.solution}`));
    expect(within(aviso()).getByRole('img', { name: '2 de 3 estrellas' })).toBeInTheDocument();
    expect(within(aviso()).getByText('Sin XP esta vez: tu mejor marca sigue en 3 estrellas.')).toBeInTheDocument();
    expect(savedProgress().xp).toBe(120);
    expect(savedProgress().puzzles?.[KEY]).toEqual({ stars: 3, at: first });
    expect(await axeViolations()).toEqual([]);
  });

  it('una revancha del fantasma que sube las estrellas suma la XP de la mejora, una vez', { timeout: 30_000 }, async () => {
    // El reloj de la carrera es falso (como en GhostRace.test.tsx): la prueba decide cuánto tarda cada tecla.
    let clock = 10_000;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const wait = (ms: number) =>
      act(() => {
        clock += ms;
        vi.advanceTimersByTime(ms);
      });
    const user = userEvent.setup();
    async function race(text: string, every: number) {
      for (const ch of text) {
        await user.keyboard(typed(ch));
        wait(every);
      }
    }
    const ghost = GHOST_PUZZLES[0];
    seed();
    renderApp(`#puzzle-fantasma--${ghost.id}`);
    expect(await screen.findByRole('textbox', { name: 'Escribe el texto' })).toHaveFocus();

    // Muy lenta contra el rival de 25 PPM (más de un 10 % detrás): una estrella, y la XP de la primera vez.
    await race(ghost.text, 600);
    expect(aviso()).toHaveAccessibleName('¡Puzzle resuelto!');
    expect(within(aviso()).getByRole('img', { name: '1 de 3 estrellas' })).toBeInTheDocument();
    expect(savedProgress().xp).toBe(10);
    expect(savedProgress().puzzles?.[`fantasma/${ghost.id}`]?.stars).toBe(1);

    // La revancha (en el mismo montaje) contra esa carrera, mucho más rápida: tres estrellas y 2 × 10 XP.
    await user.click(screen.getByRole('button', { name: 'Revancha' }));
    await race(ghost.text, 100);
    expect(aviso()).toHaveAccessibleName('¡Mejoraste tus estrellas!');
    expect(within(aviso()).getByRole('img', { name: '3 de 3 estrellas' })).toBeInTheDocument();
    expect(within(aviso()).getByText('+20 XP')).toBeInTheDocument();
    expect(savedProgress().xp).toBe(30);
    expect(savedProgress().puzzles?.[`fantasma/${ghost.id}`]?.stars).toBe(3);
  });
});
