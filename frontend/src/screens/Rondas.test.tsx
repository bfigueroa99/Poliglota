// @vitest-environment jsdom
// Las rondas de un nivel desde el lado del jugador (docs/superpowers/specs/2026-12-02-dominio-design.md): una ronda con
// errores no abre el siguiente y ofrece la ronda 2; una limpia vale por dos y lo abre; el mapa dice el dominio y por
// qué un nivel sigue cerrado; la ronda 2 tiene su portada; desde el cuarto nivel, la ronda trae repaso; un ejercicio
// difícil o de repaso lo dice; una racha de aciertos devuelve una vida; una ronda limpia ofrece el desafío; y el
// cierre ofrece las tarjetas de recuerdo. En cada pantalla, axe.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BUNDLED_TRACKS } from '../content';
import type { LevelRecord } from '../core/game';
import { roundLength } from '../core/rounds';
import type { ChoiceExercise, Exercise, InputExercise, TypingExercise, VimExercise } from '../core/types';
import { axeViolations, renderApp, renderWithGame, savedProgress, seedProgress } from '../test/utils';
import { Player, STREAK_FOR_HEART, type PlaySpec } from './Player';

const suma: ChoiceExercise = { kind: 'choice', prompt: '¿Cuánto es 2 + 2?', options: ['3', '4', '5'], answer: 1, explain: 'Dos más dos son cuatro.' };
const guardar: InputExercise = { kind: 'input', prompt: '¿Qué comando guarda el archivo?', answers: [':w'], caseSensitive: true, explain: '`:w` escribe.' };

function spec(patch: Partial<PlaySpec> = {}): PlaySpec {
  return {
    mode: 'level',
    title: 'Nivel de prueba',
    color: '#3366cc',
    items: [suma, guardar].map((exercise, i) => ({ exercise, key: `vim/prueba/${i}`, trackId: 'vim', levelId: 'prueba', syntax: 'plain' as const, difficulty: 0 })),
    hearts: 3,
    backHref: '#pista-vim',
    backLabel: 'Volver al mapa',
    lesson: { markdown: '### La idea\n\nUna idea por nivel.', syntax: 'plain', trackName: 'Vim', glyph: 'V' },
    level: { trackId: 'vim', levelId: 'prueba', boss: false },
    nextHref: '#nivel-vim--siguiente',
    nextLevelId: 'siguiente',
    round: { index: 1, name: 'Aprender', reviews: 0, masteryBefore: 0, nextTitle: 'Siguiente' },
    onNextRound: vi.fn(),
    ...patch,
  };
}

/** Juega el nivel de prueba: con `mistake`, se equivoca una vez en el primero. */
async function play(s: PlaySpec, mistake: boolean) {
  const user = userEvent.setup();
  renderWithGame(<Player spec={s} />);
  await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
  if (mistake) {
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
  } else {
    await user.click(screen.getByRole('button', { name: '4' }));
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
  }
  await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':w{Enter}');
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
  if (mistake) {
    // El que salió mal vuelve al final de la cola.
    await user.click(screen.getByRole('button', { name: '4' }));
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
  }
  return user;
}

describe('el cierre de una ronda', () => {
  it('con errores: el dominio queda en 1, el siguiente sigue cerrado y lo primero es la ronda 2', async () => {
    seedProgress();
    const s = spec();
    const user = await play(s, true);
    expect(screen.getByText('Ronda 1 de 3 terminada')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Dominio: 1 de 3' })).toBeInTheDocument();
    expect(screen.getByText(/Una ronda más abre «Siguiente»/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Siguiente nivel' })).not.toBeInTheDocument();
    expect(savedProgress().levels['vim/prueba']).toMatchObject({ mastery: 1 });
    expect(await axeViolations()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Seguir con la ronda 2: Practicar' }));
    expect(s.onNextRound).toHaveBeenCalledTimes(1);
  });

  it('limpia: vale por dos, abre el siguiente y ofrece la ronda 3 aparte', async () => {
    seedProgress();
    const s = spec();
    const user = await play(s, false);
    expect(screen.getByRole('img', { name: 'Dominio: 2 de 3' })).toBeInTheDocument();
    expect(screen.getByText('Ronda limpia: vale por dos')).toBeInTheDocument();
    expect(screen.getByText('Se abrió «Siguiente».')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Siguiente nivel' })).toHaveAttribute('href', '#nivel-vim--siguiente');
    expect(savedProgress().levels['vim/prueba']).toMatchObject({ mastery: 2 });
    expect(await axeViolations()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Ronda 3: Dominar' }));
    expect(s.onNextRound).toHaveBeenCalledTimes(1);
  });

  it('las respuestas corrigen la habilidad de la pista', async () => {
    seedProgress();
    await play(spec(), true);
    const ability = savedProgress().ability?.vim;
    expect(ability?.answers).toBe(2);
    // Uno bien y uno mal en ejercicios de dificultad 0: sube por uno y baja por el otro, y queda cerca de 0.
    expect(Math.abs(ability!.rating)).toBeLessThan(0.1);
  });

  it('la ronda 2 abre con su portada: qué trae y que la lección queda a un botón', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec({ round: { index: 2, name: 'Practicar', reviews: 2, masteryBefore: 1, nextTitle: 'Siguiente' } })} />);
    expect(screen.getByText('Ronda 2 de 3 · Practicar')).toBeInTheDocument();
    expect(screen.getByText('2 de repaso de niveles anteriores, elegidos a tu medida.')).toBeInTheDocument();
    expect(screen.getByText('Al terminar esta ronda se abre «Siguiente».')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'La idea' })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Empezar la ronda' }));
    expect(screen.getByText('Ronda 2 de 3 · Practicar')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Lección' }));
    expect(within(screen.getByRole('dialog', { name: 'Lección' })).getByRole('heading', { name: 'La idea' })).toBeInTheDocument();
  });

  it('un ejercicio difícil o de repaso lo dice junto a la consigna', async () => {
    seedProgress();
    const user = userEvent.setup();
    const s = spec();
    s.items[0] = { ...s.items[0], hard: true, from: 'Moverse con hjkl' };
    renderWithGame(<Player spec={s} />);
    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
    expect(screen.getByText('Ejercicio difícil')).toBeInTheDocument();
    expect(screen.getByText('Repaso de «Moverse con hjkl»')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });
});

describe('la racha que devuelve una vida', () => {
  it(`en un nivel, ${STREAK_FOR_HEART} aciertos seguidos devuelven la vida perdida, y lo dice`, async () => {
    seedProgress();
    const user = userEvent.setup();
    const items = [suma, suma, suma, suma, suma, suma].map((exercise, i) => ({ exercise, key: `vim/prueba/${i}`, trackId: 'vim', levelId: 'prueba', syntax: 'plain' as const }));
    renderWithGame(<Player spec={spec({ items })} />);
    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
    // El primero, mal: queda una vida menos.
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByRole('img', { name: '2 de 3 vidas' })).toBeInTheDocument();
    for (let k = 1; k <= STREAK_FOR_HEART; k++) {
      await user.click(screen.getByRole('button', { name: '4' }));
      await user.keyboard('{Enter}');
      if (k < STREAK_FOR_HEART) {
        expect(screen.getByRole('img', { name: '2 de 3 vidas' })).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Continuar' }));
      }
    }
    expect(screen.getByRole('img', { name: '3 de 3 vidas' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(`+1 vida por ${STREAK_FOR_HEART} seguidas`);
    expect(await axeViolations()).toEqual([]);
  });

  // La regla que eligió Benjamin en #158 (opción A): un acierto que no es limpio también suma. Cada caso juega un error,
  // ese acierto y cuatro más: con cinco seguidos vuelve la vida; si el del medio no sumara (o cortara), no volvería.
  const conAyuda: ChoiceExercise = { ...suma, hint: 'Cuenta con los dedos.' };
  const borrarDos: VimExercise = { kind: 'vim', prompt: 'Borra «dos»', explain: '`wdw` la borra.', start: 'uno dos tres', target: 'uno tres', par: 3, solution: 'wdw' };
  const filaBase: TypingExercise = { kind: 'typing', prompt: 'Escribe la fila base', explain: 'Los índices, en la f y la j.', text: 'asdf ñ', targetWpm: 1 };
  type User = ReturnType<typeof userEvent.setup>;

  /** Falla el primero, resuelve `exercise` con `solve` y acierta cuatro sumas: las vidas que quedan. */
  async function livesAfter(exercise: Exercise, solve: (user: User) => Promise<void>): Promise<string> {
    seedProgress();
    const user = userEvent.setup();
    const items = [suma, exercise, suma, suma, suma, suma].map((e, i) => ({ exercise: e, key: `vim/prueba/${i}`, trackId: 'vim', levelId: 'prueba', syntax: 'plain' as const }));
    renderWithGame(<Player spec={spec({ items })} />);
    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
    await user.click(screen.getByRole('button', { name: '3' }));
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await solve(user);
    for (let k = 1; k < STREAK_FOR_HEART; k++) {
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
      await user.click(screen.getByRole('button', { name: '4' }));
      await user.keyboard('{Enter}');
    }
    return screen.getByRole('img', { name: / de 3 vidas$/ }).getAttribute('aria-label') ?? '';
  }

  it('un acierto con ayuda suma a la seguidilla', async () => {
    const lives = await livesAfter(conAyuda, async (user) => {
      await user.click(screen.getByRole('button', { name: /^¿Necesitas ayuda\?/ }));
      await user.click(screen.getByRole('button', { name: '4' }));
      await user.keyboard('{Enter}');
    });
    expect(lives).toBe('3 de 3 vidas');
  });

  it('un reto de Vim sobre el par suma a la seguidilla', async () => {
    const lives = await livesAfter(borrarDos, async (user) => {
      await user.keyboard('lllldw');
      expect(screen.getByText(/^Resuelto en 6 teclas; el par es 3/)).toBeInTheDocument();
    });
    expect(lives).toBe('3 de 3 vidas');
  });

  it('un texto de mecanografía bajo la meta suma a la seguidilla', async () => {
    const lives = await livesAfter(filaBase, async (user) => {
      await user.keyboard('asdxf ñ');
      expect(screen.getByText(/te faltó velocidad para la meta$/)).toBeInTheDocument();
    });
    expect(lives).toBe('3 de 3 vidas');
  });

  it('ver la solución de un reto de Vim cuesta una vida y la cuenta empieza de nuevo', async () => {
    const lives = await livesAfter(borrarDos, async (user) => {
      await user.click(screen.getByRole('button', { name: 'Ver solución (−1 vida)' }));
      await user.click(screen.getByRole('textbox', { name: /Editor Vim/ }));
      await user.keyboard('wdw');
      expect(screen.getByText(/^Resuelto tras ver la solución/)).toBeInTheDocument();
    });
    expect(lives).toBe('1 de 3 vidas');
  });
});

describe('el desafío de una ronda limpia', () => {
  it('una ronda sin errores lo ofrece, y aceptarlo lo abre', async () => {
    seedProgress();
    const s = spec({ onChallenge: vi.fn() });
    const user = await play(s, false);
    expect(screen.getByText('¡Ronda perfecta!')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Aceptar el desafío' }));
    expect(s.onChallenge).toHaveBeenCalledTimes(1);
  });

  it('una ronda en que se pidió ayuda no lo ofrece: no es limpia, aunque no haya errores', async () => {
    seedProgress();
    const user = userEvent.setup();
    const conAyuda = { ...suma, hint: 'Cuenta con los dedos.' };
    const s = spec({ onChallenge: vi.fn(), items: [conAyuda, guardar].map((exercise, i) => ({ exercise, key: `vim/prueba/${i}`, trackId: 'vim', levelId: 'prueba', syntax: 'plain' as const, difficulty: 0 })) });
    renderWithGame(<Player spec={s} />);
    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
    await user.click(screen.getByRole('button', { name: /^¿Necesitas ayuda\?/ }));
    await user.click(screen.getByRole('button', { name: '4' }));
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':w{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('Ronda 1 de 3 terminada')).toBeInTheDocument();
    // Sin errores, pero con ayuda: la ronda suma 1 (masteryGain) y tampoco ofrece el desafío.
    expect(savedProgress().levels['vim/prueba']).toMatchObject({ mastery: 1 });
    expect(screen.queryByText('¡Ronda perfecta!')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aceptar el desafío' })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('una ronda con errores no lo ofrece', async () => {
    seedProgress();
    await play(spec({ onChallenge: vi.fn() }), true);
    expect(screen.queryByText('¡Ronda perfecta!')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aceptar el desafío' })).not.toBeInTheDocument();
  });

  it('se juega sin vidas, avisa que es difícil y se cierra con su nombre', async () => {
    seedProgress();
    const user = userEvent.setup();
    const challenge: PlaySpec = {
      mode: 'practice',
      challenge: true,
      title: 'Desafío: Nivel de prueba',
      color: '#3366cc',
      items: [{ exercise: guardar, key: 'vim/prueba/1', trackId: 'vim', levelId: 'prueba', syntax: 'plain', difficulty: 0.6, hard: true }],
      hearts: null,
      backHref: '#nivel-vim--siguiente',
      backLabel: 'Siguiente nivel',
    };
    renderWithGame(<Player spec={challenge} />);
    expect(screen.getByText('Ejercicio difícil')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':w{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Desafío terminado' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Siguiente nivel' })).toHaveAttribute('href', '#nivel-vim--siguiente');
    expect(await axeViolations()).toEqual([]);
  });
});

const python = BUNDLED_TRACKS.find((t) => t.id === 'python')!;
const levels = python.worlds.flatMap((w) => w.levels);
const at = '2026-11-01T12:00:00.000Z';
const rec = (mastery: number): LevelRecord => ({ stars: 2, completions: 1, firstAt: at, lastAt: at, mastery });

describe('las tarjetas de recuerdo', () => {
  const resta: ChoiceExercise = { kind: 'choice', prompt: '¿Cuánto es 5 − 3?', options: ['1', '2', '8'], answer: 1, explain: 'Cinco menos tres son dos.' };
  const conTarjetas = () =>
    spec({
      items: [suma, resta, guardar].map((exercise, i) => ({ exercise, key: `vim/prueba/${i}`, trackId: 'vim', levelId: 'prueba', syntax: 'plain' as const, difficulty: 0 })),
    });

  it('al cerrar la ronda se ofrecen; la que no sabías vuelve, y al final se muestra con su respuesta', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(<Player spec={conTarjetas()} />);
    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
    for (const answer of ['4', '2']) {
      await user.click(screen.getByRole('button', { name: answer }));
      await user.keyboard('{Enter}');
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
    }
    await user.type(screen.getByRole('textbox', { name: 'Tu respuesta' }), ':w{Enter}');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    // Las preguntas de opciones de la ronda: dos (la de escribir ya es de recordar).
    expect(screen.getByText(/2 preguntas de esta ronda, sin opciones/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Repasar con tarjetas' }));

    // La primera, sin sus opciones: se piensa y se da vuelta con Enter.
    expect(screen.getByRole('heading', { level: 1, name: 'Tarjetas de recuerdo' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '¿Cuánto es 2 + 2?' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '4' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mostrar la respuesta' })).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
    await user.keyboard('{Enter}');
    expect(screen.getByText('Respuesta')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'La sabía' })).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'No la sabía' }));

    // La segunda, sabida.
    expect(screen.getByRole('heading', { level: 2, name: '¿Cuánto es 5 − 3?' })).toBeInTheDocument();
    await user.keyboard('{Enter}');
    await user.keyboard('{Enter}');

    // La que costó vuelve al final, y lo dice.
    expect(screen.getByRole('heading', { level: 2, name: '¿Cuánto es 2 + 2?' })).toBeInTheDocument();
    expect(screen.getByText(/Vuelve una que te costó/)).toBeInTheDocument();
    await user.keyboard('{Enter}');
    await user.keyboard('{Enter}');

    // El cierre: la que costó, con su respuesta.
    const done = screen.getByRole('heading', { level: 1, name: 'Te costó una' });
    expect(done).toHaveFocus();
    const missed = screen.getByRole('listitem');
    expect(missed).toHaveTextContent('¿Cuánto es 2 + 2?');
    expect(missed).toHaveTextContent('4');
    expect(await axeViolations()).toEqual([]);

    // Y de vuelta al resultado, sin volver a ofrecerlas.
    await user.click(screen.getByRole('button', { name: 'Volver al resultado' }));
    expect(screen.getByText('Ronda 1 de 3 terminada')).toBeInTheDocument();
    expect(screen.getByText('Tarjetas de recuerdo hechas.')).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Repasar con tarjetas' })).not.toBeInTheDocument();
  });

  it('con una sola pregunta que sirva, no se ofrecen', async () => {
    seedProgress();
    await play(spec(), false);
    expect(screen.getByText('Ronda 1 de 3 terminada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Repasar con tarjetas' })).not.toBeInTheDocument();
  });
});

describe('las rondas en la app', () => {
  it('el mapa dice el dominio, y el nivel que pide otra ronda es el que sigue', async () => {
    seedProgress({ levels: { [`python/${levels[0].id}`]: rec(1) } });
    renderApp('#pista-python');
    expect(await screen.findByRole('heading', { level: 1, name: 'Python' })).toBeInTheDocument();
    const first = screen.getByRole('link', { name: new RegExp(`${levels[0].title}\\s*\\(siguiente: falta una ronda\\)`) });
    expect(within(first).getByRole('img', { name: 'Dominio: 1 de 3' })).toBeInTheDocument();
    expect(within(first).getByText('¡Aquí!')).toBeInTheDocument();
    // El segundo sigue cerrado, y dice por qué.
    expect(screen.queryByRole('link', { name: new RegExp(levels[1].title) })).not.toBeInTheDocument();
    expect(document.querySelector(`[title="Juega otra ronda de «${levels[0].title}» para abrirlo"]`)).not.toBeNull();
    expect(await axeViolations()).toEqual([]);
  });

  it('al volver al nivel toca la ronda 2, con su portada', async () => {
    seedProgress({ levels: { [`python/${levels[0].id}`]: rec(1) } });
    renderApp(`#nivel-python--${levels[0].id}`);
    expect(await screen.findByText('Ronda 2 de 3 · Practicar')).toBeInTheDocument();
    expect(screen.getByText(`Al terminar esta ronda se abre «${levels[1].title}».`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Empezar la ronda' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('por enlace directo, un nivel cerrado dice que falta una ronda del anterior', async () => {
    seedProgress({ levels: { [`python/${levels[0].id}`]: rec(1) } });
    renderApp(`#nivel-python--${levels[1].id}`);
    expect(await screen.findByText(new RegExp(`juega otra ronda de «${levels[0].title}» para abrirlo`))).toBeInTheDocument();
  });

  it('desde el cuarto nivel, la primera ronda trae un ejercicio de repaso de lo ya jugado', async () => {
    seedProgress({ levels: Object.fromEntries(levels.slice(0, 3).map((l) => [`python/${l.id}`, rec(2)])) });
    const user = userEvent.setup();
    renderApp(`#nivel-python--${levels[3].id}`);
    await user.click(await screen.findByRole('button', { name: 'Ir a los ejercicios' }));
    expect(screen.getByText('Ronda 1 de 3 · Aprender')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', `0 de ${roundLength(levels[3].exerciseCount, false) + 1} ejercicios`);
  });

  it('el jefe repasa su mundo: lo dice antes de empezar y trae uno de cada nivel, además de lo suyo', async () => {
    const boss = levels[2];
    expect(boss.boss).toBe(true);
    seedProgress({ levels: { [`python/${levels[0].id}`]: rec(2), [`python/${levels[1].id}`]: rec(2) } });
    const user = userEvent.setup();
    renderApp(`#nivel-python--${boss.id}`);
    expect(await screen.findByText('Repasa el mundo entero: además de lo suyo, trae uno de cada nivel de este mundo.')).toBeInTheDocument();
    const size = roundLength(boss.exerciseCount, true) + 2;
    expect(screen.getByText(`${size} ejercicios · 4 vidas`)).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Enfrentar al jefe' }));
    expect(screen.getByRole('progressbar', { name: 'Avance' })).toHaveAttribute('aria-valuetext', `0 de ${size} ejercicios`);
  });

  it('la portada de la ronda 2 del jefe dice que repasa el mundo, y el mapa también', async () => {
    const boss = levels[2];
    seedProgress({ levels: { [`python/${levels[0].id}`]: rec(2), [`python/${levels[1].id}`]: rec(2), [`python/${boss.id}`]: rec(1) } });
    renderApp(`#nivel-python--${boss.id}`);
    expect(await screen.findByText('Uno de cada nivel de este mundo, elegido a tu medida: el jefe repasa el mundo entero.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    window.location.hash = '#pista-python';
    expect(await screen.findByRole('heading', { level: 1, name: 'Python' })).toBeInTheDocument();
    // El jefe del mundo 2, cerrado todavía: en vez de cuántos ejercicios trae, dice que repasa el mundo.
    const [before, nextBoss] = python.worlds[1].levels.slice(-2);
    expect(nextBoss.boss).toBe(true);
    const locked = document.querySelector(`[title="Termina «${before.title}» para abrirlo"]`);
    expect(locked).toHaveTextContent(nextBoss.title);
    expect(locked).toHaveTextContent('Jefe · repasa el mundo');
  });

  it('lo jugado antes de las rondas sigue abierto', async () => {
    const old: LevelRecord = { stars: 1, completions: 1, firstAt: at, lastAt: at };
    seedProgress({ levels: { [`python/${levels[0].id}`]: old } });
    renderApp('#pista-python');
    expect(await screen.findByRole('link', { name: new RegExp(`${levels[1].title}\\s*\\(siguiente\\)`) })).toBeInTheDocument();
  });
});
