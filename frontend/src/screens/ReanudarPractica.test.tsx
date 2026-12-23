// @vitest-environment jsdom
// La práctica (de una pista, de un mundo o el repaso rápido de un nivel) y repasar por adelantado a medias también
// sobreviven a recargar la página (#240): al volver, el mismo ejercicio, con la misma lista y los mismos errores; el
// inicio las ofrece con su enlace. El desafío todavía no se guarda (Reanudar.test.tsx): no tiene enlace propio por
// donde retomarlo.
// «Recargar» aquí es desmontar la app y montarla otra vez sobre el mismo localStorage.

import { act, cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUNDLED_TRACKS, loadBundledTrack } from '../content';
import { addDays, dayOf, type LevelRecord } from '../core/game';
import { loadSavedPlay, saveSavedPlay, type SavedPlay } from '../core/resume';
import { exerciseKey } from '../core/review';
import { pickPractice, QUICK_SIZE } from '../core/rounds';
import type { ChoiceExercise, InputExercise, Track } from '../core/types';
import { axeViolations, renderApp, renderWithGame, savedProgress, seedProgress } from '../test/utils';
import { Player, type PlaySpec } from './Player';

const suma: ChoiceExercise = { kind: 'choice', prompt: '¿Cuánto es 2 + 2?', options: ['3', '4', '5'], answer: 1, explain: 'Dos más dos son cuatro.' };
const guardar: InputExercise = { kind: 'input', prompt: '¿Qué comando guarda el archivo?', answers: [':w'], caseSensitive: true, explain: '`:w` escribe.' };

function spec(patch: Partial<PlaySpec> = {}): PlaySpec {
  return {
    mode: 'practice',
    title: 'Práctica de Vim',
    color: '#3366cc',
    items: [suma, guardar].map((exercise, i) => ({ exercise, key: `vim/prueba/${i}`, trackId: 'vim', levelId: 'prueba', syntax: 'plain' as const })),
    hearts: null,
    backHref: '#practica',
    backLabel: 'Volver a Práctica',
    practice: { trackId: 'vim' },
    ...patch,
  };
}

const button = (name: string) => screen.getByRole('button', { name });
const prompt = () => screen.getByRole('heading', { level: 2 }).textContent;
/** El enunciado como se lee en la pantalla: el código en línea, sin sus comillas invertidas. */
const shown = (ex: { prompt: string }) => ex.prompt.replace(/`/g, '');

/** Recarga: lo montado se pierde y el reproductor vuelve con lo que quedó guardado. */
function reload(patch: Partial<PlaySpec> = {}) {
  cleanup();
  const resume = loadSavedPlay();
  expect(resume).not.toBeNull();
  renderWithGame(<Player spec={spec({ ...patch, resume: resume! })} />);
}

async function answer(text: string) {
  const user = userEvent.setup();
  await user.click(screen.getByRole('textbox', { name: 'Tu respuesta' }));
  await user.paste(text);
  await user.keyboard('{Enter}');
}

afterEach(() => {
  vi.useRealTimers();
});

/** Deja terminar lo que la pantalla carga (las pistas) y lo que hace al terminar. */
async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 300));
  });
}

/** Una partida guardada de la práctica, de ejercicios de verdad (por su clave). */
function practicePlay(patch: Partial<SavedPlay> & { keys: string[] }): SavedPlay {
  const { keys, ...rest } = patch;
  return {
    version: 1,
    id: 'practica12345',
    savedAt: Date.now(),
    kind: 'practice',
    trackId: 'python',
    title: 'Práctica de Python',
    items: keys.map((key) => ({ key })),
    queue: keys.map((_, i) => i),
    turn: { index: 0, attempt: 0, hint: false, gaveUp: false },
    hearts: 0,
    solved: 0,
    mistakes: 0,
    overPar: 0,
    underPar: 0,
    belowGoal: 0,
    combo: 0,
    maxCombo: 0,
    streak: 0,
    attempts: 0,
    elapsedMs: 0,
    costly: [],
    firstTry: [],
    seen: [],
    solvedSet: [],
    ...rest,
  };
}

describe('una práctica a medias', () => {
  it('abrirla no la guarda; tras la primera respuesta, recargar sigue en el ejercicio siguiente con el error en la cola', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec()} />);
    expect(loadSavedPlay()).toBeNull();
    await user.click(button('3'));
    await user.keyboard('{Enter}');
    expect(loadSavedPlay()).toMatchObject({ kind: 'practice', trackId: 'vim', title: 'Práctica de Vim', mistakes: 1, queue: [1, 0] });

    reload();
    expect(prompt()).toBe(guardar.prompt);
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', '0 de 2 ejercicios');
    expect(await axeViolations()).toEqual([]);
    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':w{Enter}');
    await user.click(button('Continuar'));
    // El que salió mal antes de recargar sigue al final.
    expect(prompt()).toBe(suma.prompt);
    await user.click(button('4'));
    await user.keyboard('{Enter}');
    await user.click(button('Continuar'));

    expect(screen.getByRole('heading', { level: 1, name: 'Práctica terminada' })).toBeInTheDocument();
    // El error de antes de recargar cuenta: ese vuelve mañana al repaso.
    expect(screen.getByText('1 ejercicio vuelve mañana al repaso.')).toBeInTheDocument();
    expect(savedProgress().review?.['vim/prueba/0']).toMatchObject({ box: 1 });
    expect(loadSavedPlay()).toBeNull();
  });

  it('guarda dónde se practica: el mundo o el nivel del repaso rápido', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec({ practice: { trackId: 'vim', worldIndex: 2 } })} />);
    await user.click(button('3'));
    await user.keyboard('{Enter}');
    expect(loadSavedPlay()).toMatchObject({ kind: 'practice', trackId: 'vim', worldIndex: 2 });
    expect(loadSavedPlay()?.levelId).toBeUndefined();
    cleanup();
    renderWithGame(<Player spec={spec({ practice: { trackId: 'vim', levelId: 'moverse' } })} />);
    await user.click(button('3'));
    await user.keyboard('{Enter}');
    expect(loadSavedPlay()).toMatchObject({ kind: 'practice', trackId: 'vim', levelId: 'moverse' });
    expect(loadSavedPlay()?.worldIndex).toBeUndefined();
  });
});

describe('la práctica a medias en la app', () => {
  const python = BUNDLED_TRACKS.find((t) => t.id === 'python')!;
  const at = '2026-11-01T12:00:00.000Z';
  const rec: LevelRecord = { stars: 2, completions: 1, firstAt: at, lastAt: at, mastery: 2 };
  const level = python.worlds[0].levels[0];
  const levels = { [`python/${level.id}`]: rec };
  const noon = (day: string) => {
    const [y, m, d] = day.split('-').map(Number);
    return new Date(y, m - 1, d, 12);
  };

  /**
   * Un día en que la práctica empieza con un ejercicio de escribir la respuesta: así la prueba lo contesta igual
   * siempre. `seed` arma la semilla como la arma la pantalla (screens/Sessions.tsx, PracticeSession).
   */
  async function dayWithInputs(seed: (day: string) => string, n: number, only?: string[]): Promise<{ day: string; first: InputExercise; second: { prompt: string } }> {
    const track = (await loadBundledTrack('python')) as Track;
    for (let i = 0; i < 200; i++) {
      const day = addDays('2026-12-01', i);
      const items = pickPractice(track, { levels, today: day, ...(only ? { only } : {}) }, n, seed(day));
      const [a, b] = items.map((it) => it.exercise);
      if (a?.kind === 'input' && b && 'prompt' in b) return { day, first: a, second: b };
    }
    throw new Error('Ningún día trae una práctica que empiece con un ejercicio de escribir la respuesta');
  }

  // El reloj, quieto en el mediodía de ese día (como en Daily.test.tsx): la semilla de la práctica lleva el día.
  function on(day: string) {
    vi.useFakeTimers({ toFake: ['Date', 'performance'] });
    vi.setSystemTime(noon(day));
  }

  it('recargar la práctica de la pista sigue en el mismo ejercicio; el inicio la ofrece con su enlace', async () => {
    const { day, first, second } = await dayWithInputs((d) => `practica/python/${d}/0/0`, 10);
    on(day);
    seedProgress({ levels });
    const user = userEvent.setup();
    renderApp('#practica-python');
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    expect(prompt()).toBe(shown(first));
    await answer('no me acuerdo');
    expect(loadSavedPlay()).toMatchObject({ kind: 'practice', trackId: 'python', title: 'Práctica de Python', mistakes: 1 });
    const total = loadSavedPlay()!.items.length;

    cleanup();
    renderApp('#practica-python');
    await screen.findByRole('progressbar', { name: 'Avance' });
    expect(prompt()).toBe(shown(second));
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', `0 de ${total} ejercicios`);

    cleanup();
    renderApp('');
    const seguir = await screen.findByRole('link', { name: 'Seguir la partida de «Práctica de Python»' });
    expect(seguir).toHaveAttribute('href', '#practica-python');
    expect(screen.getByText('Partida a medias · Python')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    await user.click(seguir);
    await screen.findByRole('progressbar', { name: 'Avance' });
    expect(prompt()).toBe(shown(second));
  });

  it('la de un mundo y el repaso rápido de un nivel se retoman solo por su enlace', async () => {
    const world = await dayWithInputs((d) => `practica/python--0/${d}/0/0`, 10, python.worlds[0].levels.map((l) => l.id));
    on(world.day);
    seedProgress({ levels });
    renderApp('#practica-python--0');
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    await answer('no me acuerdo');
    expect(loadSavedPlay()).toMatchObject({ kind: 'practice', trackId: 'python', worldIndex: 0 });

    // La de la pista entera es otra: no la retoma.
    cleanup();
    renderApp('#practica-python');
    await screen.findByRole('progressbar', { name: 'Avance' });
    expect(loadSavedPlay()).toMatchObject({ worldIndex: 0 });
    cleanup();
    renderApp('');
    expect(await screen.findByRole('link', { name: `Seguir la partida de «Práctica de «${python.worlds[0].title}»»` })).toHaveAttribute('href', '#practica-python--0');
    cleanup();
    renderApp('#practica-python--0');
    await screen.findByRole('progressbar', { name: 'Avance' });
    expect(prompt()).toBe(shown(world.second));

    vi.useRealTimers();
    const quick = await dayWithInputs((d) => `repaso-rapido/python--${level.id}/${d}/0/0`, QUICK_SIZE, [level.id]);
    cleanup();
    on(quick.day);
    seedProgress({ levels });
    renderApp(`#repaso-rapido-python--${level.id}`);
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    await answer('no me acuerdo');
    expect(loadSavedPlay()).toMatchObject({ kind: 'practice', trackId: 'python', levelId: level.id });
    cleanup();
    renderApp('');
    expect(await screen.findByRole('link', { name: `Seguir la partida de «Repaso rápido de «${level.title}»»` })).toHaveAttribute(
      'href',
      `#repaso-rapido-python--${level.id}`,
    );
    cleanup();
    renderApp(`#repaso-rapido-python--${level.id}`);
    await screen.findByRole('progressbar', { name: 'Avance' });
    expect(prompt()).toBe(shown(quick.second));
  });
});

describe('repasar por adelantado a medias', () => {
  /** Dos ejercicios de escribir la respuesta, de verdad, con su clave del repaso. */
  async function twoInputs() {
    const rust = (await loadBundledTrack('rust')) as Track;
    const found = rust.worlds.flatMap((w) =>
      w.levels.flatMap((l) => l.exercises.filter((e): e is InputExercise => e.kind === 'input').map((ex) => ({ ex, key: exerciseKey('rust', l.id, ex) }))),
    );
    return [found[0], found[1]];
  }

  it('recargar sigue en el mismo ejercicio; el inicio lo ofrece; al terminar se cierra como siempre y se borra', async () => {
    const today = dayOf(new Date());
    const [later, sooner] = await twoInputs();
    seedProgress({
      review: {
        [later.key]: { box: 3, due: addDays(today, 5), misses: 0 },
        [sooner.key]: { box: 2, due: addDays(today, 2), misses: 0 },
      },
    });
    const user = userEvent.setup();
    renderApp('#repaso-adelantado');
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    // Primero el que vence antes; se falla y se recarga sin pulsar «Continuar».
    expect(prompt()).toBe(sooner.ex.prompt);
    expect(loadSavedPlay()).toBeNull();
    await answer('no me acuerdo');
    expect(loadSavedPlay()).toMatchObject({ kind: 'ahead', day: today, title: 'Repaso por adelantado', mistakes: 1 });

    cleanup();
    renderApp('');
    const seguir = await screen.findByRole('link', { name: 'Seguir la partida de «Repaso por adelantado»' });
    expect(seguir).toHaveAttribute('href', '#repaso-adelantado');
    expect(await axeViolations()).toEqual([]);
    await user.click(seguir);
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    expect(prompt()).toBe(later.ex.prompt);
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', '0 de 2 ejercicios');
    await answer(later.ex.answers[0]);
    await user.click(button('Continuar'));
    expect(prompt()).toBe(sooner.ex.prompt);
    await answer(sooner.ex.answers[0]);
    await user.click(button('Continuar'));

    expect(screen.getByRole('heading', { level: 1, name: 'Repaso por adelantado terminado' })).toBeInTheDocument();
    // El error de antes de recargar cuenta: ese vuelve mañana; el otro queda en su fecha.
    const review = savedProgress().review!;
    expect(review[sooner.key]).toMatchObject({ box: 1, due: addDays(today, 1) });
    expect(review[later.key]).toMatchObject({ box: 3, due: addDays(today, 5) });
    expect(loadSavedPlay()).toBeNull();
  });

  it('el de ayer no se sigue ni se ofrece; tampoco si hoy hay repaso, que va primero', async () => {
    const today = dayOf(new Date());
    const [later, sooner] = await twoInputs();
    const ahead = {
      [later.key]: { box: 3, due: addDays(today, 5), misses: 0 },
      [sooner.key]: { box: 2, due: addDays(today, 2), misses: 0 },
    };
    seedProgress({ review: ahead });
    renderApp('#repaso-adelantado');
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    await answer('no me acuerdo');
    const play = loadSavedPlay()!;

    // Lo que trajo la fusión con el servidor: uno vence hoy.
    cleanup();
    seedProgress({ review: { ...ahead, [later.key]: { box: 3, due: today, misses: 0 } } });
    renderApp('');
    expect(await screen.findByRole('link', { name: /^Repasar:/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Seguir la partida/ })).not.toBeInTheDocument();
    cleanup();
    renderApp('#repaso-adelantado');
    expect(await screen.findByRole('heading', { level: 1, name: 'Primero, el repaso de hoy' })).toBeInTheDocument();
    // También cuando ya cargaron las pistas: lo guardado no se retoma por encima del repaso de hoy.
    await settle();
    expect(screen.getByRole('heading', { level: 1, name: 'Primero, el repaso de hoy' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Tu respuesta' })).not.toBeInTheDocument();

    // La de ayer: el repaso por adelantado de hoy empieza de nuevo.
    cleanup();
    seedProgress({ review: ahead });
    localStorage.setItem('poliglota:partida:v1', JSON.stringify({ ...play, day: addDays(today, -1) }));
    renderApp('');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: /Seguir la partida/ })).not.toBeInTheDocument();
    cleanup();
    renderApp('#repaso-adelantado');
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    expect(prompt()).toBe(sooner.ex.prompt);
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', '0 de 2 ejercicios');
  });
});

describe('lo que la práctica guardada no hace', () => {
  const python = BUNDLED_TRACKS.find((t) => t.id === 'python')!;
  const level = python.worlds[0].levels[0];
  const at = '2026-11-01T12:00:00.000Z';

  async function keysOf(n: number) {
    const track = (await loadBundledTrack('python')) as Track;
    const lv = track.worlds[0].levels[0];
    return { lv, keys: lv.exercises.slice(0, n).map((ex) => exerciseKey('python', lv.id, ex)) };
  }

  it('no pisa la partida a medias de un nivel: la práctica se juega sin guardarse', async () => {
    seedProgress();
    const user = userEvent.setup();
    // Un nivel a medias, guardado por el reproductor.
    renderWithGame(<Player spec={spec({ mode: 'level', hearts: 3, practice: undefined, level: { trackId: 'vim', levelId: 'prueba', boss: false }, title: 'Nivel de prueba' })} />);
    await user.click(button('3'));
    await user.keyboard('{Enter}');
    const levelPlay = loadSavedPlay()!;
    expect(levelPlay).toMatchObject({ levelId: 'prueba', mistakes: 1 });

    cleanup();
    renderWithGame(<Player spec={spec()} />);
    await user.click(button('3'));
    await user.keyboard('{Enter}');
    await user.click(button('Continuar'));
    expect(loadSavedPlay()).toEqual(levelPlay);

    // Otra práctica a medias, en cambio, sí se reemplaza.
    cleanup();
    saveSavedPlay(practicePlay({ keys: ['python/x/1'] }));
    renderWithGame(<Player spec={spec()} />);
    await user.click(button('3'));
    await user.keyboard('{Enter}');
    expect(loadSavedPlay()).toMatchObject({ kind: 'practice', trackId: 'vim', mistakes: 1 });
  });

  it('retomada, sigue marcando «Ejercicio difícil» donde lo marcaba', async () => {
    const { keys } = await keysOf(2);
    seedProgress({ levels: { [`python/${level.id}`]: { stars: 2, completions: 1, firstAt: at, lastAt: at, mastery: 2 } } });
    saveSavedPlay(practicePlay({ keys, items: [{ key: keys[0], hard: true }, { key: keys[1] }] }));
    renderApp('#practica-python');
    await screen.findByRole('progressbar', { name: 'Avance' });
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', '0 de 2 ejercicios');
    expect(screen.getByText('Ejercicio difícil')).toBeInTheDocument();
  });

  it('con un ejercicio que ya no está en la pista, empieza de nuevo y la olvida', async () => {
    const { keys } = await keysOf(1);
    seedProgress({ levels: { [`python/${level.id}`]: { stars: 2, completions: 1, firstAt: at, lastAt: at, mastery: 2 } } });
    saveSavedPlay(practicePlay({ keys: [...keys, 'python/ya-no-esta/abc'] }));
    renderApp('#practica-python');
    await screen.findByRole('progressbar', { name: 'Avance' });
    await settle();
    expect(screen.getByRole('progressbar', { name: 'Avance' })).not.toHaveAttribute('aria-valuetext', '0 de 2 ejercicios');
    expect(loadSavedPlay()).toBeNull();
  });

  it('el repaso rápido a medias del nivel que viene no esconde «Continuar»: son dos cosas', async () => {
    // Con 3 estrellas y dominio 1, el nivel sigue siendo el que viene (le faltan rondas) y ya tiene repaso rápido.
    const { keys } = await keysOf(2);
    seedProgress({ lastTrack: 'python', levels: { [`python/${level.id}`]: { stars: 3, completions: 1, firstAt: at, lastAt: at, mastery: 1 } } });
    saveSavedPlay(practicePlay({ keys, levelId: level.id, title: `Repaso rápido de «${level.title}»` }));
    renderApp('');
    expect(await screen.findByRole('link', { name: `Seguir la partida de «Repaso rápido de «${level.title}»»` })).toHaveAttribute('href', `#repaso-rapido-python--${level.id}`);
    expect(screen.getByRole('link', { name: `Continuar con «${level.title}»` })).toHaveAttribute('href', `#nivel-python--${level.id}`);
    expect(await axeViolations()).toEqual([]);
  });
});
