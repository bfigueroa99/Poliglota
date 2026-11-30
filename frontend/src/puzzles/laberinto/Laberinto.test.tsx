// @vitest-environment jsdom
// El Laberinto Vim en pantalla, jugado con teclas de verdad: monedas, choques, salida, estrellas y accesibilidad.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axeViolations, renderWithGame, vimTyped } from '../../test/utils';
import type { PuzzleResult } from '../types';
import { LABERINTOS } from './data';
import { laberinto } from './index';
import type { LaberintoDef } from './logic';

// Dos monedas a los lados de una pared, y la salida al final:
//   fila 1: « * #*S»
//   fila 2: «   #  »
const PRUEBA: LaberintoDef = {
  id: 'prueba',
  title: 'Prueba',
  difficulty: 1,
  tip: 'Recoge las dos monedas.',
  rows: [' * #*S', '   #  '],
  cursor: [0, 0],
  allowed: ['h', 'j', 'k', 'l', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
  par: 4,
  solution: 'l3ll',
};

function setup(puzzle: LaberintoDef = PRUEBA) {
  const user = userEvent.setup();
  const onSolved = vi.fn<(r: PuzzleResult) => void>();
  // En la app, el puzzle se juega dentro del <main> de la página.
  const { container } = renderWithGame(
    <main>
      <laberinto.Component puzzle={puzzle} onSolved={onSolved} />
    </main>,
  );
  return {
    user,
    onSolved,
    editor: () => screen.getByRole('textbox', { name: /Laberinto Vim/ }),
    /** El aviso bajo el tablero (lo que pasó con la última tecla). */
    note: container.querySelector<HTMLElement>('.lab-note')!,
    /** La región que oye un lector de pantalla. */
    live: container.querySelector<HTMLElement>('.laberinto > [aria-live]')!,
  };
}

describe('el Laberinto Vim', () => {
  it('se juega con teclas: recoge monedas, choca con la pared y llama a onSolved una vez al salir', async () => {
    const { user, onSolved, live, note, editor } = setup();
    expect(editor()).toHaveFocus();
    expect(editor()).toHaveAccessibleDescription(/recoge 2 monedas .* salida, la S de la fila 1, columna 6/);
    expect(screen.getByText('Recoge las dos monedas.')).toBeInTheDocument();
    expect(screen.getByText('Quedan 2 de 2 monedas')).toBeInTheDocument();
    expect(screen.getByText('Teclas: 0 / par 4')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    await user.keyboard('l');
    expect(screen.getByText('Quedan 1 de 2 monedas')).toBeInTheDocument();
    expect(note).toHaveTextContent('¡Moneda! Quedan 1.');
    expect(live).toHaveTextContent('Estás en la fila 1, columna 2. ¡Moneda! Quedan 1.');

    // `l` lo dejaría sobre la pared: no se mueve, no cuenta y se anota el choque.
    await user.keyboard('ll');
    expect(screen.getByText('Choques: 1')).toBeInTheDocument();
    expect(screen.getByText('Teclas: 2 / par 4')).toBeInTheDocument();
    expect(note).toHaveTextContent('¡Pared! No te mueves y esa tecla no cuenta.');
    expect(live).toHaveTextContent('Pared en la fila 1, columna 4: no te mueves. 1 choque.');

    // Un conteo vuela por encima de la pared.
    await user.keyboard('2l');
    expect(screen.getByText('Todas las monedas')).toBeInTheDocument();
    expect(note).toHaveTextContent('¡Todas las monedas! La salida está abierta.');
    expect(onSolved).not.toHaveBeenCalled();

    await user.keyboard('l');
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(onSolved).toHaveBeenCalledWith({ stars: 2, detail: '5 teclas (par 4), 1 choque' });
    expect(screen.getByRole('img', { name: '2 de 3 estrellas' })).toBeInTheDocument();
    expect(screen.getByText('5 teclas (par 4), 1 choque')).toBeInTheDocument();
    expect(live).toHaveTextContent('¡Saliste del laberinto! 5 teclas (par 4), 1 choque: 2 estrellas.');

    // Resuelto, el tablero ya no recibe teclas.
    await user.keyboard('h');
    expect(screen.getByText('Teclas: 5 / par 4')).toBeInTheDocument();
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(await axeViolations()).toEqual([]);
  });

  it('dentro del par son tres estrellas; muy por encima, una', async () => {
    const best = setup();
    await best.user.keyboard('l3ll');
    expect(best.onSolved).toHaveBeenCalledWith({ stars: 3, detail: '4 teclas (par 4), sin choques' });
    best.onSolved.mockClear();

    await best.user.click(screen.getByRole('button', { name: 'Reiniciar' }));
    // Otra vuelta después de reiniciar también avisa, con su resultado: la sección se queda con el mejor.
    await best.user.keyboard('lhll2ll');
    expect(screen.getByRole('img', { name: '1 de 3 estrellas' })).toBeInTheDocument();
    expect(screen.getByText('7 teclas (par 4), sin choques')).toBeInTheDocument();
    expect(best.onSolved).toHaveBeenCalledTimes(1);
    expect(best.onSolved).toHaveBeenCalledWith({ stars: 1, detail: '7 teclas (par 4), sin choques' });
  });

  it('la salida sin todas las monedas sigue cerrada', async () => {
    const { user, onSolved, live, note } = setup();
    await user.keyboard('4ll');
    expect(note).toHaveTextContent('La salida sigue cerrada: faltan 1 moneda.');
    expect(live).toHaveTextContent('Estás en la fila 1, columna 6.');
    expect(onSolved).not.toHaveBeenCalled();
  });

  it('las teclas que no valen o que editarían no hacen nada', async () => {
    const { user, editor, note } = setup();
    await user.keyboard('xdd:iw');
    expect(editor()).toHaveAccessibleDescription(/línea 1: \* #\*S; línea 2: #/);
    expect(screen.getByText('Teclas: 0 / par 4')).toBeInTheDocument();
    expect(note).toHaveTextContent('Esa tecla no vale en este laberinto. Valen: h j k l y conteos.');
    expect(screen.getByText('Choques: 0')).toBeInTheDocument();
  });

  it('un movimiento sin adónde ir cuenta, y Esc cancela un comando a medias', async () => {
    const { user, note, live } = setup();
    await user.keyboard('h');
    expect(note).toHaveTextContent('No te moviste: ese movimiento no tenía adónde ir (la tecla cuenta igual).');
    expect(live).toHaveTextContent('No te moviste');
    await user.keyboard('3{Escape}');
    expect(note).toHaveTextContent('Comando cancelado.');
    expect(screen.getByText('Teclas: 3 / par 4')).toBeInTheDocument();
  });

  it('Reiniciar vuelve a empezar y devuelve el foco al tablero', async () => {
    const { user, editor } = setup();
    await user.keyboard('lll');
    expect(screen.getByText('Choques: 1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reiniciar' }));
    expect(screen.getByText('Quedan 2 de 2 monedas')).toBeInTheDocument();
    expect(screen.getByText('Teclas: 0 / par 4')).toBeInTheDocument();
    expect(screen.getByText('Choques: 0')).toBeInTheDocument();
    expect(editor()).toHaveFocus();
    await user.keyboard('l3ll');
    expect(screen.getByRole('img', { name: '3 de 3 estrellas' })).toBeInTheDocument();
  });

  it('muestra las teclas que valen; el cómo se juega lo pone la sección, una sola vez', () => {
    setup(LABERINTOS.find((p) => p.id === 'portales'));
    const allowed = screen.getByText('Valen:').parentElement!;
    expect(within(allowed).getAllByText('g')).toHaveLength(2);
    expect(within(allowed).getByText('%')).toBeInTheDocument();
    // La sección Puzzles muestra el `howTo` de cada tipo (screens/PuzzlePlay.tsx): aquí se repetiría.
    expect(screen.queryByText('Cómo se juega')).not.toBeInTheDocument();
    expect(laberinto.howTo).toMatch(/Solo cuenta dónde queda el cursor/);
  });

  it.each(LABERINTOS.map((p) => [p.title, p] as const))(
    '«%s» se resuelve tecleando su solución',
    async (_t, puzzle) => {
      const { user, onSolved } = setup(puzzle);
      await user.keyboard(vimTyped(puzzle.solution));
      expect(onSolved).toHaveBeenCalledTimes(1);
      expect(onSolved).toHaveBeenCalledWith({
        stars: 3,
        detail: `${puzzle.par} teclas (par ${puzzle.par}), sin choques`,
      });
    },
  );
});
