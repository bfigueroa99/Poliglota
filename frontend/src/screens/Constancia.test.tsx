// @vitest-environment jsdom
// Las mecánicas de constancia y dominio, desde el lado del jugador: las misiones del día y su XP doble, el
// desafío del mes, el modo legendario, la guía de cada mundo y el historial del perfil.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { dayOf } from '../core/game';
import { addDays } from '../core/review';
import type { ChoiceExercise } from '../core/types';
import { BUNDLED_TRACKS } from '../content';
import { axeViolations, renderApp, renderWithGame, savedProgress, seedProgress } from '../test/utils';
import { Player, type PlaySpec } from './Player';

const vim = BUNDLED_TRACKS.find((t) => t.id === 'vim')!;
const firstLevel = vim.worlds[0].levels[0];

const suma: ChoiceExercise = {
  kind: 'choice',
  prompt: '¿Cuánto es 2 + 2?',
  options: ['3', '4', '5'],
  answer: 1,
  explain: 'Dos más dos son cuatro.',
  hint: 'Cuenta con los dedos.',
};

const level = { trackId: 'vim', levelId: 'prueba', boss: false };
const items = [{ exercise: suma, key: 'vim/prueba/00000001', trackId: 'vim', levelId: 'prueba', syntax: 'plain' as const }];

function spec(patch: Partial<PlaySpec> = {}): PlaySpec {
  return {
    mode: 'level',
    title: 'Nivel de prueba',
    color: '#3366cc',
    items,
    hearts: 3,
    backHref: '#pista-vim',
    backLabel: 'Volver al mapa',
    lesson: { markdown: 'Una idea.', syntax: 'plain', trackName: 'Vim', glyph: 'V' },
    level,
    ...patch,
  };
}

const legendarySpec = () => spec({ mode: 'legendary', lesson: undefined, hearts: 1, intro: { trackName: 'Vim', glyph: 'V' } });
const today = () => dayOf(new Date());
const mastered = { 'vim/prueba': { stars: 3, completions: 1, firstAt: '2026-11-01T10:00:00.000Z', lastAt: '2026-11-01T10:00:00.000Z' } };

async function answer(user: ReturnType<typeof userEvent.setup>, choice: string) {
  await user.click(screen.getByRole('button', { name: choice }));
  await user.click(screen.getByRole('button', { name: 'Comprobar' }));
}

describe('las misiones del día', () => {
  it('el inicio muestra las tres de hoy, con su avance, y el desafío del mes', async () => {
    seedProgress({
      levels: mastered,
      quests: { day: today(), list: [{ metric: 'xp', target: 60 }, { metric: 'levels', target: 2 }, { metric: 'combo', target: 5 }], counts: { xp: 75, levels: 1 }, done: ['xp'] },
      monthly: { [today().slice(0, 7)]: { quests: 4 } },
    });
    renderApp();
    const card = screen.getByRole('region', { name: 'Misiones de hoy' });
    const quests = within(card).getAllByRole('listitem');
    expect(quests.map((q) => q.textContent)).toEqual([expect.stringContaining('Gana 60 XP (cumplida)'), expect.stringContaining('Termina 2 niveles'), expect.stringContaining('Acierta 5 seguidos')]);
    expect(within(card).getByRole('progressbar', { name: 'Termina 2 niveles' })).toHaveAttribute('aria-valuetext', '1/2');
    expect(within(card).getByRole('progressbar', { name: /^Desafío de/ })).toHaveAttribute('aria-valuetext', '4 de 30 misiones');
    expect(within(card).getByText(/las tres, XP doble en tus 3 próximas partidas/)).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('con XP doble guardada, el inicio dice cuántas partidas quedan y la barra de arriba la muestra en otras pantallas', async () => {
    seedProgress({ boosts: 2 });
    renderApp();
    expect(screen.getByText('XP doble en tus 2 próximas partidas')).toBeInTheDocument();
    window.location.hash = '#perfil';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(await screen.findByText('XP doble en las 2 próximas partidas')).toBeInTheDocument();
  });

  it('cumplir una misión al terminar un nivel la celebra y suma su XP aparte', async () => {
    seedProgress({ quests: { day: today(), list: [{ metric: 'xp', target: 20 }, { metric: 'levels', target: 3 }, { metric: 'combo', target: 12 }], counts: {}, done: [] } });
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec()} />);
    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
    await answer(user, '4');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText(/Misión cumplida: Gana 20 XP$/)).toBeInTheDocument();
    const saved = savedProgress();
    expect(saved.quests?.done).toEqual(['xp']);
    // 10 por el ejercicio, 15 por las estrellas: 25 XP de la partida y 10 de la misión.
    expect(screen.getByText('+35 XP')).toBeInTheDocument();
    expect(screen.getByText('25 XP de la sesión y 10 XP de misiones')).toBeInTheDocument();
    expect(saved.xp).toBe(35);
    expect(saved.history?.[today()]).toBe(35);
    expect(await axeViolations()).toEqual([]);
  });

  it('cumplir las tres da XP doble, y la partida siguiente la muestra', async () => {
    seedProgress({ quests: { day: today(), list: [{ metric: 'xp', target: 20 }, { metric: 'levels', target: 1 }, { metric: 'combo', target: 1 }], counts: {}, done: [] } });
    const user = userEvent.setup();
    renderWithGame(<Player spec={spec()} />);
    await user.click(screen.getByRole('button', { name: 'Ir a los ejercicios' }));
    await answer(user, '4');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('¡Las tres misiones! XP doble en tus 3 próximas partidas')).toBeInTheDocument();
    expect(screen.getByText('Día redondo')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Repetir' }));
    expect(screen.getByText('XP doble')).toBeInTheDocument();
  });
});

describe('el modo legendario', () => {
  it('antes de empezar dice las reglas; en la partida no hay lección, ayudas ni más de una vida', async () => {
    seedProgress({ levels: mastered });
    const user = userEvent.setup();
    renderWithGame(<Player spec={legendarySpec()} />);
    expect(screen.getByText('Modo legendario')).toBeInTheDocument();
    expect(screen.getByText(/terminan el intento/)).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Empezar el intento' }));
    expect(screen.getByRole('img', { name: '1 de 1 vidas' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lección' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /necesitas ayuda/ })).not.toBeInTheDocument();
  });

  it('un error termina el intento sin tocar el progreso', async () => {
    const before = seedProgress({ levels: mastered });
    const user = userEvent.setup();
    renderWithGame(<Player spec={legendarySpec()} />);
    await user.click(screen.getByRole('button', { name: 'Empezar el intento' }));
    await answer(user, '3');
    await user.click(screen.getByRole('button', { name: 'Ver resultado' }));
    expect(screen.getByRole('heading', { level: 1, name: 'El intento terminó' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Seguir con lo que falta' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Intentar de nuevo' })).toHaveFocus();
    expect(savedProgress().levels).toEqual(before.levels);
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));
    expect(screen.getByRole('img', { name: '1 de 1 vidas' })).toBeInTheDocument();
  });

  it('sin errores, el nivel queda como legendario y da XP extra', async () => {
    // Las misiones de hoy, lejos de cumplirse: si no, las del día (cambian con la fecha) podían sumar 10 XP más.
    seedProgress({
      levels: mastered,
      quests: { day: today(), list: [{ metric: 'xp', target: 100 }, { metric: 'levels', target: 3 }, { metric: 'combo', target: 5 }], counts: {}, done: [] },
    });
    const user = userEvent.setup();
    renderWithGame(<Player spec={legendarySpec()} />);
    await user.click(screen.getByRole('button', { name: 'Empezar el intento' }));
    await answer(user, '4');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByRole('heading', { level: 1, name: '¡Nivel de prueba: legendario!' })).toBeInTheDocument();
    expect(screen.getByText('Leyenda')).toBeInTheDocument();
    expect(savedProgress().levels['vim/prueba']).toMatchObject({ legendary: true, completions: 2 });
    // 10 por el ejercicio, 15 por las estrellas y 20 de bonificación.
    expect(savedProgress().xp).toBe(45);
    expect(screen.getByRole('link', { name: 'Volver al mapa' })).toHaveAttribute('href', '#pista-vim');
    expect(await axeViolations()).toEqual([]);
  });

  it('en el mapa se abre con las 3 estrellas y, por enlace directo, sin ellas lo explica', async () => {
    const second = vim.worlds[0].levels[1];
    seedProgress({
      levels: {
        [`vim/${firstLevel.id}`]: { stars: 3, completions: 1, firstAt: '2026-11-01T10:00:00.000Z', lastAt: '2026-11-01T10:00:00.000Z', legendary: true },
        [`vim/${second.id}`]: { stars: 2, completions: 1, firstAt: '2026-11-01T10:00:00.000Z', lastAt: '2026-11-01T10:00:00.000Z' },
      },
    });
    renderApp('#pista-vim');
    expect(await screen.findByRole('link', { name: `Modo legendario de «${firstLevel.title}» (superado)` })).toHaveAttribute('href', `#leyenda-vim--${firstLevel.id}`);
    expect(screen.queryByRole('link', { name: `Modo legendario de «${second.title}»` })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: new RegExp(`^${firstLevel.title}\\s*\\(legendario\\)`) })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    window.location.hash = `#leyenda-vim--${second.id}`;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(await screen.findByText('El modo legendario se abre al terminar el nivel con 3 estrellas.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Jugar el nivel' })).toHaveAttribute('href', `#nivel-vim--${second.id}`);
  });
});

describe('la guía de un mundo', () => {
  it('reúne las lecciones del mundo y abre los niveles que ya se pueden jugar', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderApp('#pista-vim');
    const world = vim.worlds[0];
    await user.click(await screen.findByRole('link', { name: `Guía de «${world.title}»: todas sus lecciones` }));
    expect(window.location.hash).toBe('#guia-vim--0');
    expect(await screen.findByRole('heading', { level: 1, name: world.title })).toBeInTheDocument();
    for (const l of world.levels) expect(screen.getByRole('heading', { level: 2, name: l.title })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: `Jugar «${firstLevel.title}»` })).toHaveAttribute('href', `#nivel-vim--${firstLevel.id}`);
    expect(screen.queryByRole('link', { name: `Jugar «${world.levels[1].title}»` })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('un mundo que no existe lo dice', async () => {
    seedProgress();
    renderApp('#guia-vim--99');
    expect(await screen.findByRole('heading', { level: 1, name: 'No encontré esa guía' })).toBeInTheDocument();
  });
});

describe('el historial del perfil', () => {
  it('muestra la XP de la semana y el calendario del mes, que se puede recorrer', async () => {
    const t = today();
    const yesterday = addDays(t, -1);
    seedProgress({ dailyGoal: 20, history: { [t]: 40, [yesterday]: 10 }, monthly: { '2026-10': { quests: 30, badge: '2026-10-20T10:00:00.000Z' } } });
    const user = userEvent.setup();
    renderApp('#perfil');
    const week = await screen.findByRole('region', { name: 'Tu semana' });
    expect(within(screen.getByRole('list', { name: 'Insignias ganadas' })).getByRole('listitem')).toHaveTextContent('octubre de 2026');
    expect(within(week).getByText('50 XP en 7 días · meta: 20 XP al día')).toBeInTheDocument();
    expect(within(week).getByText('Hoy: 40 XP, meta cumplida')).toBeInTheDocument();

    const calendar = screen.getByRole('table');
    const date = Number(t.slice(8));
    expect(within(calendar).getByText(`${date}: jugaste, 40 XP`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeDisabled();
    const caption = calendar.querySelector('caption')!.textContent;
    await user.click(screen.getByRole('button', { name: 'Mes anterior' }));
    expect(screen.getByRole('table').querySelector('caption')!.textContent).not.toBe(caption);
    expect(await axeViolations()).toEqual([]);
  });

  it('un día que dio XP sin sumar a la racha no sale como jugado, y la leyenda lo explica', async () => {
    const t = today();
    const yesterday = addDays(t, -1);
    // Ayer solo se repitió un nivel ya jugado: dio XP, pero la racha no lo contó.
    seedProgress({ history: { [t]: 40, [yesterday]: 15 }, offStreakDays: [yesterday], streak: { count: 1, best: 1, lastDay: t } });
    renderApp('#perfil');
    const week = await screen.findByRole('region', { name: 'Tu semana' });
    // La XP de ese día sigue contando en la semana.
    expect(within(week).getByText(/55 XP en 7 días/)).toBeInTheDocument();
    // Ayer puede ser del mes anterior: entonces se mira ese mes.
    if (yesterday.slice(0, 7) !== t.slice(0, 7)) await userEvent.setup().click(screen.getByRole('button', { name: 'Mes anterior' }));
    const calendar = screen.getByRole('table');
    expect(within(calendar).getByText(`${Number(yesterday.slice(8))}: jugaste, sin sumar a la racha, 15 XP`)).toBeInTheDocument();
    expect(within(calendar).queryByText(`${Number(yesterday.slice(8))}: jugaste, 15 XP`)).not.toBeInTheDocument();
    expect(screen.getByText('Jugaste sin sumar a la racha')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });
});
