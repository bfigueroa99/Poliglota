// @vitest-environment jsdom
// El repaso del día y el reto del día a medias también sobreviven a recargar la página (#240): al volver, el mismo
// ejercicio, con la misma lista; el inicio los ofrece; el del reto se califica con lo que se hizo antes de recargar; el
// de ayer no se sigue. «Recargar» aquí es desmontar la app y montarla otra vez sobre el mismo localStorage.

import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUNDLED_TRACKS, loadBundledTrack } from '../content';
import { dailyChallenge, dailyTrackIds, type DailyChallenge } from '../core/daily';
import { addDays, dayOf, emptyProgress } from '../core/game';
import { clearSavedPlay, loadSavedPlay, saveSavedPlay, type SavedPlay } from '../core/resume';
import { exerciseKey } from '../core/review';
import type { InputExercise, Track } from '../core/types';
import { keyCount } from '../vim/keys';
import { axeViolations, renderApp, savedProgress, seedProgress, typed, vimTyped } from '../test/utils';

const button = (name: string) => screen.getByRole('button', { name });
const prompt = () => screen.getByRole('heading', { level: 2 }).textContent;

/** Dos ejercicios de escribir la respuesta, de verdad, con su clave del repaso. */
async function twoInputs() {
  const rust = (await loadBundledTrack('rust')) as Track;
  const found = rust.worlds.flatMap((w) =>
    w.levels.flatMap((l) => l.exercises.filter((e): e is InputExercise => e.kind === 'input').map((ex) => ({ ex, key: exerciseKey('rust', l.id, ex) }))),
  );
  return [found[0], found[1]];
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

describe('el repaso del día a medias', () => {
  it('recargar sigue en el mismo ejercicio, con el error en la cola; el inicio lo ofrece; al terminar se cuenta y se borra', async () => {
    const today = dayOf(new Date());
    const [a, b] = await twoInputs();
    seedProgress({
      review: {
        [a.key]: { box: 2, due: today, misses: 0 },
        [b.key]: { box: 2, due: today, misses: 0 },
      },
    });
    const user = userEvent.setup();
    renderApp('#repaso');
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    const first = prompt() === a.ex.prompt ? a : b;
    const second = first === a ? b : a;
    // Se falla el primero y, ya corregido, se recarga sin pulsar «Continuar».
    await answer('no me acuerdo');
    expect(loadSavedPlay()).toMatchObject({ kind: 'review', day: today, title: 'Repaso del día', mistakes: 1 });

    cleanup();
    renderApp('#repaso');
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    expect(prompt()).toBe(second.ex.prompt);
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', '0 de 2 ejercicios');
    expect(await axeViolations()).toEqual([]);

    // Desde el inicio: la partida va primero y lleva al repaso; el botón de «Repasar» no se repite.
    cleanup();
    renderApp('');
    const seguir = await screen.findByRole('link', { name: 'Seguir la partida de «Repaso del día»' });
    expect(seguir).toHaveAttribute('href', '#repaso');
    expect(screen.getByText('Partida a medias')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Repasar:/ })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    await user.click(seguir);
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    expect(prompt()).toBe(second.ex.prompt);
    await answer(second.ex.answers[0]);
    await user.click(button('Continuar'));
    // El que salió mal sigue al final.
    expect(prompt()).toBe(first.ex.prompt);
    await answer(first.ex.answers[0]);
    await user.click(button('Continuar'));

    expect(screen.getByRole('heading', { level: 1, name: 'Repaso terminado' })).toBeInTheDocument();
    // El error de antes de recargar cuenta: ese vuelve mañana, y el otro sube de caja.
    const review = savedProgress().review!;
    expect(review[first.key]).toMatchObject({ box: 1, due: addDays(today, 1) });
    expect(review[second.key].box).toBe(3);
    expect(loadSavedPlay()).toBeNull();
  });

  it('el de ayer no se sigue ni se ofrece: el repaso de hoy empieza de nuevo', async () => {
    const today = dayOf(new Date());
    const [a, b] = await twoInputs();
    seedProgress({
      review: {
        [a.key]: { box: 2, due: today, misses: 0 },
        [b.key]: { box: 2, due: today, misses: 0 },
      },
    });
    renderApp('#repaso');
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    const start = prompt();
    await answer('no me acuerdo');
    const play = loadSavedPlay()!;
    expect(play).toMatchObject({ kind: 'review', day: today });
    localStorage.setItem('poliglota:partida:v1', JSON.stringify({ ...play, day: addDays(today, -1) }));

    cleanup();
    renderApp('');
    expect(await screen.findByRole('link', { name: /^Repasar:/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Seguir la partida/ })).not.toBeInTheDocument();

    cleanup();
    renderApp('#repaso');
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    expect(prompt()).toBe(start);
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', '0 de 2 ejercicios');
  });
});

describe('abrir el repaso no es jugarlo', () => {
  it('abrirlo sin contestar no reemplaza la partida a medias de un nivel', async () => {
    const today = dayOf(new Date());
    const [a, b] = await twoInputs();
    const python = BUNDLED_TRACKS.find((t) => t.id === 'python')!;
    const level = python.worlds[0].levels[0];
    seedProgress({ review: { [a.key]: { box: 2, due: today, misses: 0 }, [b.key]: { box: 2, due: today, misses: 0 } } });
    const user = userEvent.setup();
    renderApp(`#nivel-python--${level.id}`);
    await user.click(await screen.findByRole('button', { name: 'Ir a los ejercicios' }));
    expect(loadSavedPlay()).toMatchObject({ levelId: level.id });

    cleanup();
    renderApp('#repaso');
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    expect(loadSavedPlay()).toMatchObject({ levelId: level.id });
    // Salir sin contestar tampoco la borra.
    await user.click(button('Salir del repaso'));
    expect(loadSavedPlay()).toMatchObject({ levelId: level.id });
    // Contestar sí: desde ahí la partida es la del repaso.
    cleanup();
    renderApp('#repaso');
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    await answer('no me acuerdo');
    expect(loadSavedPlay()).toMatchObject({ kind: 'review' });
  });

  it('el repaso a medias ya hecho en otro dispositivo no se ofrece ni se sigue: no da XP dos veces', async () => {
    const today = dayOf(new Date());
    const [a, b] = await twoInputs();
    seedProgress({ review: { [a.key]: { box: 2, due: today, misses: 0 }, [b.key]: { box: 2, due: today, misses: 0 } } });
    renderApp('#repaso');
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    await answer('no me acuerdo');
    expect(loadSavedPlay()).toMatchObject({ kind: 'review' });

    // Lo que trajo la fusión con el servidor: los dos ya se repasaron y vencen más adelante.
    cleanup();
    const later = { box: 3, due: addDays(today, 7), misses: 0 };
    seedProgress({ review: { [a.key]: later, [b.key]: later } });
    renderApp('');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: /Seguir la partida/ })).not.toBeInTheDocument();

    cleanup();
    renderApp('#repaso');
    expect(await screen.findByRole('heading', { level: 1, name: 'Nada que repasar hoy' })).toBeInTheDocument();
    expect(loadSavedPlay()).toBeNull();
    expect(savedProgress().xp).toBe(0);
    expect(savedProgress().review![a.key]).toEqual(later);
  });
});

describe('el reto del día a medias', () => {
  const IDS = BUNDLED_TRACKS.map((t) => t.id);
  const noon = (day: string) => {
    const [y, m, d] = day.split('-').map(Number);
    return new Date(y, m - 1, d, 12);
  };

  /** Un día en que el ejercicio de la pista es de escribir la respuesta: así la prueba lo contesta igual siempre. */
  async function dayWithInput(): Promise<{ day: string; c: DailyChallenge }> {
    for (let i = 0; i < 60; i++) {
      const day = addDays('2026-12-01', i);
      const tracks = await Promise.all(dailyTrackIds(day, IDS).map((id) => loadBundledTrack(id) as Promise<Track>));
      const c = dailyChallenge({ ...emptyProgress(), onboarded: true }, day, IDS, tracks);
      if (c.track?.exercise.kind === 'input') return { day, c };
    }
    throw new Error('Ningún día de diciembre trae un ejercicio de escribir la respuesta');
  }

  // El reloj, quieto en el mediodía de ese día (como en Daily.test.tsx).
  function on(day: string) {
    vi.useFakeTimers({ toFake: ['Date', 'performance'] });
    vi.setSystemTime(noon(day));
  }

  it('recargar sigue en la parte que iba y el cierre califica también lo de antes de recargar', async () => {
    const { day, c } = await dayWithInput();
    on(day);
    seedProgress();
    const user = userEvent.setup();
    renderApp('#reto');
    const editor = await screen.findByRole('textbox', { name: /Editor Vim/ });
    await waitFor(() => expect(editor).toHaveFocus());
    await user.keyboard(vimTyped(c.vim!.exercise.solution));
    // El reto de Vim salió, y se recarga sin pulsar «Continuar».
    expect(loadSavedPlay()).toMatchObject({ kind: 'daily', day, vimKeys: [[0, keyCount(c.vim!.exercise.solution)]] });

    cleanup();
    renderApp('');
    const seguir = await screen.findByRole('link', { name: 'Seguir la partida de «Reto del día»' });
    expect(seguir).toHaveAttribute('href', '#reto');
    await user.click(seguir);

    // Sigue en el texto, sin volver a Vim.
    expect(await screen.findByRole('textbox', { name: 'Escribe el texto' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /Editor Vim/ })).not.toBeInTheDocument();
    await user.keyboard(typed(c.typing!.exercise.text));
    await user.click(button('Continuar'));
    await answer(c.track!.exercise.kind === 'input' ? c.track!.exercise.answers[0] : '');
    await user.click(button('Continuar'));

    expect(screen.getByRole('heading', { level: 1, name: 'Reto del día terminado' })).toBeInTheDocument();
    const parts = screen.getByRole('list', { name: 'Cómo te fue' });
    // Las teclas de Vim de antes de recargar siguen contando.
    expect(within(parts).getAllByRole('listitem')[0].textContent).toMatch(new RegExp(`^Vim: ${keyCount(c.vim!.exercise.solution)} teclas?, par ${c.vim!.exercise.par}`));
    expect(savedProgress()).toMatchObject({ challengeDay: day });
    expect(loadSavedPlay()).toBeNull();
  });

  it('la ayuda pedida antes de recargar sigue contando al calificar', async () => {
    let found: { day: string; c: DailyChallenge } | undefined;
    for (let i = 0; i < 60 && !found; i++) {
      const day = addDays('2026-12-01', i);
      const tracks = await Promise.all(dailyTrackIds(day, IDS).map((id) => loadBundledTrack(id) as Promise<Track>));
      const c = dailyChallenge({ ...emptyProgress(), onboarded: true }, day, IDS, tracks);
      if (c.vim?.exercise.hint && c.track?.exercise.kind === 'input') found = { day, c };
    }
    if (!found) throw new Error('Ningún día de diciembre trae un reto de Vim con ayuda y un ejercicio de escribir');
    const { day, c } = found;
    on(day);
    seedProgress();
    const user = userEvent.setup();
    renderApp('#reto');
    await screen.findByRole('textbox', { name: /Editor Vim/ });
    await user.click(screen.getByRole('button', { name: /¿Necesitas ayuda\?/ }));
    expect(loadSavedPlay()).toMatchObject({ kind: 'daily', helped: [0] });

    cleanup();
    renderApp('#reto');
    const editor = await screen.findByRole('textbox', { name: /Editor Vim/ });
    expect(screen.getByText('Ayuda:')).toBeInTheDocument();
    await user.click(editor);
    await user.keyboard(vimTyped(c.vim!.exercise.solution));
    await user.click(button('Continuar'));
    await user.keyboard(typed(c.typing!.exercise.text));
    await user.click(button('Continuar'));
    await answer(c.track!.exercise.kind === 'input' ? c.track!.exercise.answers[0] : '');
    await user.click(button('Continuar'));
    const parts = screen.getByRole('list', { name: 'Cómo te fue' });
    expect(within(parts).getAllByRole('listitem')[0]).toHaveTextContent(/ · con ayuda ✗ sin XP$/);
  });

  it('el reto ya hecho (en otra pestaña o en otro dispositivo) no se ofrece ni se sigue: se olvida', async () => {
    const { day, c } = await dayWithInput();
    on(day);
    seedProgress();
    const user = userEvent.setup();
    renderApp('#reto');
    const editor = await screen.findByRole('textbox', { name: /Editor Vim/ });
    await waitFor(() => expect(editor).toHaveFocus());
    await user.keyboard(vimTyped(c.vim!.exercise.solution));
    expect(loadSavedPlay()).not.toBeNull();

    cleanup();
    seedProgress({ challengeDay: day });
    renderApp('');
    await screen.findByRole('region', { name: 'Reto del día' });
    expect(screen.queryByRole('link', { name: /Seguir la partida/ })).not.toBeInTheDocument();

    cleanup();
    renderApp('#reto');
    expect(await screen.findByRole('heading', { level: 1, name: 'Ya hiciste el reto de hoy' })).toBeInTheDocument();
    expect(loadSavedPlay()).toBeNull();
  });
});

describe('la prueba para saltar un mundo a medias', () => {
  // El jefe de «La terminal» (bash, mundo 0): primero un ejercicio de escribir la respuesta y después uno de elegir.
  const HASH = '#prueba-bash--0';
  const TITLE = 'Prueba para saltar «La terminal»';

  it('recargar sigue con las mismas vidas y el mismo error: no da otra vuelta; el inicio la ofrece', async () => {
    seedProgress({});
    const user = userEvent.setup();
    renderApp(HASH);
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    expect(screen.getByRole('img', { name: '2 de 2 vidas' })).toBeInTheDocument();
    await answer('no me acuerdo');
    expect(loadSavedPlay()).toMatchObject({ kind: 'placement', trackId: 'bash', worldIndex: 0, title: TITLE, hearts: 1, mistakes: 1 });

    cleanup();
    renderApp(HASH);
    expect(await screen.findByRole('img', { name: '1 de 2 vidas' })).toBeInTheDocument();
    // Sigue en el segundo, el de elegir: el primero, fallado, quedó al final de la cola.
    expect(screen.queryByRole('textbox', { name: 'Tu respuesta' })).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', '0 de 9 ejercicios');
    expect(await axeViolations()).toEqual([]);

    // Desde el inicio: la tarjeta lleva a la prueba, con la insignia de su pista.
    cleanup();
    renderApp('');
    const seguir = await screen.findByRole('link', { name: `Seguir la partida de «${TITLE}»` });
    expect(seguir).toHaveAttribute('href', HASH);
    expect(screen.getByText('Partida a medias · Bash')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    // El segundo error, con la vida que quedaba, termina la prueba sin pasarla.
    await user.click(seguir);
    await screen.findByRole('img', { name: '1 de 2 vidas' });
    // La respuesta es `cd /fotos`: `cd fotos` sí lleva a la carpeta.
    await user.click(screen.getByText('cd fotos'));
    await user.click(button('Comprobar'));
    await user.click(button('Ver resultado'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Todavía no: juega los niveles de «La terminal»' })).toBeInTheDocument();
    expect(loadSavedPlay()).toBeNull();
    expect(Object.keys(savedProgress().levels)).toEqual([]);
  });

  it('abrirla sin contestar no reemplaza la partida a medias de un nivel', async () => {
    const python = BUNDLED_TRACKS.find((t) => t.id === 'python')!;
    const level = python.worlds[0].levels[0];
    seedProgress({});
    const user = userEvent.setup();
    renderApp(`#nivel-python--${level.id}`);
    await user.click(await screen.findByRole('button', { name: 'Ir a los ejercicios' }));
    expect(loadSavedPlay()).toMatchObject({ levelId: level.id });

    cleanup();
    renderApp(HASH);
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    expect(loadSavedPlay()).toMatchObject({ levelId: level.id });
    await answer('no me acuerdo');
    expect(loadSavedPlay()).toMatchObject({ kind: 'placement' });
  });
  /** Una prueba de «La terminal» guardada a medias, con una vida y un error. */
  const savedTest = (patch: Partial<SavedPlay> = {}): SavedPlay => {
    const bash = BUNDLED_TRACKS.find((t) => t.id === 'bash')!;
    const boss = bash.worlds[0].levels.find((l) => l.boss)!;
    return {
      version: 1,
      id: 'prueba12345',
      savedAt: Date.now(),
      kind: 'placement',
      trackId: 'bash',
      worldIndex: 0,
      title: TITLE,
      items: Array.from({ length: 3 }, (_, i) => ({ key: `bash/${boss.id}/viejo${i}` })),
      queue: [1, 2, 0],
      turn: { index: 1, attempt: 1, hint: false, gaveUp: false },
      hearts: 1,
      solved: 0,
      mistakes: 1,
      overPar: 0,
      underPar: 0,
      belowGoal: 0,
      combo: 0,
      maxCombo: 0,
      streak: 0,
      attempts: 1,
      elapsedMs: 5000,
      costly: [0],
      firstTry: [],
      seen: [0],
      solvedSet: [],
      ...patch,
    };
  };

  it('si el jefe cambió (otros ejercicios), no se retoma: empieza de nuevo y lo guardado se olvida', async () => {
    seedProgress({});
    saveSavedPlay(savedTest());
    expect(loadSavedPlay()).toMatchObject({ kind: 'placement' });
    renderApp(HASH);
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    expect(screen.getByRole('img', { name: '2 de 2 vidas' })).toBeInTheDocument();
    await waitFor(() => expect(loadSavedPlay()).toBeNull());
  });

  it('el inicio no ofrece la prueba de un mundo que ya no está o que ya se terminó, y la olvida', async () => {
    const bash = BUNDLED_TRACKS.find((t) => t.id === 'bash')!;
    const at = new Date().toISOString();
    const done = Object.fromEntries(bash.worlds[0].levels.map((l) => [`bash/${l.id}`, { stars: 3, completions: 1, firstAt: at, lastAt: at }]));
    for (const [patch, levels] of [[{ worldIndex: 999 }, {}], [{}, done]] as const) {
      cleanup();
      seedProgress({ levels });
      saveSavedPlay(savedTest(patch));
      renderApp('');
      await screen.findByRole('heading', { level: 1 });
      expect(screen.queryByRole('link', { name: /Seguir la partida/ })).not.toBeInTheDocument();
      await waitFor(() => expect(loadSavedPlay()).toBeNull());
    }
    // Control: la misma, con el mundo por hacer, sí se ofrece.
    cleanup();
    seedProgress({});
    saveSavedPlay(savedTest());
    renderApp('');
    expect(await screen.findByRole('link', { name: `Seguir la partida de «${TITLE}»` })).toHaveAttribute('href', HASH);
  });
});

describe('el modo legendario a medias', () => {
  /** El primer nivel de Python, con 3 estrellas, y su intento legendario guardado con un acierto. */
  async function setup(stars = 3) {
    const python = (await loadBundledTrack('python')) as Track;
    const level = python.worlds[0].levels[0];
    const at = new Date().toISOString();
    seedProgress({ levels: { [`python/${level.id}`]: { stars, completions: 1, firstAt: at, lastAt: at } } });
    const keys = level.exercises.slice(0, 3).map((ex) => exerciseKey('python', level.id, ex));
    saveSavedPlay({
      version: 1,
      id: 'leyenda12345',
      savedAt: Date.now(),
      kind: 'legendary',
      trackId: 'python',
      levelId: level.id,
      title: level.title,
      items: keys.map((key) => ({ key })),
      queue: [1, 2],
      turn: { index: 1, attempt: 1, hint: false, gaveUp: false },
      hearts: 1,
      solved: 1,
      mistakes: 0,
      overPar: 0,
      underPar: 0,
      belowGoal: 0,
      combo: 1,
      maxCombo: 1,
      streak: 1,
      attempts: 1,
      elapsedMs: 5000,
      costly: [],
      firstTry: [0],
      seen: [0],
      solvedSet: [0],
    });
    return { level, hash: `#leyenda-python--${level.id}`, title: `Modo legendario: ${level.title}` };
  }

  it('el inicio la ofrece; el nivel no la toma ni la borra; el enlace legendario la sigue sin las reglas', async () => {
    const { level, hash, title } = await setup();
    renderApp('');
    const seguir = await screen.findByRole('link', { name: `Seguir la partida de «${title}»` });
    expect(seguir).toHaveAttribute('href', hash);
    expect(screen.getByText(title)).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    // El mismo nivel, jugado normal: empieza su ronda desde el principio, con sus ejercicios y no con los tres de la
    // legendaria, y abrirlo no la pisa.
    cleanup();
    renderApp(`#nivel-python--${level.id}`);
    expect(await screen.findByRole('button', { name: 'Empezar la ronda' })).toBeInTheDocument();
    expect(loadSavedPlay()).toMatchObject({ kind: 'legendary', id: 'leyenda12345' });

    cleanup();
    renderApp(hash);
    expect(await screen.findByRole('img', { name: '1 de 1 vidas' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Empezar el intento' })).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', '1 de 3 ejercicios');
    expect(await axeViolations()).toEqual([]);

    // Jugar el nivel normal sí la reemplaza, y con los ejercicios de su ronda.
    cleanup();
    await setup();
    renderApp(`#nivel-python--${level.id}`);
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Empezar la ronda' }));
    expect(screen.getByRole('progressbar', { name: 'Avance' })).not.toHaveAttribute('aria-valuetext', '0 de 3 ejercicios');
    expect(loadSavedPlay()).not.toMatchObject({ kind: 'legendary' });
  });

  it('la partida a medias del nivel no se juega como legendaria: el legendario empieza con los suyos', async () => {
    const { hash } = await setup();
    const avance = async () => {
      await userEvent.setup().click(await screen.findByRole('button', { name: 'Empezar el intento' }));
      return screen.getByRole('progressbar', { name: 'Avance' }).getAttribute('aria-valuetext');
    };
    // Sin nada guardado, cuántos trae el legendario.
    clearSavedPlay();
    renderApp(hash);
    const fresh = await avance();
    // La del nivel, con tres ejercicios y uno ya resuelto: el legendario no la toma.
    cleanup();
    await setup();
    const legend = loadSavedPlay()!;
    saveSavedPlay({ ...legend, id: 'nivel12345', kind: undefined, hearts: 3 });
    renderApp(hash);
    expect(await avance()).toBe(fresh);
    expect(fresh).not.toBe('0 de 3 ejercicios');
  });

  it('sin las 3 estrellas (otro dispositivo, o el progreso cambió) no se ofrece', async () => {
    const { title } = await setup(2);
    renderApp('');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: `Seguir la partida de «${title}»` })).not.toBeInTheDocument();
  });
});

describe('la práctica a medias', () => {
  const at = '2026-11-01T12:00:00.000Z';

  /** Una práctica con dos ejercicios de escribir, el primero ya hecho mal: falta el segundo y volver al primero. */
  async function halfway(place: Pick<SavedPlay, 'trackId' | 'worldIndex' | 'levelId'>, title: string) {
    const [a, b] = await twoInputs();
    const levels = Object.fromEntries([a, b].map(({ key }) => [key.split('/').slice(0, 2).join('/'), { stars: 2 as const, completions: 2, firstAt: at, lastAt: at, mastery: 2 }]));
    seedProgress({ levels });
    saveSavedPlay({
      version: 1, id: 'practica123', savedAt: Date.now(), kind: 'practice', ...place, title,
      items: [{ key: a.key, hard: true }, { key: b.key }], queue: [1, 0], turn: { index: 1, attempt: 1, hint: false, gaveUp: false },
      hearts: 0, solved: 0, mistakes: 1, overPar: 0, underPar: 0, belowGoal: 0, combo: 0, maxCombo: 0, streak: 0, attempts: 1, elapsedMs: 5000,
      costly: [0], firstTry: [], seen: [0], solvedSet: [],
    });
    return [a, b];
  }

  it('la de una pista: el inicio la ofrece, sigue donde iba, se vuelve a guardar y «Otra ronda» empieza de nuevo', async () => {
    const [a, b] = await halfway({ trackId: 'rust' }, 'Práctica de Rust');
    const user = userEvent.setup();
    renderApp('');
    const seguir = await screen.findByRole('link', { name: 'Seguir la partida de «Práctica de Rust»' });
    expect(seguir).toHaveAttribute('href', '#practica-rust');
    expect(screen.getByText('Partida a medias · Rust')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    await user.click(seguir);
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    expect(prompt()).toBe(b.ex.prompt);
    await answer(b.ex.answers[0]);
    expect(loadSavedPlay()).toMatchObject({ kind: 'practice', trackId: 'rust', queue: [0], solved: 1, mistakes: 1 });

    // Recargar otra vez, ya con el segundo corregido: queda el que salió mal.
    cleanup();
    renderApp('#practica-rust');
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    expect(prompt()).toBe(a.ex.prompt);
    expect(screen.getByText(/Ejercicio difícil/)).toBeInTheDocument();
    await answer(a.ex.answers[0]);
    await user.click(button('Continuar'));
    expect(screen.getByRole('heading', { level: 1, name: /terminada/ })).toBeInTheDocument();
    expect(loadSavedPlay()).toBeNull();
    await user.click(button('Otra ronda'));
    expect(await screen.findByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', expect.stringMatching(/^0 de/));
  });

  it('la de un mundo y la de un nivel se siguen por su enlace, y no por el de otra', async () => {
    const [a, b] = await twoInputs();
    const levelId = a.key.split('/')[1];
    await halfway({ trackId: 'rust', levelId }, 'Repaso rápido de «Algo»');
    renderApp('');
    expect(await screen.findByRole('link', { name: /Seguir la partida/ })).toHaveAttribute('href', `#repaso-rapido-rust--${levelId}`);
    cleanup();
    renderApp('#practica-rust');
    expect(await screen.findByRole('progressbar', { name: 'Avance' })).not.toHaveAttribute('aria-valuetext', '0 de 2 ejercicios');
    // Abrir otra práctica sin contestar no la borra.
    expect(loadSavedPlay()).toMatchObject({ id: 'practica123' });

    cleanup();
    await halfway({ trackId: 'rust', worldIndex: 0 }, 'Práctica de «Mundo»');
    renderApp('');
    expect(await screen.findByRole('link', { name: /Seguir la partida/ })).toHaveAttribute('href', '#practica-rust--0');
    cleanup();
    renderApp('#practica-rust--0');
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    expect(prompt()).toBe(b.ex.prompt);

    // La de un mundo que ya no está no se ofrece.
    cleanup();
    await halfway({ trackId: 'rust', worldIndex: 99 }, 'Práctica de «Otro»');
    renderApp('');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: /Seguir la partida/ })).not.toBeInTheDocument();
  });
});

describe('repasar por adelantado, a medias', () => {
  it('recargar sigue donde iba y el inicio lo ofrece; si algo ya vence hoy, se olvida', async () => {
    const today = dayOf(new Date());
    const [a, b] = await twoInputs();
    const review = { [a.key]: { box: 2, due: addDays(today, 2), misses: 0 }, [b.key]: { box: 2, due: addDays(today, 3), misses: 0 } };
    seedProgress({ review });
    renderApp('#repaso-adelantado');
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    const first = prompt();
    await answer('no me acuerdo');
    expect(loadSavedPlay()).toMatchObject({ kind: 'ahead', day: today, mistakes: 1 });

    cleanup();
    renderApp('');
    const seguir = await screen.findByRole('link', { name: 'Seguir la partida de «Repaso por adelantado»' });
    expect(seguir).toHaveAttribute('href', '#repaso-adelantado');
    await userEvent.setup().click(seguir);
    await screen.findByRole('textbox', { name: 'Tu respuesta' });
    expect(prompt()).not.toBe(first);

    // Lo que trajo la fusión con el servidor: uno ya vence hoy, así que le toca al repaso del día.
    cleanup();
    seedProgress({ review: { ...review, [a.key]: { box: 1, due: today, misses: 1 } } });
    renderApp('');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: /Seguir la partida/ })).not.toBeInTheDocument();
    cleanup();
    renderApp('#repaso-adelantado');
    expect(await screen.findByRole('heading', { level: 1, name: 'Primero, el repaso de hoy' })).toBeInTheDocument();
    expect(loadSavedPlay()).toBeNull();
  });
});
