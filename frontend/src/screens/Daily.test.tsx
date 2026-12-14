// @vitest-environment jsdom
// El reto del día, jugado de punta a punta con el contenido de verdad: las tres partes, el resultado con su XP, el
// texto para compartir, la tarjeta del inicio y de Práctica, y que al día siguiente vuelva a estar disponible.

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUNDLED_TRACKS, loadBundledTrack } from '../content';
import { dailyChallenge, dailyShareText, dailyTrackIds, type DailyChallenge } from '../core/daily';
import { addDays, DAILY_XP, emptyProgress } from '../core/game';
import { QUEST_XP } from '../core/quests';
import { saveDailyShare } from '../core/storage';
import type { Track } from '../core/types';
import { keyCount } from '../vim/keys';
import { axeViolations, renderApp, savedProgress, seedProgress, typed, vimTyped } from '../test/utils';

const IDS = BUNDLED_TRACKS.map((t) => t.id);
const noon = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

async function challengeOn(day: string): Promise<DailyChallenge> {
  const tracks = await Promise.all(dailyTrackIds(day, IDS).map((id) => loadBundledTrack(id) as Promise<Track>));
  return dailyChallenge({ ...emptyProgress(), onboarded: true }, day, IDS, tracks);
}

/** Un día en que el ejercicio de la pista es de escribir la respuesta: así la prueba lo contesta igual siempre. */
async function dayWithInput(): Promise<{ day: string; c: DailyChallenge }> {
  for (let i = 0; i < 60; i++) {
    const day = addDays('2026-12-01', i);
    const c = await challengeOn(day);
    if (c.track?.exercise.kind === 'input') return { day, c };
  }
  throw new Error('Ningún día de diciembre trae un ejercicio de escribir la respuesta');
}

/**
 * La fecha y el reloj de `performance` son falsos y quedan quietos; los temporizadores siguen siendo los de verdad,
 * como los usa `userEvent`. Con el reloj quieto, un texto escrito por la prueba tarda 0 ms y la mecanografía no
 * alcanza a medir velocidad (menos de un segundo da 0 PPM), por lento que ande el equipo: con el reloj de verdad,
 * en una tanda cargada el texto llegaba a tardar más de medio segundo.
 */
function today(day: string) {
  vi.useFakeTimers({ toFake: ['Date', 'performance'] });
  vi.setSystemTime(noon(day));
}

afterEach(() => {
  vi.useRealTimers();
});

const continuar = () => screen.getByRole('button', { name: 'Continuar' });

describe('el reto del día', () => {
  it('se juega entero, da su XP una vez, deja copiar el resultado y al día siguiente vuelve a estar', async () => {
    const { day, c } = await dayWithInput();
    today(day);
    seedProgress();
    const user = userEvent.setup();
    renderApp('#reto');

    // Primero, el reto de Vim.
    const editor = await screen.findByRole('textbox', { name: /Editor Vim/ });
    // El editor toma el foco en un efecto, después de aparecer: con la máquina cargada, eso llega un momento después.
    await waitFor(() => expect(editor).toHaveFocus());
    expect(document.querySelector('.session-tag')).toHaveTextContent('Reto del día · Vim');
    expect(await axeViolations()).toEqual([]);
    await user.keyboard(vimTyped(c.vim!.exercise.solution));
    await user.click(continuar());

    // Después, el texto para escribir.
    expect(screen.getByRole('textbox', { name: 'Escribe el texto' })).toHaveFocus();
    await user.keyboard(typed(c.typing!.exercise.text));
    await user.click(continuar());

    // Y el ejercicio de la pista del día.
    expect(document.querySelector('.session-tag')).toHaveTextContent(`Reto del día · ${c.track!.trackName}`);
    const answer = screen.getByRole('textbox', { name: 'Tu respuesta' });
    await user.click(answer);
    await user.paste(c.track!.exercise.kind === 'input' ? c.track!.exercise.answers[0] : '');
    await user.keyboard('{Enter}');
    await user.click(continuar());

    // El resultado: escrito de golpe, el texto no alcanza a medir velocidad y queda bajo la meta. Las otras dos
    // partes salieron bien.
    expect(screen.getByRole('heading', { level: 1, name: 'Reto del día terminado' })).toBeInTheDocument();
    expect(screen.getByText(`+${2 * DAILY_XP} XP`)).toBeInTheDocument();
    const parts = screen.getByRole('list', { name: 'Cómo te fue' });
    const vimKeys = keyCount(c.vim!.exercise.solution);
    expect(within(parts).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringMatching(new RegExp(`^Vim: ${vimKeys} teclas?, par ${c.vim!.exercise.par} · (bajo|en) el par ✓ \\+${DAILY_XP} XP$`)),
      'Mecanografía: 0 PPM, 100 % · bajo la meta ✗ sin XP',
      `${c.track!.trackName}: a la primera ✓ +${DAILY_XP} XP`,
    ]);
    expect(screen.getByText('Lo que no salió vuelve mañana al repaso.')).toBeInTheDocument();
    expect(savedProgress()).toMatchObject({ challengeDay: day, xp: 2 * DAILY_XP });
    expect(await axeViolations()).toEqual([]);

    const expected = dailyShareText(c, { vimKeys, typing: { wpm: 0, accuracy: 1 }, trackCorrect: true });
    expect(screen.getByText(expected)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copiar resultado' }));
    expect(screen.getByRole('button', { name: 'Copiado' })).toBeInTheDocument();
    expect(screen.getByText('Resultado copiado al portapapeles.')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(expected);

    // De vuelta en el inicio, el mismo día: ya está hecho, y el texto para compartir sigue ahí.
    await user.click(screen.getByRole('link', { name: 'Volver al inicio' }));
    const card = await screen.findByRole('region', { name: 'Reto del día' });
    expect(within(card).getByText('Ya lo hiciste hoy. Mañana hay otro.')).toBeInTheDocument();
    expect(within(card).getByText(expected)).toBeInTheDocument();
    expect(within(card).queryByRole('link', { name: 'Jugar el reto' })).not.toBeInTheDocument();

    // Al día siguiente vuelve a estar disponible, sin que el de ayer haya cambiado nada.
    vi.setSystemTime(noon(addDays(day, 1)));
    window.location.hash = '#practica';
    await screen.findByRole('heading', { level: 1, name: 'Práctica' });
    const next = screen.getByRole('region', { name: 'Reto del día' });
    expect(within(next).getByRole('link', { name: 'Jugar el reto' })).toHaveAttribute('href', '#reto');
    expect(within(next).queryByText(expected)).not.toBeInTheDocument();
  });

  it('pedir ayuda en el reto de Vim lo cumple, pero no da XP y lo trae al repaso, como dice el botón', async () => {
    let found: { day: string; c: DailyChallenge } | undefined;
    for (let i = 0; i < 60 && !found; i++) {
      const day = addDays('2026-12-01', i);
      const c = await challengeOn(day);
      if (c.vim?.exercise.hint && c.track?.exercise.kind === 'input') found = { day, c };
    }
    if (!found) throw new Error('Ningún día de diciembre trae un reto de Vim con ayuda y un ejercicio de escribir');
    const { day, c } = found;
    today(day);
    seedProgress();
    const user = userEvent.setup();
    renderApp('#reto');

    const editor = await screen.findByRole('textbox', { name: /Editor Vim/ });
    await user.click(screen.getByRole('button', { name: /¿Necesitas ayuda\?.*volverá en el repaso/ }));
    expect(screen.getByText('Ayuda:')).toBeInTheDocument();
    await user.click(editor);
    await user.keyboard(vimTyped(c.vim!.exercise.solution));
    await user.click(continuar());
    await user.keyboard(typed(c.typing!.exercise.text));
    await user.click(continuar());
    await user.click(screen.getByRole('textbox', { name: 'Tu respuesta' }));
    await user.paste(c.track!.exercise.kind === 'input' ? c.track!.exercise.answers[0] : '');
    await user.keyboard('{Enter}');
    await user.click(continuar());

    // Dentro del par, pero con ayuda: sin XP, y lo dice con palabras. Solo la pista dio XP.
    const parts = screen.getByRole('list', { name: 'Cómo te fue' });
    expect(within(parts).getAllByRole('listitem')[0]).toHaveTextContent(/ · con ayuda ✗ sin XP$/);
    expect(screen.getByText(`+${DAILY_XP} XP`)).toBeInTheDocument();
    expect(screen.getByText('Lo que no salió vuelve mañana al repaso.')).toBeInTheDocument();
    const saved = savedProgress();
    expect(saved.xp).toBe(DAILY_XP);
    expect(saved.review?.[c.vim!.key]).toMatchObject({ box: 1, due: addDays(day, 1) });
    expect(await axeViolations()).toEqual([]);
  });

  it('si con el reto se cumple una misión del día, el resultado suma su XP aparte', async () => {
    const { day, c } = await dayWithInput();
    today(day);
    seedProgress({ quests: { day, list: [{ metric: 'right', target: 2 }, { metric: 'levels', target: 3 }], counts: {}, done: [] } });
    const user = userEvent.setup();
    renderApp('#reto');
    await screen.findByRole('textbox', { name: /Editor Vim/ });
    await user.keyboard(vimTyped(c.vim!.exercise.solution));
    await user.click(continuar());
    await user.keyboard(typed(c.typing!.exercise.text));
    await user.click(continuar());
    await user.click(screen.getByRole('textbox', { name: 'Tu respuesta' }));
    await user.paste(c.track!.exercise.kind === 'input' ? c.track!.exercise.answers[0] : '');
    await user.keyboard('{Enter}');
    await user.click(continuar());

    // Dos partes bien: dos aciertos a la primera cumplen la misión, y su XP se nombra aparte de la del reto.
    expect(screen.getByText(/Misión cumplida: Acierta 2 ejercicios a la primera$/)).toBeInTheDocument();
    expect(screen.getByText(`+${2 * DAILY_XP + QUEST_XP} XP`)).toBeInTheDocument();
    expect(screen.getByText(`${2 * DAILY_XP} XP de la sesión y ${QUEST_XP} XP de misiones`)).toBeInTheDocument();
    expect(savedProgress().xp).toBe(2 * DAILY_XP + QUEST_XP);
    expect(await axeViolations()).toEqual([]);
  });

  it('si hoy ya se hizo, el enlace directo lo dice y deja copiar lo guardado en este dispositivo', async () => {
    today('2026-12-03');
    seedProgress({ challengeDay: '2026-12-03' });
    saveDailyShare('2026-12-03', 'Reto del día 03/12 · Vim: 4 teclas (par 5)');
    renderApp('#reto');
    expect(await screen.findByRole('heading', { level: 1, name: 'Ya hiciste el reto de hoy' })).toBeInTheDocument();
    expect(screen.getByText('Reto del día 03/12 · Vim: 4 teclas (par 5)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiar resultado' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('la tarjeta del inicio nombra la pista del día y no aparece en la bienvenida de alguien nuevo', async () => {
    today('2026-12-03');
    const track = BUNDLED_TRACKS.find((t) => t.id === dailyTrackIds('2026-12-03', IDS)[2])!;
    seedProgress();
    const { unmount } = renderApp();
    const card = screen.getByRole('region', { name: 'Reto del día' });
    expect(card).toHaveTextContent(`Un reto de Vim, un texto para escribir y un ejercicio de ${track.name}.`);
    expect(within(card).getByRole('link', { name: 'Jugar el reto' })).toHaveAttribute('href', '#reto');
    expect(await axeViolations()).toEqual([]);
    unmount();

    localStorage.clear();
    renderApp();
    expect(screen.getByRole('heading', { level: 1, name: 'Aprende a programar jugando' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Reto del día' })).not.toBeInTheDocument();
  });
});
