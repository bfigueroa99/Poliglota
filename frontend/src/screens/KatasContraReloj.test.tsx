// @vitest-environment jsdom
// La ronda de katas contra el reloj, en Práctica, «Código» (issue #316): tres katas de verdad, resueltas con sus
// soluciones, y la mejor marca de cada lenguaje guardada en el dispositivo. El tiempo es falso (`performance.now`). En
// jsdom no hay workers: JavaScript corre en el mismo hilo con el mismo juez; la espera de Python se simula.

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dayOf } from '../core/game';
import { GIVE_UP_MS, kataRoundOf } from '../core/kataRound';
import { loadKataRecords, saveKataRecords } from '../core/storage';
import { KATAS } from '../puzzles/banco/katas';
import type { KataDef } from '../puzzles/banco/types';
import * as runner from '../puzzles/codigo/runner-client';
import { axeViolations, renderApp, savedProgress, seedProgress } from '../test/utils';
import { play } from '../ui/sound';

vi.mock('../ui/sound', () => ({ play: vi.fn() }));

let clock = 0;
const wait = (ms: number) => act(() => void (clock += ms));

beforeEach(() => {
  clock = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.mocked(play).mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

type User = ReturnType<typeof userEvent.setup>;

async function openCode() {
  seedProgress({ xp: 40 });
  const user = userEvent.setup();
  renderApp('#practica');
  await user.click(screen.getByRole('tab', { name: 'Código' }));
  return { user, card: await screen.findByRole('region', { name: 'Ronda contra el reloj' }) };
}

const katasOfToday = () => kataRoundOf(KATAS, dayOf(new Date()));

async function begin(user: User, card: HTMLElement): Promise<KataDef[]> {
  await user.click(within(card).getByRole('button', { name: /^(Empezar la ronda|Otra ronda)$/ }));
  const katas = katasOfToday();
  expect(await within(card).findByRole('heading', { level: 3, name: katas[0].title })).toHaveFocus();
  return katas;
}

async function write(user: User, card: HTMLElement, code: string) {
  const editor = within(card).getByRole('textbox', { name: /^Tu solución/ });
  await user.clear(editor);
  await user.click(editor);
  await user.paste(code);
}

const send = (user: User, card: HTMLElement) => user.click(within(card).getByRole('button', { name: 'Enviar' }));
const status = (card: HTMLElement) => within(card).getByRole('status', { name: 'La ronda' });

async function solve(user: User, card: HTMLElement, kata: KataDef, ms: number) {
  await within(card).findByRole('heading', { level: 3, name: kata.title });
  await write(user, card, kata.solutions[0].javascript);
  wait(ms);
  await send(user, card);
}

async function giveUp(user: User, card: HTMLElement) {
  await user.click(within(card).getByRole('button', { name: 'Rendirme en esta (suma 10 min)' }));
  await user.click(within(card).getByRole('button', { name: 'Sí, me rindo' }));
}

type Callbacks = Parameters<typeof runner.startRun>[4];

/** Un corredor falso: guarda lo que espera cada corrida, para contestarle desde la prueba. */
function fakeRunner() {
  const calls: Callbacks[] = [];
  const cancel = vi.fn();
  vi.spyOn(runner, 'startRun').mockImplementation(((_g: unknown, _p: unknown, _l: unknown, _c: unknown, callbacks: Callbacks) => {
    calls.push(callbacks);
    return { cancel };
  }) as unknown as typeof runner.startRun);
  return { calls, cancel };
}

describe('la ronda de katas contra el reloj', () => {
  it('se juega entera: tres katas, el foco en cada título, y la marca del lenguaje queda guardada sin tocar el progreso', async () => {
    const { user, card } = await openCode();
    expect(within(card).getByText(/Todavía no tienes una marca en JavaScript/)).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    const katas = await begin(user, card);
    // La zona de código se esconde mientras tanto.
    expect(screen.queryByRole('button', { name: 'Ejecutar' })).toBeNull();
    expect(status(card)).toHaveTextContent('Kata 1 de 3');
    await solve(user, card, katas[0], 60_000);
    const second = await within(card).findByRole('heading', { level: 3, name: katas[1].title });
    expect(second).toHaveFocus();
    expect(status(card)).toHaveTextContent('¡Pasó! Kata 2 de 3');
    expect(within(card).getByRole('timer')).toHaveTextContent('1:00');
    // Empieza en blanco, aunque la kata tenga un borrador en el Banco.
    expect(within(card).getByRole('textbox', { name: /^Tu solución/ })).toHaveValue(`function ${katas[1].fn}(${katas[1].params.map((p) => p.name).join(', ')}) {\n  // Tu código aquí\n}\n`);
    expect(await axeViolations()).toEqual([]);
    await solve(user, card, katas[1], 90_000);
    await solve(user, card, katas[2], 30_300);
    expect(await within(card).findByRole('heading', { level: 3, name: 'Resultado' })).toHaveFocus();
    expect(status(card)).toHaveTextContent('Primera marca en JavaScript: 3 min 0,3 s.');
    expect(within(card).queryByRole('timer')).toBeNull();
    const rows = within(within(card).getByRole('list', { name: 'Las tres katas' })).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent)).toEqual([`${katas[0].title}1 min 0,0 s`, `${katas[1].title}1 min 30,0 s`, `${katas[2].title}30,3 s`]);
    expect(loadKataRecords()).toEqual({ javascript: 180_300 });
    expect(savedProgress()).toMatchObject({ xp: 40 });
    expect(savedProgress().puzzles).toBeUndefined();
    expect(await axeViolations()).toEqual([]);
    await user.click(within(card).getByRole('button', { name: 'Volver a Código' }));
    expect(within(card).getByRole('button', { name: 'Empezar la ronda' })).toHaveFocus();
    expect(within(card).getByText(/Tu mejor marca en JavaScript en este dispositivo: 3 min 0,3 s/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ejecutar' })).toBeInTheDocument();
  });

  it('un envío que falla muestra el caso y deja seguir; probar con Ctrl+Enter no pasa de kata', async () => {
    const { user, card } = await openCode();
    const [kata] = await begin(user, card);
    await send(user, card);
    expect(await within(card).findByRole('heading', { level: 3, name: /Respuesta equivocada/ })).toBeInTheDocument();
    // El botón no se fue mientras corría: el foco sigue en él.
    expect(within(card).getByRole('button', { name: 'Enviar' })).toHaveFocus();
    await write(user, card, kata.solutions[0].javascript);
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(await within(card).findByRole('heading', { level: 3, name: /Los ejemplos pasan/ })).toBeInTheDocument();
    expect(status(card)).toHaveTextContent('Kata 1 de 3');
  });

  it('rendirse pregunta antes, suma su castigo y pasa a la siguiente; en las tres, no hay marca', async () => {
    saveKataRecords({ javascript: 45 * 60_000, python: 5000 });
    const { user, card } = await openCode();
    const katas = await begin(user, card);
    await user.click(within(card).getByRole('button', { name: /^Rendirme/ }));
    expect(within(card).getByRole('button', { name: 'Sigo intentando' })).toHaveFocus();
    await user.click(within(card).getByRole('button', { name: 'Sigo intentando' }));
    expect(within(card).getByRole('button', { name: /^Rendirme/ })).toHaveFocus();
    wait(5000);
    await giveUp(user, card);
    expect(await within(card).findByRole('heading', { level: 3, name: katas[1].title })).toHaveFocus();
    expect(status(card)).toHaveTextContent('Esa quedó sin resolver. Kata 2 de 3');
    expect(within(card).getByRole('timer')).toHaveTextContent('10:05');
    await giveUp(user, card);
    await within(card).findByRole('heading', { level: 3, name: katas[2].title });
    await giveUp(user, card);
    expect(status(card)).toHaveTextContent('No cuenta para la marca porque te rendiste en las tres.');
    expect(within(card).getAllByText(/\+ 10 min por rendirte/)).toHaveLength(3);
    expect(loadKataRecords()).toEqual({ javascript: 45 * 60_000, python: 5000 });
    expect(GIVE_UP_MS).toBe(600_000);
  });

  it('el reloj espera mientras se carga Python, y la marca es la de Python', async () => {
    saveKataRecords({ javascript: 1000 });
    // Carga durante 20 s, empieza, y 1 s después pasan todas.
    const { calls } = fakeRunner();
    const on = () => calls.at(-1)!;
    const pass = () => act(() => on().done({ cases: [{ ok: true, group: 'example', call: 'f()', expected: '1' }], output: [], missing: false } as never));
    const { user, card } = await openCode();
    await user.click(within(card).getByRole('radio', { name: 'Python' }));
    const katas = await begin(user, card);
    wait(10_000);
    await send(user, card);
    act(() => on().loading());
    expect(within(card).getByText(/el reloj espera/)).toBeInTheDocument();
    expect(within(card).getAllByRole('status').map((s) => s.textContent)).toContain('Cargando Python…');
    wait(20_000);
    expect(within(card).getByRole('timer')).toHaveTextContent('0:10');
    act(() => on().started!());
    wait(1000);
    pass();
    // Si la kata tiene prueba grande, queda esa corrida.
    if (katas[0].big) pass();
    expect(await within(card).findByRole('heading', { level: 3, name: katas[1].title })).toBeInTheDocument();
    expect(within(card).getByRole('timer')).toHaveTextContent('0:11');
    for (const k of katas.slice(1)) {
      await within(card).findByRole('heading', { level: 3, name: k.title });
      await send(user, card);
      pass();
      if (k.big) pass();
    }
    expect(status(card)).toHaveTextContent('Primera marca en Python: 11,0 s.');
    expect(loadKataRecords()).toEqual({ javascript: 1000, python: 11_000 });
  });

  describe('si la carga de Python no llega a su fin, el reloj vuelve a correr', () => {
    async function loading() {
      const fake = fakeRunner();
      const { user, card } = await openCode();
      await user.click(within(card).getByRole('radio', { name: 'Python' }));
      const katas = await begin(user, card);
      await send(user, card);
      act(() => fake.calls[0].loading());
      wait(20_000);
      expect(within(card).getByRole('timer')).toHaveTextContent('0:00');
      return { ...fake, user, card, katas };
    }

    it('al detenerla: se anuncia y el foco pasa a «Enviar»', async () => {
      const { user, card, cancel } = await loading();
      await user.click(within(card).getByRole('button', { name: 'Detener' }));
      expect(cancel).toHaveBeenCalledTimes(1);
      expect(within(card).getByRole('button', { name: 'Enviar' })).toHaveFocus();
      expect(within(card).getAllByRole('status').map((s) => s.textContent)).toContain('Detuviste las pruebas.');
      wait(5000);
      await waitFor(() => expect(within(card).getByRole('timer')).toHaveTextContent('0:05'));
    });

    it('al fallar, con el foco en «Detener»', async () => {
      const { card, calls } = await loading();
      act(() => within(card).getByRole('button', { name: 'Detener' }).focus());
      act(() => calls[0].failed('No se pudo cargar Python.', false));
      expect(within(card).getByRole('button', { name: 'Enviar' })).toHaveFocus();
      wait(3000);
      await waitFor(() => expect(within(card).getByRole('timer')).toHaveTextContent('0:03'));
    });

    it('al rendirse mientras carga: se corta y la siguiente sigue desde el castigo', async () => {
      const { user, card, cancel, katas } = await loading();
      await giveUp(user, card);
      await within(card).findByRole('heading', { level: 3, name: katas[1].title });
      expect(cancel).toHaveBeenCalledTimes(1);
      wait(2000);
      await waitFor(() => expect(within(card).getByRole('timer')).toHaveTextContent('10:02'));
    });
  });

  it('dejar la ronda no guarda nada', async () => {
    const { user, card } = await openCode();
    await begin(user, card);
    await user.click(within(card).getByRole('button', { name: 'Dejar la ronda' }));
    expect(within(card).getByRole('button', { name: 'Empezar la ronda' })).toHaveFocus();
    expect(loadKataRecords()).toEqual({});
  });
});
