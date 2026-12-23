// @vitest-environment jsdom
// La ronda contra el reloj de Vim, en Práctica (issue #176): cinco retos de lo ya jugado, sin vidas, y la mejor marca
// guardada en el dispositivo. El tiempo es falso: `performance.now` devuelve un reloj que la prueba mueve, así que lo
// que tarda cada reto es exacto.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LevelRecord } from '../core/game';
import { loadVimRecord, saveVimRecord } from '../core/storage';
import type { Track, VimExercise } from '../core/types';
import { axeViolations, renderApp, savedProgress, seedProgress, vimTyped } from '../test/utils';
import { Inline } from '../ui/Markdown';
import { play } from '../ui/sound';

vi.mock('../ui/sound', () => ({ play: vi.fn() }));

const track = JSON.parse(readFileSync(resolve(__dirname, '../../../backend/content/seeds/vim.json'), 'utf8')) as Track;
const FIRST_LEVEL = track.worlds[0].levels[0];
/** Los retos de Vim del primer nivel: los únicos que puede traer la ronda de quien solo jugó ese. */
const POOL = FIRST_LEVEL.exercises.filter((e): e is VimExercise => e.kind === 'vim');
const played: LevelRecord = { stars: 3, completions: 1, firstAt: '2026-12-01T10:00:00.000Z', lastAt: '2026-12-01T10:00:00.000Z' };

let clock = 0;

beforeEach(() => {
  clock = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.mocked(play).mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function openVim(levels: Record<string, LevelRecord> = { [`vim/${FIRST_LEVEL.id}`]: played }) {
  seedProgress({ levels });
  const user = userEvent.setup();
  renderApp('#practica');
  await user.click(screen.getByRole('tab', { name: 'Vim libre' }));
  return { user, card: await screen.findByRole('region', { name: 'Contra el reloj' }) };
}

type User = ReturnType<typeof userEvent.setup>;

/** Una consigna como se lee en la página, sin las marcas de Markdown. */
function plain(prompt: string): string {
  const el = document.createElement('div');
  el.innerHTML = renderToStaticMarkup(<Inline text={prompt} />);
  return el.textContent ?? '';
}

/** El reto a la vista, por su consigna. */
function current(card: HTMLElement): VimExercise {
  const prompt = within(card).getByRole('heading', { level: 3 }).textContent;
  const ex = POOL.find((e) => plain(e.prompt) === prompt);
  if (!ex) throw new Error(`La consigna no es de un nivel ya jugado: ${prompt}`);
  return ex;
}

/** Resuelve el reto a la vista con la solución de su semilla, en `ms`. Devuelve sus teclas. */
async function solve(user: User, card: HTMLElement, ms: number): Promise<VimExercise> {
  const ex = current(card);
  act(() => {
    clock += ms;
  });
  await user.keyboard(vimTyped(ex.solution));
  return ex;
}

async function playRound(user: User, card: HTMLElement, ms: number): Promise<VimExercise[]> {
  await user.click(within(card).getByRole('button', { name: /^(Empezar la ronda|Otra ronda)$/ }));
  const solved: VimExercise[] = [];
  for (let i = 1; i <= 5; i++) {
    expect(within(card).getByRole('status', { name: 'La ronda' })).toHaveTextContent(`Reto ${i} de 5`);
    solved.push(await solve(user, card, ms));
    // Con la ronda en marcha, el teclado basta: el foco ya está en el botón que sigue.
    expect(within(card).getByRole('button', { name: i < 5 ? 'Siguiente reto' : 'Ver el resultado' })).toHaveFocus();
    await user.keyboard('{Enter}');
  }
  return solved;
}

describe('la ronda contra el reloj de Vim', () => {
  it('sin niveles de Vim jugados, dice qué falta y lleva a la pista', async () => {
    const { card } = await openVim({});
    expect(await within(card).findByRole('link', { name: 'Ir a la pista de Vim' })).toHaveAttribute('href', '#pista-vim');
    expect(card).toHaveTextContent('Termina el primer nivel de Vim');
    expect(within(card).queryByRole('button', { name: 'Empezar la ronda' })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('cinco retos distintos de lo ya jugado, y la primera marca queda en el dispositivo', async () => {
    const { user, card } = await openVim();
    const before = savedProgress();
    const solved = await playRound(user, card, 8_000);
    expect(new Set(solved).size).toBe(5);
    const keys = loadVimRecord()?.keys ?? 0;
    expect(loadVimRecord()).toEqual({ ms: 40_000, keys });
    expect(within(card).getByRole('status', { name: 'La ronda' })).toHaveTextContent(`Primera marca: 40,0 s con ${keys} teclas.`);
    // Cada reto, con su tiempo y sus teclas contra el par.
    const rows = within(within(card).getByRole('list', { name: 'Los cinco retos' })).getAllByRole('listitem');
    expect(rows).toHaveLength(5);
    expect(rows[0]).toHaveTextContent(/8,0 s · \d+ teclas? \(par \d+\)/);
    // Practica sin premio ni castigo: ni XP, ni racha, ni repaso, ni vidas.
    expect(savedProgress()).toEqual(before);
    expect(card).not.toHaveTextContent(/vida/i);
    expect(await axeViolations()).toEqual([]);
  });

  it('el foco pasa del resultado a otra ronda; una más lenta deja la marca y una más rápida la supera', async () => {
    saveVimRecord({ ms: 40_000, keys: 30 });
    const { user, card } = await openVim();
    expect(card).toHaveTextContent('Tu mejor marca en este dispositivo: 40,0 s con 30 teclas.');
    await playRound(user, card, 9_000);
    expect(within(card).getByRole('heading', { name: 'Resultado' })).toHaveFocus();
    expect(within(card).getByRole('status', { name: 'La ronda' })).toHaveTextContent(/Esta vez, 45,0 s con \d+ teclas\. Tu marca sigue en 40,0 s\./);
    expect(loadVimRecord()).toEqual({ ms: 40_000, keys: 30 });
    vi.mocked(play).mockClear();
    await playRound(user, card, 7_000);
    expect(within(card).getByRole('status', { name: 'La ronda' })).toHaveTextContent(/¡Nueva marca! 35,0 s con \d+ teclas \(antes, 40,0 s\)\./);
    expect(loadVimRecord()?.ms).toBe(35_000);
    expect(play).toHaveBeenLastCalledWith('win');
  });

  it('el reloj corre solo mientras se resuelve: leer la corrección no cuesta tiempo', async () => {
    const { user, card } = await openVim();
    await user.click(within(card).getByRole('button', { name: 'Empezar la ronda' }));
    for (let i = 1; i <= 5; i++) {
      await solve(user, card, 2_000);
      act(() => {
        clock += 60_000;
      });
      await user.keyboard('{Enter}');
    }
    expect(loadVimRecord()?.ms).toBe(10_000);
  });

  it('ver una solución deja seguir, pero la ronda no cuenta para la marca', async () => {
    const { user, card } = await openVim();
    await user.click(within(card).getByRole('button', { name: 'Empezar la ronda' }));
    await user.click(within(card).getByRole('button', { name: 'Ver solución (la ronda no deja marca)' }));
    expect(within(card).getByText('Una solución:')).toBeInTheDocument();
    // El foco vuelve al editor: se puede escribir la solución al tiro.
    expect(within(card).getByRole('textbox')).toHaveFocus();
    for (let i = 1; i <= 5; i++) {
      await solve(user, card, 1_000);
      await user.keyboard('{Enter}');
      // Haber visto la del primero no pasa al siguiente: en cada reto nuevo la solución vuelve a estar escondida.
      if (i < 5) {
        expect(within(card).getByRole('button', { name: 'Ver solución (la ronda no deja marca)' })).toBeInTheDocument();
        expect(within(card).queryByText('Una solución:')).not.toBeInTheDocument();
      }
    }
    expect(within(card).getByRole('status', { name: 'La ronda' })).toHaveTextContent('viste una solución');
    expect(loadVimRecord()).toBeNull();
    const rows = within(within(card).getByRole('list', { name: 'Los cinco retos' })).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent?.includes('con la solución a la vista'))).toEqual([true, false, false, false, false]);
  });

  it('se puede dejar a medias: no queda marca y el foco vuelve al botón de empezar', async () => {
    const { user, card } = await openVim();
    // Durante la ronda no están el editor libre ni el reto al azar; al dejarla, vuelven como estaban.
    const free = screen.getByRole('textbox', { name: 'Editor Vim de práctica libre' });
    free.focus();
    await user.keyboard('ihola{Escape}');
    await user.click(within(card).getByRole('button', { name: 'Empezar la ronda' }));
    expect(screen.queryByRole('textbox', { name: 'Editor Vim de práctica libre' })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    await solve(user, card, 1_000);
    await user.click(within(card).getByRole('button', { name: 'Dejar la ronda' }));
    expect(within(card).getByRole('button', { name: 'Empezar la ronda' })).toHaveFocus();
    expect(loadVimRecord()).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Editor Vim de práctica libre' })).toHaveAccessibleDescription(/línea 1: hola/);
  });

  it('mientras se lee la corrección, el reloj a la vista también se detiene', async () => {
    const { user, card } = await openVim();
    await user.click(within(card).getByRole('button', { name: 'Empezar la ronda' }));
    await solve(user, card, 2_000);
    const timer = within(card).getByRole('timer', { name: 'Tiempo de la ronda' });
    expect(timer).toHaveTextContent('0:02');
    act(() => {
      clock += 60_000;
    });
    // Más que un tic del reloj (250 ms): si siguiera corriendo, ya diría 1:02.
    await act(() => new Promise((r) => setTimeout(r, 400)));
    expect(timer).toHaveTextContent('0:02');
    // En el reto siguiente vuelve a correr desde ahí.
    await user.keyboard('{Enter}');
    act(() => {
      clock += 3_000;
    });
    expect(await within(card).findByText('0:05')).toBeInTheDocument();
  });

  it('la marca se compara con la guardada al terminar, aunque otra pestaña la haya movido durante la ronda', async () => {
    const { user, card } = await openVim();
    await user.click(within(card).getByRole('button', { name: 'Empezar la ronda' }));
    expect(card).toHaveTextContent('Sin marca todavía');
    // Otra pestaña termina una ronda de 30 s mientras esta juega.
    saveVimRecord({ ms: 30_000, keys: 25 });
    for (let i = 1; i <= 5; i++) {
      await solve(user, card, 8_000);
      await user.keyboard('{Enter}');
    }
    expect(within(card).getByRole('status', { name: 'La ronda' })).toHaveTextContent(/Esta vez, 40,0 s con \d+ teclas\. Tu marca sigue en 30,0 s\./);
    expect(loadVimRecord()).toEqual({ ms: 30_000, keys: 25 });
  });

  it('sin almacenamiento, la marca de la sesión no empeora con una ronda más lenta', async () => {
    // El almacenamiento lleno: la marca no se puede escribir, pero se celebra y se recuerda mientras dure la página.
    const setItem = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === 'poliglota:vim-reloj:v1') throw new DOMException('lleno', 'QuotaExceededError');
      setItem.call(this, key, value);
    });
    const { user, card } = await openVim();
    await playRound(user, card, 8_000);
    expect(within(card).getByRole('status', { name: 'La ronda' })).toHaveTextContent(/Primera marca: 40,0 s/);
    await playRound(user, card, 9_000);
    expect(within(card).getByRole('status', { name: 'La ronda' })).toHaveTextContent(/Esta vez, 45,0 s con \d+ teclas\. Tu marca sigue en 40,0 s\./);
    await user.click(within(card).getByRole('button', { name: 'Volver a Vim libre' }));
    expect(card).toHaveTextContent(/Tu mejor marca en este dispositivo: 40,0 s/);
    expect(loadVimRecord()).toBeNull();
  });

  it('mantener apretado el Enter que resuelve un reto no se salta la corrección', async () => {
    // En «Línea de comandos» todos los retos terminan en Enter: el que lo deja apretado repite la tecla, y las
    // repeticiones caen en el botón que recibe el foco.
    const comandos = track.worlds.flatMap((w) => w.levels).find((l) => l.id === 'linea-de-comandos')!;
    const pool = comandos.exercises.filter((e): e is VimExercise => e.kind === 'vim');
    expect(pool.every((e) => e.solution.endsWith('<CR>'))).toBe(true);
    const { user, card } = await openVim({ [`vim/${comandos.id}`]: played });
    await user.click(within(card).getByRole('button', { name: 'Empezar la ronda' }));
    const prompt = within(card).getByRole('heading', { level: 3 }).textContent;
    const ex = pool.find((e) => plain(e.prompt) === prompt)!;
    await user.keyboard(`${vimTyped(ex.solution.slice(0, -'<CR>'.length))}{Enter>4}`);
    expect(within(card).getByRole('status', { name: 'La ronda' })).toHaveTextContent(/^Reto 1 de 5, resuelto en/);
    expect(within(card).getByRole('button', { name: 'Siguiente reto' })).toHaveFocus();
    // Soltarla y volver a apretarla sí sigue.
    await user.keyboard('{Enter}');
    expect(within(card).getByRole('status', { name: 'La ronda' })).toHaveTextContent(/^Reto 2 de 5$/);
  });

  it('mantener apretado el Enter de «Siguiente reto» no escribe en el reto que sigue', async () => {
    // El primer Enter pasa al reto siguiente y el foco salta a su editor: las repeticiones caerían ahí, con el reloj
    // ya corriendo, como teclas que nadie quiso apretar.
    const comandos = track.worlds.flatMap((w) => w.levels).find((l) => l.id === 'linea-de-comandos')!;
    const pool = comandos.exercises.filter((e): e is VimExercise => e.kind === 'vim');
    const { user, card } = await openVim({ [`vim/${comandos.id}`]: played });
    await user.click(within(card).getByRole('button', { name: 'Empezar la ronda' }));
    const prompt = within(card).getByRole('heading', { level: 3 }).textContent;
    await user.keyboard(vimTyped(pool.find((e) => plain(e.prompt) === prompt)!.solution));
    expect(within(card).getByRole('button', { name: 'Siguiente reto' })).toHaveFocus();
    await user.keyboard('{Enter>5}');
    expect(within(card).getByRole('status', { name: 'La ronda' })).toHaveTextContent(/^Reto 2 de 5$/);
    const editor = within(card).getByRole('textbox');
    expect(editor).toHaveFocus();
    expect(card.querySelector('.vim-keys')).toHaveTextContent(/^0 \//);
    // Una tecla apretada dentro del editor sí se repite: mantener `l` avanza varias columnas.
    await user.keyboard('{l>3}');
    expect(card.querySelector('.vim-keys')).toHaveTextContent(/^3 \//);
  });

  it('el reloj se ve pero no interrumpe al lector de pantalla', async () => {
    const { user, card } = await openVim();
    await user.click(within(card).getByRole('button', { name: 'Empezar la ronda' }));
    const timer = within(card).getByRole('timer', { name: 'Tiempo de la ronda' });
    expect(timer).toHaveTextContent('0:00');
    expect(timer).not.toHaveAttribute('aria-live', 'polite');
    act(() => {
      clock += 65_000;
    });
    expect(await within(card).findByText('1:05')).toBeInTheDocument();
  });
});
