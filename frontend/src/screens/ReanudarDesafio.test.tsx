// @vitest-environment jsdom
// El desafío de una ronda limpia a medias también sobrevive a recargar la página (#240). Tiene su enlace propio
// (`#desafio-<pista>--<nivel>`), que el nivel pone en la barra al aceptarlo: al recargar, ese enlace lo sigue en el
// mismo ejercicio, con los mismos errores, y el inicio lo ofrece. Sin un desafío a medias, el enlace no arma otro: el
// desafío se gana con una ronda limpia.
// «Recargar» aquí es desmontar la app y montarla otra vez sobre el mismo localStorage.

import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { BUNDLED_TRACKS, loadBundledTrack } from '../content';
import type { LevelRecord } from '../core/game';
import { loadSavedPlay, saveSavedPlay, type SavedPlay } from '../core/resume';
import { catalogItems } from '../core/rounds';
import type { ChoiceExercise, InputExercise, Track } from '../core/types';
import { axeViolations, renderApp, renderWithGame, seedProgress } from '../test/utils';
import { Player, type PlaySpec } from './Player';

const suma: ChoiceExercise = { kind: 'choice', prompt: '¿Cuánto es 2 + 2?', options: ['3', '4', '5'], answer: 1, explain: 'Dos más dos son cuatro.' };
const guardar: InputExercise = { kind: 'input', prompt: '¿Qué comando guarda el archivo?', answers: [':w'], caseSensitive: true, explain: '`:w` escribe.' };

function spec(patch: Partial<PlaySpec> = {}): PlaySpec {
  return {
    mode: 'practice',
    challenge: true,
    challengeOf: { trackId: 'vim', levelId: 'prueba' },
    title: 'Desafío: Nivel de prueba',
    color: '#3366cc',
    items: [suma, guardar].map((exercise, i) => ({ exercise, key: `vim/prueba/${i}`, trackId: 'vim', levelId: 'prueba', syntax: 'plain' as const, difficulty: 0.7, hard: true })),
    hearts: null,
    backHref: '#nivel-vim--siguiente',
    backLabel: 'Siguiente nivel',
    ...patch,
  };
}

const button = (name: string) => screen.getByRole('button', { name });
const prompt = () => screen.getByRole('heading', { level: 2 }).textContent;
const shown = (ex: { prompt: string }) => ex.prompt.replace(/`/g, '');

/** Una partida guardada, con lo mínimo; `patch` pone lo demás. */
function saved(patch: Partial<SavedPlay> & { keys: string[] }): SavedPlay {
  const { keys, ...rest } = patch;
  return {
    version: 1,
    id: 'desafio12345',
    savedAt: Date.now(),
    kind: 'challenge',
    trackId: 'python',
    levelId: 'x',
    title: 'Desafío',
    items: keys.map((key) => ({ key, hard: true })),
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

describe('un desafío a medias', () => {
  it('aceptarlo ya lo guarda; tras un error, recargar sigue en el ejercicio siguiente y lo fallado vuelve al final', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec()} />);
    // Se gana con una ronda limpia y no se vuelve a ofrecer: recargar antes de contestar no tiene que perderlo.
    expect(loadSavedPlay()).toMatchObject({ kind: 'challenge', trackId: 'vim', levelId: 'prueba', title: 'Desafío: Nivel de prueba', queue: [0, 1] });
    await user.click(button('3'));
    await user.keyboard('{Enter}');
    expect(loadSavedPlay()).toMatchObject({ kind: 'challenge', mistakes: 1, queue: [1, 0] });
    expect(loadSavedPlay()?.items).toEqual([{ key: 'vim/prueba/0', hard: true }, { key: 'vim/prueba/1', hard: true }]);

    cleanup();
    renderWithGame(<Player spec={spec({ resume: loadSavedPlay()! })} />);
    expect(prompt()).toBe(shown(guardar));
    expect(screen.getByText('Ejercicio difícil')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':w{Enter}');
    await user.click(button('Continuar'));
    expect(prompt()).toBe(suma.prompt);
    await user.click(button('4'));
    await user.keyboard('{Enter}');
    await user.click(button('Continuar'));
    expect(screen.getByRole('heading', { level: 1, name: 'Desafío terminado' })).toBeInTheDocument();
    expect(screen.getByText('1 ejercicio vuelve mañana al repaso.')).toBeInTheDocument();
    expect(loadSavedPlay()).toBeNull();
  });

  it('no pisa la partida a medias de un nivel, y una práctica no pisa la del desafío', async () => {
    seedProgress();
    const user = userEvent.setup();
    const level = saved({ keys: ['vim/otro/0'], kind: undefined, trackId: 'vim', levelId: 'otro', id: 'nivelotro123', title: 'Otro', hearts: 3 });
    saveSavedPlay(level);
    renderWithGame(<Player spec={spec()} />);
    await user.click(button('3'));
    await user.keyboard('{Enter}');
    expect(loadSavedPlay()?.id).toBe('nivelotro123');

    cleanup();
    localStorage.clear();
    seedProgress();
    renderWithGame(<Player spec={spec()} />);
    const id = loadSavedPlay()?.id;
    expect(id).toBeDefined();
    cleanup();
    renderWithGame(<Player spec={{ ...spec(), challenge: false, challengeOf: undefined, title: 'Práctica de Vim', practice: { trackId: 'vim' } }} />);
    await user.click(button('3'));
    await user.keyboard('{Enter}');
    expect(loadSavedPlay()).toMatchObject({ id, kind: 'challenge' });
  });
});

describe('el desafío a medias en la app', () => {
  const python = BUNDLED_TRACKS.find((t) => t.id === 'python')!;
  const at = '2026-11-01T12:00:00.000Z';
  const rec: LevelRecord = { stars: 3, completions: 1, firstAt: at, lastAt: at, mastery: 2 };
  const level = python.worlds[0].levels[0];
  const levels = { [`python/${level.id}`]: rec };

  /** Dos ejercicios de escribir la respuesta del primer nivel de Python, con su clave. */
  async function twoInputs() {
    const track = (await loadBundledTrack('python')) as Track;
    const found = [...catalogItems(track).values()].filter((it) => it.levelId === level.id && it.exercise.kind === 'input');
    expect(found.length).toBeGreaterThanOrEqual(2);
    return found.slice(0, 2).map((it) => ({ key: it.key, ex: it.exercise as InputExercise }));
  }

  it('su enlace lo sigue en el mismo ejercicio; el inicio lo ofrece con ese enlace', async () => {
    const [a, b] = await twoInputs();
    seedProgress({ levels });
    saveSavedPlay(saved({ keys: [a.key, b.key], levelId: level.id, title: `Desafío: ${level.title}`, queue: [1, 0], turn: { index: 1, attempt: 1, hint: false, gaveUp: false }, mistakes: 1, costly: [0], seen: [0] }));
    const user = userEvent.setup();
    renderApp(`#desafio-python--${level.id}`);
    await screen.findByRole('progressbar', { name: 'Avance' });
    expect(prompt()).toBe(shown(b.ex));
    expect(screen.getByText('Ejercicio difícil')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    cleanup();
    renderApp('');
    const seguir = await screen.findByRole('link', { name: `Seguir la partida de «Desafío: ${level.title}»` });
    expect(seguir).toHaveAttribute('href', `#desafio-python--${level.id}`);
    expect(screen.getByText('Partida a medias · Python')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    await user.click(seguir);
    await screen.findByRole('progressbar', { name: 'Avance' });
    expect(prompt()).toBe(shown(b.ex));
  });

  it('sin un desafío a medias de ese nivel, su enlace no arma otro: lleva al nivel', async () => {
    const [a] = await twoInputs();
    seedProgress({ levels });
    renderApp(`#desafio-python--${level.id}`);
    expect(await screen.findByRole('heading', { level: 1, name: `Desafío: ${level.title}` })).toBeInTheDocument();
    expect(screen.getByText(/No hay un desafío a medias de este nivel/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Jugar el nivel' })).toHaveAttribute('href', `#nivel-python--${level.id}`);
    expect(screen.queryByRole('progressbar', { name: 'Avance' })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    // El de otro nivel no se sigue desde aquí, y queda guardado.
    cleanup();
    const other = python.worlds[0].levels[1];
    saveSavedPlay(saved({ keys: [a.key], levelId: other.id, title: `Desafío: ${other.title}` }));
    renderApp(`#desafio-python--${level.id}`);
    expect(await screen.findByText(/No hay un desafío a medias de este nivel/)).toBeInTheDocument();
    expect(loadSavedPlay()?.levelId).toBe(other.id);
  });

  it('si uno de sus ejercicios ya no está, lo guardado se olvida', async () => {
    const [a] = await twoInputs();
    seedProgress({ levels });
    saveSavedPlay(saved({ keys: [a.key, 'python/no-existe/abc'], levelId: level.id, title: `Desafío: ${level.title}` }));
    renderApp(`#desafio-python--${level.id}`);
    expect(await screen.findByText(/No hay un desafío a medias de este nivel/)).toBeInTheDocument();
    expect(loadSavedPlay()).toBeNull();
  });

  it('el inicio no lo ofrece si su nivel ya no está en la pista', async () => {
    const [a] = await twoInputs();
    seedProgress({ levels });
    saveSavedPlay(saved({ keys: [a.key], levelId: 'nivel-que-no-esta', title: 'Desafío: Viejo' }));
    renderApp('');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: /Seguir la partida/ })).not.toBeInTheDocument();
    // Y se borra: como una práctica no pisa un desafío, si no, ocuparía el lugar hasta vencer.
    expect(loadSavedPlay()).toBeNull();
  });
});
