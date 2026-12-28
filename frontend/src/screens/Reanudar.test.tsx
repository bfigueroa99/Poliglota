// @vitest-environment jsdom
// Una partida a medias sobrevive a recargar la página (#240): al volver, el mismo ejercicio, con la misma cola, las
// mismas vidas y los mismos errores, sin la lección; el inicio la ofrece y se puede descartar; salir con el botón,
// terminarla o quedarse sin vidas la borra. «Recargar» aquí es desmontar la app y montarla otra vez sobre el mismo
// localStorage, que es lo único que sobrevive a una recarga.

import { act, cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUNDLED_TRACKS } from '../content';
import { loadSavedPlay } from '../core/resume';
import type { ChoiceExercise, InputExercise, TypingExercise } from '../core/types';
import { axeViolations, renderApp, renderWithGame, savedProgress, seedProgress, typed } from '../test/utils';
import { Player, type PlaySpec } from './Player';

const suma: ChoiceExercise = { kind: 'choice', prompt: '¿Cuánto es 2 + 2?', options: ['3', '4', '5'], answer: 1, explain: 'Dos más dos son cuatro.', hint: 'Cuenta.' };
const guardar: InputExercise = { kind: 'input', prompt: '¿Qué comando guarda el archivo?', answers: [':w'], caseSensitive: true, explain: '`:w` escribe.' };

function spec(patch: Partial<PlaySpec> = {}): PlaySpec {
  return {
    mode: 'level',
    title: 'Nivel de prueba',
    color: '#3366cc',
    items: [suma, guardar].map((exercise, i) => ({ exercise, key: `vim/prueba/${i}`, trackId: 'vim', levelId: 'prueba', syntax: 'plain' as const })),
    hearts: 3,
    backHref: '#pista-vim',
    backLabel: 'Volver al mapa',
    lesson: { markdown: '### La idea\n\nUna idea por nivel.', syntax: 'plain', trackName: 'Vim', glyph: 'V' },
    level: { trackId: 'vim', levelId: 'prueba', boss: false },
    ...patch,
  };
}

const button = (name: string) => screen.getByRole('button', { name });

/** Recarga: lo montado se pierde y el reproductor vuelve con lo que quedó guardado. */
function reload(patch: Partial<PlaySpec> = {}) {
  cleanup();
  const resume = loadSavedPlay();
  expect(resume).not.toBeNull();
  renderWithGame(<Player spec={spec({ ...patch, resume: resume! })} />);
}

describe('una partida a medias', () => {
  it('tras un error, recargar vuelve al ejercicio siguiente sin la lección, con la vida perdida y el error en la cola', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec()} />);
    await user.click(button('Ir a los ejercicios'));
    await user.click(button('3'));
    await user.keyboard('{Enter}');
    expect(screen.getByRole('img', { name: '2 de 3 vidas' })).toBeInTheDocument();
    // Corregido y sin pulsar «Continuar»: recargar no da otra oportunidad con el mismo.
    reload();

    expect(screen.queryByRole('button', { name: 'Ir a los ejercicios' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: guardar.prompt })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '2 de 3 vidas' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', '0 de 2 ejercicios');
    expect(await axeViolations()).toEqual([]);

    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':w{Enter}');
    await user.click(button('Continuar'));
    // El que salió mal sigue al final de la cola.
    expect(screen.getByRole('heading', { level: 2, name: suma.prompt })).toBeInTheDocument();
    await user.click(button('4'));
    await user.keyboard('{Enter}');
    await user.click(button('Continuar'));

    // El cierre cuenta el error de antes de recargar, y la partida guardada se borra.
    expect(screen.getByRole('img', { name: '2 de 3 estrellas' })).toBeInTheDocument();
    expect(screen.getByText('Perdiste 1 estrella por 1 error.')).toBeInTheDocument();
    expect(savedProgress().levels['vim/prueba']).toMatchObject({ stars: 2, completions: 1 });
    expect(loadSavedPlay()).toBeNull();
  });

  it('la ayuda ya pedida sigue a la vista y sigue contando', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec()} />);
    await user.click(button('Ir a los ejercicios'));
    await user.click(screen.getByRole('button', { name: /¿Necesitas ayuda\?/ }));
    reload();
    expect(screen.getByRole('heading', { level: 2, name: suma.prompt })).toBeInTheDocument();
    expect(screen.getByText('Cuenta.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /¿Necesitas ayuda\?/ })).not.toBeInTheDocument();
    expect(loadSavedPlay()?.costly).toEqual([0]);
  });

  it('con el último ejercicio ya corregido, recargar cierra la partida', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec()} />);
    await user.click(button('Ir a los ejercicios'));
    await user.click(button('4'));
    await user.keyboard('{Enter}');
    await user.click(button('Continuar'));
    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':w{Enter}');
    reload();
    expect(await screen.findByRole('img', { name: '3 de 3 estrellas' })).toBeInTheDocument();
    expect(savedProgress().levels['vim/prueba']).toMatchObject({ stars: 3, completions: 1 });
    expect(loadSavedPlay()).toBeNull();
  });

  it('salir con el botón la borra; quedarse sin vidas, también', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec()} />);
    await user.click(button('Ir a los ejercicios'));
    await user.click(button('4'));
    await user.keyboard('{Enter}');
    await user.click(button('Continuar'));
    expect(loadSavedPlay()).not.toBeNull();
    await user.click(button('Salir del nivel'));
    await user.click(button('Salir'));
    expect(loadSavedPlay()).toBeNull();

    cleanup();
    renderWithGame(<Player spec={spec({ hearts: 1 })} />);
    await user.click(button('Ir a los ejercicios'));
    expect(loadSavedPlay()).not.toBeNull();
    await user.click(button('3'));
    await user.keyboard('{Enter}');
    expect(loadSavedPlay()).toBeNull();
  });

  it('en el desafío sin el nivel que lo ofreció y en el examen no se guarda nada', async () => {
    seedProgress();
    const user = userEvent.setup();
    // Sin `challengeOf` no hay enlace por donde retomarlo (con él sí se guarda: ReanudarDesafio.test.tsx).
    renderWithGame(<Player spec={spec({ mode: 'practice', challenge: true, hearts: null, lesson: undefined, level: undefined, practice: { trackId: 'vim' } })} />);
    await user.click(button('4'));
    await user.keyboard('{Enter}');
    expect(loadSavedPlay()).toBeNull();
    cleanup();
    renderWithGame(<Player spec={spec({ mode: 'exam', hearts: null, lesson: undefined, exam: { trackId: 'vim', trackName: 'Vim', pass: 2, worlds: [] } })} />);
    await user.click(button('4'));
    await user.keyboard('{Enter}');
    expect(loadSavedPlay()).toBeNull();
  });
});

describe('la misma partida en dos pestañas', () => {
  // Dos pestañas comparten el localStorage: aquí, dos reproductores montados a la vez sobre el mismo.
  async function upToLastChecked(user: ReturnType<typeof userEvent.setup>, tab: HTMLElement) {
    const t = within(tab);
    await user.click(t.getByRole('button', { name: 'Ir a los ejercicios' }));
    await user.click(t.getByRole('button', { name: '4' }));
    await user.click(t.getByRole('button', { name: 'Comprobar' }));
    await user.click(t.getByRole('button', { name: 'Continuar' }));
    await user.type(t.getByRole('textbox', { name: 'Tu respuesta' }), ':w');
    await user.click(t.getByRole('button', { name: 'Comprobar' }));
  }

  it('la que la retoma la cierra; la primera, al seguir, no la cuenta otra vez', async () => {
    seedProgress();
    const user = userEvent.setup();
    const a = renderWithGame(<Player spec={spec()} />).container;
    await upToLastChecked(user, a);
    // Corregido el último y sin «Continuar»: otra pestaña abre el nivel, la retoma y la cierra.
    const b = renderWithGame(<Player spec={spec({ resume: loadSavedPlay()! })} />).container;
    expect(await within(b).findByRole('img', { name: '3 de 3 estrellas' })).toBeInTheDocument();
    const after = savedProgress();
    expect(after.levels['vim/prueba']).toMatchObject({ completions: 1 });

    await user.click(within(a).getByRole('button', { name: 'Continuar' }));
    expect(within(a).getByText(/ya se terminó en otra pestaña/)).toBeInTheDocument();
    expect(savedProgress().levels['vim/prueba']).toMatchObject({ completions: 1 });
    expect(savedProgress().xp).toBe(after.xp);
    expect(loadSavedPlay()).toBeNull();
  });

  it('dos que la retoman a medias: solo la primera en terminar la cuenta, y la otra no la vuelve a guardar', async () => {
    seedProgress();
    const user = userEvent.setup();
    const first = renderWithGame(<Player spec={spec()} />).container;
    const t = within(first);
    await user.click(t.getByRole('button', { name: 'Ir a los ejercicios' }));
    await user.click(t.getByRole('button', { name: '4' }));
    await user.click(t.getByRole('button', { name: 'Comprobar' }));
    await user.click(t.getByRole('button', { name: 'Continuar' }));
    cleanup();
    const saved = loadSavedPlay()!;
    const a = renderWithGame(<Player spec={spec({ resume: saved })} />).container;
    const b = renderWithGame(<Player spec={spec({ resume: saved })} />).container;
    for (const tab of [b, a]) {
      await user.type(within(tab).getByRole('textbox', { name: 'Tu respuesta' }), ':w');
      await user.click(within(tab).getByRole('button', { name: 'Comprobar' }));
      await user.click(within(tab).getByRole('button', { name: 'Continuar' }));
    }
    expect(within(b).getByRole('img', { name: '3 de 3 estrellas' })).toBeInTheDocument();
    expect(within(a).getByText(/ya se terminó en otra pestaña/)).toBeInTheDocument();
    expect(savedProgress().levels['vim/prueba']).toMatchObject({ completions: 1 });
    expect(loadSavedPlay()).toBeNull();
  });
});

describe('una partida a medias en la app', () => {
  const python = BUNDLED_TRACKS.find((t) => t.id === 'python')!;
  const first = python.worlds[0].levels[0];

  it('recargar en el nivel vuelve al mismo ejercicio; el inicio la ofrece y se puede descartar', async () => {
    seedProgress({ lastTrack: 'python' });
    const user = userEvent.setup();
    renderApp(`#nivel-python--${first.id}`);
    await user.click(await screen.findByRole('button', { name: 'Ir a los ejercicios' }));
    const prompt = screen.getByRole('heading', { level: 2 }).textContent;

    cleanup();
    renderApp(`#nivel-python--${first.id}`);
    expect(await screen.findByRole('heading', { level: 2 })).toHaveTextContent(prompt!);
    expect(screen.queryByRole('button', { name: 'Ir a los ejercicios' })).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuenow', '0');

    // Desde el inicio: la partida va primero, con su nivel y cuánto llevaba.
    cleanup();
    renderApp('');
    const seguir = await screen.findByRole('link', { name: `Seguir la partida de «${first.title}»` });
    expect(seguir).toHaveAttribute('href', `#nivel-python--${first.id}`);
    expect(screen.getByText('Partida a medias · Python')).toBeInTheDocument();
    // Es el nivel que viene: la tarjeta de «Continuar» con el mismo nivel no se repite.
    expect(screen.queryByRole('link', { name: `Continuar con «${first.title}»` })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole('button', { name: `Descartar la partida de «${first.title}»` }));
    expect(screen.queryByRole('link', { name: /Seguir la partida/ })).not.toBeInTheDocument();
    expect(screen.getByText('Descartaste la partida a medias.')).toHaveFocus();
    expect(loadSavedPlay()).toBeNull();
    expect(screen.getByRole('link', { name: `Continuar con «${first.title}»` })).toBeInTheDocument();

    // Descartada, el nivel empieza de nuevo, con su lección.
    cleanup();
    renderApp(`#nivel-python--${first.id}`);
    expect(await screen.findByRole('button', { name: 'Ir a los ejercicios' })).toBeInTheDocument();
  });

  it('una partida guardada con un ejercicio que ya no está en la pista empieza de nuevo', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderApp(`#nivel-python--${first.id}`);
    await user.click(await screen.findByRole('button', { name: 'Ir a los ejercicios' }));
    const play = loadSavedPlay()!;
    localStorage.setItem('poliglota:partida:v1', JSON.stringify({ ...play, items: play.items.map((it, i) => (i === 0 ? { ...it, key: 'python/borrado/x' } : it)) }));
    cleanup();
    renderApp(`#nivel-python--${first.id}`);
    expect(await screen.findByRole('button', { name: 'Ir a los ejercicios' })).toBeInTheDocument();
  });
});

describe('una partida legendaria a medias', () => {
  const mastered = { 'vim/prueba': { stars: 3, completions: 1, firstAt: '2026-11-01T10:00:00.000Z', lastAt: '2026-11-01T10:00:00.000Z' } };
  const legendary: Partial<PlaySpec> = { mode: 'legendary', lesson: undefined, hearts: 1, intro: { trackName: 'Vim', glyph: 'V' } };

  it('leer las reglas no la guarda; recargar sigue en el ejercicio siguiente, sin las reglas, y el cierre la cuenta', async () => {
    seedProgress({ levels: mastered });
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec(legendary)} />);
    expect(loadSavedPlay()).toBeNull();
    await user.click(button('Empezar el intento'));
    await user.click(button('4'));
    await user.keyboard('{Enter}');
    expect(loadSavedPlay()).toMatchObject({ kind: 'legendary', trackId: 'vim', levelId: 'prueba', hearts: 1, solved: 1, mistakes: 0 });
    // Corregido y sin pulsar «Continuar»: recargar no lo vuelve a preguntar.
    reload(legendary);

    expect(screen.queryByRole('button', { name: 'Empezar el intento' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: guardar.prompt })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '1 de 1 vidas' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', '1 de 2 ejercicios');
    expect(await axeViolations()).toEqual([]);

    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':w{Enter}');
    await user.click(button('Continuar'));
    expect(screen.getByRole('heading', { level: 1, name: '¡Nivel de prueba: legendario!' })).toBeInTheDocument();
    expect(savedProgress().levels['vim/prueba']).toMatchObject({ legendary: true, completions: 2 });
    expect(loadSavedPlay()).toBeNull();
  });

  it('se guarda al dejar atrás las reglas, antes de la primera respuesta', async () => {
    seedProgress({ levels: mastered });
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec(legendary)} />);
    await user.click(button('Empezar el intento'));
    expect(loadSavedPlay()).toMatchObject({ kind: 'legendary', solved: 0, queue: [0, 1] });
  });

  it('retomada, la pregunta muestra sus opciones en el mismo orden (#447)', async () => {
    // El orden sale del lugar en la partida, del turno y de la clave del ejercicio: los tres se guardan.
    const tras: ChoiceExercise = { kind: 'choice', prompt: '¿Qué va tras la a?', options: ['b', 'c', 'd', 'e', 'f'], answer: 0, explain: 'La b.' };
    seedProgress();
    const user = userEvent.setup();
    const withChoice = { items: [suma, tras].map((exercise, i) => ({ exercise, key: `vim/prueba/orden-${i}`, trackId: 'vim', levelId: 'prueba', syntax: 'plain' as const })) };
    renderWithGame(<Player spec={spec(withChoice)} />);
    await user.click(button('Ir a los ejercicios'));
    await user.click(button('4'));
    await user.keyboard('{Enter}');
    await user.click(button('Continuar'));
    const options = () => within(screen.getByRole('main').querySelector('.options') as HTMLElement).getAllByRole('button').map((b) => b.textContent);
    const before = options();
    expect(before).toHaveLength(5);
    reload(withChoice);
    expect(screen.getByRole('heading', { level: 2, name: tras.prompt })).toBeInTheDocument();
    expect(options()).toEqual(before);
  });

  it('con dos pestañas, el error en una cierra el intento: la otra no lo gana después', async () => {
    seedProgress({ levels: mastered });
    const user = userEvent.setup();
    const first = renderWithGame(<Player spec={spec(legendary)} />).container;
    await user.click(within(first).getByRole('button', { name: 'Empezar el intento' }));
    await user.click(within(first).getByRole('button', { name: '4' }));
    await user.click(within(first).getByRole('button', { name: 'Comprobar' }));
    await user.click(within(first).getByRole('button', { name: 'Continuar' }));
    // Otra pestaña retoma el mismo intento; la primera se equivoca.
    const b = renderWithGame(<Player spec={spec({ ...legendary, resume: loadSavedPlay()! })} />).container;
    await user.type(within(first).getByRole('textbox', { name: 'Tu respuesta' }), ':q');
    await user.click(within(first).getByRole('button', { name: 'Comprobar' }));
    // La otra contesta bien y termina: ya no cuenta.
    await user.type(within(b).getByRole('textbox', { name: 'Tu respuesta' }), ':w');
    await user.click(within(b).getByRole('button', { name: 'Comprobar' }));
    await user.click(within(b).getByRole('button', { name: 'Continuar' }));
    expect(within(b).getByText(/ya se terminó en otra pestaña/)).toBeInTheDocument();
    expect(savedProgress().levels['vim/prueba']).toEqual(mastered['vim/prueba']);
    expect(loadSavedPlay()).toBeNull();
  });

  it('el primer error termina el intento y la borra: recargar no da otra oportunidad', async () => {
    seedProgress({ levels: mastered });
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec(legendary)} />);
    await user.click(button('Empezar el intento'));
    await user.click(button('4'));
    await user.keyboard('{Enter}');
    await user.click(button('Continuar'));
    expect(loadSavedPlay()).toMatchObject({ kind: 'legendary', solved: 1 });
    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':q{Enter}');
    expect(loadSavedPlay()).toBeNull();
  });

  it('la legendaria no se retoma como nivel', async () => {
    seedProgress({ levels: mastered });
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec(legendary)} />);
    await user.click(button('Empezar el intento'));
    await user.click(button('4'));
    await user.keyboard('{Enter}');
    cleanup();
    renderWithGame(<Player spec={spec({ resume: loadSavedPlay()! })} />);
    expect(button('Ir a los ejercicios')).toBeInTheDocument();
  });
});

describe('un texto de mecanografía a medias', () => {
  // Meta fácil de velocidad: lo que decide es la precisión (95 % por omisión). Con un error en 5 teclas, 80 %.
  const filas: TypingExercise = { kind: 'typing', prompt: 'Escribe la fila base', explain: 'Los índices en la f y la j.', text: 'asdf', targetWpm: 1 };
  const typingSpec = (patch: Partial<PlaySpec> = {}, ex: TypingExercise = filas): Partial<PlaySpec> => ({
    items: [{ exercise: ex, key: 'mecanografia/fila/0', trackId: 'mecanografia', levelId: 'fila', syntax: 'plain' as const }],
    level: { trackId: 'mecanografia', levelId: 'fila', boss: false },
    ...patch,
  });
  const legendary = (ex: TypingExercise = filas) => typingSpec({ mode: 'legendary', lesson: undefined, hearts: 1, intro: { trackName: 'Mecanografía', glyph: 'M' } }, ex);
  const mastered = { 'mecanografia/fila': { stars: 3, completions: 1, firstAt: '2026-11-01T10:00:00.000Z', lastAt: '2026-11-01T10:00:00.000Z' } };
  // Los dos relojes, falsos: `performance.now` (el del texto) y `Date.now` (el de la partida guardada).
  let clock = 10_000;
  let wall = Date.UTC(2026, 11, 23, 12);
  function fakeClocks() {
    clock = 10_000;
    wall = Date.UTC(2026, 11, 23, 12);
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    vi.spyOn(Date, 'now').mockImplementation(() => wall);
  }
  const wait = (ms: number) =>
    act(() => {
      clock += ms;
      wall += ms;
    });
  /** Cada tecla, un segundo después de la anterior. */
  async function press(user: ReturnType<typeof userEvent.setup>, keys: string) {
    for (const ch of keys) {
      wait(1000);
      await user.keyboard(typed(ch));
    }
  }
  const errors = (n: string, root: HTMLElement = document.body) => within(root).getByText((_, el) => el?.tagName === 'SPAN' && el.textContent === n);
  afterEach(() => vi.restoreAllMocks());

  it('recargar a mitad de un texto sigue en la misma letra, con los errores que llevaba', async () => {
    fakeClocks();
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec(typingSpec())} />);
    await user.click(button('Ir a los ejercicios'));
    await press(user, 'axs');
    expect(errors('1 error')).toBeInTheDocument();
    expect(loadSavedPlay()?.turn.typing).toMatchObject({ pos: 2, keystrokes: 3, errors: 1, elapsedMs: 2000 });
    // Otra página, otro reloj.
    clock = 500;
    reload(typingSpec());

    expect(screen.getByRole('heading', { level: 2, name: filas.prompt })).toBeInTheDocument();
    expect(errors('1 error')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    await press(user, 'df');
    // Terminó con las dos letras que faltaban: 4 de 5 teclas bien, bajo la meta de precisión.
    expect(errors('1 error')).toBeInTheDocument();
    expect(screen.getByText('80 %')).toBeInTheDocument();
    await user.click(button('Continuar'));
    expect(screen.getByText(/1 texto bajo la meta/)).toBeInTheDocument();
    expect(loadSavedPlay()).toBeNull();
  });

  it('recargar no es una pausa gratis: el tiempo desde la última tecla cuenta', async () => {
    fakeClocks();
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec(typingSpec())} />);
    await user.click(button('Ir a los ejercicios'));
    await press(user, 'as');
    expect(loadSavedPlay()?.turn.typing).toMatchObject({ elapsedMs: 1000 });
    wait(8000);
    reload(typingSpec());
    expect(loadSavedPlay()?.turn.typing).toMatchObject({ elapsedMs: 9000 });
  });

  it('un texto guardado de otro texto (el contenido cambió) empieza de nuevo', async () => {
    fakeClocks();
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec(typingSpec())} />);
    await user.click(button('Ir a los ejercicios'));
    await press(user, 'ax');
    reload(typingSpec({}, { ...filas, text: 'jklñ' }));
    expect(errors('0 errores')).toBeInTheDocument();
  });

  it('en el repaso, que se guarda desde la primera respuesta, empezar un texto ya cuenta como jugarlo', async () => {
    fakeClocks();
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec(typingSpec({ mode: 'review', title: 'Repaso del día', lesson: undefined, level: undefined, hearts: null }))} />);
    await press(user, 'x');
    expect(loadSavedPlay()).toMatchObject({ kind: 'review', turn: { index: 0, typing: { pos: 0, errors: 1 } } });
  });

  it('en el legendario, el error que ya deja el texto bajo la meta termina el intento enseguida: recargar no da otro', async () => {
    fakeClocks();
    seedProgress({ levels: mastered });
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec(legendary())} />);
    await user.click(button('Empezar el intento'));
    await press(user, 'as');
    expect(loadSavedPlay()).toMatchObject({ kind: 'legendary', turn: { typing: { pos: 2 } } });
    await press(user, 'x');
    // 4 caracteres y un error: a lo más 80 %, bajo el 95 %. No hace falta terminar el texto.
    expect(screen.getByText(/te faltó precisión para la meta/)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Escribe el texto' })).toBeDisabled();
    expect(loadSavedPlay()).toBeNull();
    await user.click(button('Ver resultado'));
    expect(screen.getByRole('heading', { level: 1, name: 'El intento terminó' })).toBeInTheDocument();
    expect(savedProgress().levels['mecanografia/fila']).toEqual(mastered['mecanografia/fila']);
  });

  it('en el legendario, un error que todavía alcanza la meta sigue tras recargar', async () => {
    fakeClocks();
    const amplio = { ...filas, minAccuracy: 0.75 };
    seedProgress({ levels: mastered });
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec(legendary(amplio))} />);
    await user.click(button('Empezar el intento'));
    await press(user, 'axs');
    reload(legendary(amplio));
    expect(errors('1 error')).toBeInTheDocument();
    await press(user, 'df');
    await user.click(button('Continuar'));
    expect(screen.getByRole('heading', { level: 1, name: '¡Nivel de prueba: legendario!' })).toBeInTheDocument();
  });

  it('en el legendario con dos pestañas, el error en una cierra el intento: la otra no lo gana terminando el texto', async () => {
    fakeClocks();
    seedProgress({ levels: mastered });
    const user = userEvent.setup();
    const a = renderWithGame(<Player spec={spec(legendary())} />).container;
    await user.click(within(a).getByRole('button', { name: 'Empezar el intento' }));
    await press(user, 'a');
    // Otra pestaña retoma el mismo intento; la primera se equivoca.
    const b = renderWithGame(<Player spec={spec({ ...legendary(), resume: loadSavedPlay()! })} />).container;
    await user.click(within(a).getByRole('textbox', { name: 'Escribe el texto' }));
    await press(user, 'x');
    expect(within(a).getByText(/te faltó precisión para la meta/)).toBeInTheDocument();
    // La otra termina el texto sin errores: ya no cuenta.
    await user.click(within(b).getByRole('textbox', { name: 'Escribe el texto' }));
    await press(user, 'sdf');
    await user.click(within(b).getByRole('button', { name: 'Continuar' }));
    expect(within(b).getByText(/ya se terminó en otra pestaña/)).toBeInTheDocument();
    expect(savedProgress().levels['mecanografia/fila']).toEqual(mastered['mecanografia/fila']);
  });
});
