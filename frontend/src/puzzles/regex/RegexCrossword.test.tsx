// @vitest-environment jsdom
// El Crucigrama de regex jugado como lo juega una persona: escribiendo en las casillas, moviéndose con las flechas y
// pidiendo casillas. Se monta como lo montará la sección Puzzles: dentro de la página, bajo el título del puzzle.

import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { axeViolations, renderWithGame } from '../../test/utils';
import type { PuzzleResult } from '../types';
import regex from '.';
import type { RegexPuzzle } from './logic';

const byId = (id: string) => regex.puzzles.find((p) => p.id === id) as RegexPuzzle;
/** GO / JS: filas `GO|NO` y `[JT]S`; columnas `G[JK]` y `.S`. */
const easy = byId('dos-lenguajes');

function play(puzzle: RegexPuzzle = easy) {
  const onSolved = vi.fn<(r: PuzzleResult) => void>();
  const user = userEvent.setup();
  const { Component } = regex;
  renderWithGame(
    <main>
      <h1>{puzzle.title}</h1>
      <Component puzzle={puzzle} onSolved={onSolved} />
    </main>,
  );
  return { user, onSolved };
}

const cell = (r: number, c: number) => screen.getByRole('textbox', { name: `Fila ${r}, columna ${c}` });
const letters = () => screen.getAllByRole('textbox').map((el) => (el as HTMLInputElement).value).join('');
const status = () => screen.getByRole('status');

describe('el crucigrama de regex', () => {
  it('una casilla por letra, con su nombre y las pistas de su fila y su columna; axe sin faltas', async () => {
    play();
    expect(screen.getByRole('group', { name: 'Crucigrama de 2 por 2' })).toBeInTheDocument();
    expect(screen.getAllByRole('textbox')).toHaveLength(4);
    expect(cell(2, 1)).toHaveAccessibleDescription('Fila 2: [JT]S, incompleta. Columna 1: G[JK], incompleta.');
    // Las pistas también se leen en el orden de la página, cada una con su estado en texto.
    expect(screen.getByText('[JT]S').closest('li')).toHaveTextContent('[JT]S, ○ incompleta.');
    expect(await axeViolations()).toEqual([]);
  });

  it('se resuelve escribiendo: pasa a mayúsculas, avanza solo y avisa una sola vez', async () => {
    const { user, onSolved } = play();
    await user.click(cell(1, 1));
    await user.keyboard('go');
    // Al llenar la fila, el foco baja a la siguiente.
    expect(cell(2, 1)).toHaveFocus();
    expect(cell(1, 2)).toHaveValue('O');
    expect(cell(1, 1)).toHaveAccessibleDescription(/Fila 1: GO\|NO, cumple\./);
    expect(status()).toHaveTextContent('Fila 1: GO|NO cumple.');

    await user.keyboard('js');
    expect(letters()).toBe('GOJS');
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: 'sin revelar casillas' });
    expect(status()).toHaveTextContent('¡Resuelto! 3 estrellas, sin revelar casillas.');

    // El resultado toma el foco y explica cada pista en palabras.
    const heading = screen.getByRole('heading', { name: '¡Resuelto!' });
    expect(heading).toHaveFocus();
    const result = screen.getByRole('region', { name: '¡Resuelto!' });
    const explained = within(result).getAllByRole('listitem').map((li) => li.textContent);
    expect(explained).toContain('Fila 2 [JT]S = una J o una T, y luego una S: los corchetes eligen una sola letra.');
    expect(explained).toContain('Columna 2 .S = una letra cualquiera y luego una S: el punto vale por cualquier letra.');
    expect(screen.queryByRole('button', { name: /Revelar una casilla/ })).not.toBeInTheDocument();

    // Resuelto, ya no se escribe ni se vuelve a avisar.
    for (const input of screen.getAllByRole('textbox')) expect(input).toHaveAttribute('readonly');
    await user.click(cell(1, 1));
    await user.keyboard('x{Backspace}');
    expect(letters()).toBe('GOJS');
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(await axeViolations()).toEqual([]);
  });

  it('una línea llena que no calza dice «no cumple», con texto y no solo color', async () => {
    const { user, onSolved } = play();
    await user.click(cell(1, 1));
    await user.keyboard('gx');
    const rowClue = screen.getByText('GO|NO').closest('li') as HTMLElement;
    expect(rowClue).toHaveTextContent('✗ no cumple');
    expect(rowClue).toHaveClass('is-bad');
    expect(status()).toHaveTextContent('Fila 1: GO|NO no cumple.');
    // Columna 1 sigue incompleta: le falta la letra de abajo.
    expect(screen.getByText('G[JK]').closest('li')).toHaveTextContent('incompleta');
    expect(onSolved).not.toHaveBeenCalled();
  });

  it('las flechas mueven el foco, Retroceso borra y vuelve', async () => {
    const { user } = play();
    await user.click(cell(1, 1));
    await user.keyboard('{ArrowRight}');
    expect(cell(1, 2)).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(cell(2, 2)).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(cell(2, 1)).toHaveFocus();
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(cell(1, 1)).toHaveFocus();

    await user.keyboard('gn');
    expect(letters()).toBe('GN');
    expect(cell(2, 1)).toHaveFocus();
    // En una casilla vacía, Retroceso vuelve a la anterior y la borra.
    await user.keyboard('{Backspace}');
    expect(cell(1, 2)).toHaveFocus();
    expect(letters()).toBe('G');
    // En una casilla con letra, la borra y se queda.
    await user.keyboard('{ArrowLeft}{Backspace}');
    expect(cell(1, 1)).toHaveFocus();
    expect(letters()).toBe('');
  });

  it('escribir sobre una letra la reemplaza; lo que no es una letra no entra', async () => {
    const { user } = play();
    await user.click(cell(1, 1));
    await user.keyboard('n');
    await user.click(cell(1, 1));
    await user.keyboard('g');
    expect(cell(1, 1)).toHaveValue('G');
    await user.keyboard('7');
    expect(cell(1, 2)).toHaveValue('');
    expect(cell(1, 2)).toHaveFocus();
    expect(status()).toHaveTextContent('Solo entran letras de la A a la Z.');
  });

  it('lo que escribe el teclado de un teléfono también entra, sin tilde', () => {
    play();
    // Un teclado virtual no siempre manda la tecla: llega el texto del campo, a veces con la letra vieja.
    fireEvent.change(cell(1, 1), { target: { value: 'á' } });
    expect(cell(1, 1)).toHaveValue('A');
    fireEvent.change(cell(1, 1), { target: { value: 'Ag' } });
    expect(cell(1, 1)).toHaveValue('G');
    fireEvent.change(cell(1, 1), { target: { value: '' } });
    expect(cell(1, 1)).toHaveValue('');
  });

  it('revelar una casilla cuesta una estrella', async () => {
    const { user, onSolved } = play();
    expect(screen.getByRole('img', { name: '3 de 3 estrellas' })).toBeInTheDocument();
    const reveal = screen.getByRole('button', { name: 'Revelar una casilla' });
    expect(reveal).toHaveAccessibleDescription(/Cuesta una estrella/);

    // Revela la última casilla que tuvo el foco.
    await user.click(cell(2, 2));
    await user.click(reveal);
    expect(cell(2, 2)).toHaveValue('S');
    expect(cell(2, 2)).toHaveAttribute('readonly');
    expect(cell(2, 2)).toHaveAccessibleDescription(/Casilla revelada\./);
    expect(status()).toHaveTextContent('Fila 2, columna 2: S.');
    expect(screen.getByRole('img', { name: '2 de 3 estrellas' })).toBeInTheDocument();

    // Al escribir, la casilla revelada se salta.
    await user.click(cell(1, 1));
    await user.keyboard('goj');
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(onSolved).toHaveBeenCalledWith({ stars: 2, detail: '1 casilla revelada' });
  });

  it('revelar dos o más deja una estrella, aunque se revele todo', async () => {
    const { user, onSolved } = play();
    const reveal = screen.getByRole('button', { name: 'Revelar una casilla' });
    await user.click(reveal);
    await user.click(reveal);
    expect(screen.getByRole('img', { name: '1 de 3 estrellas' })).toBeInTheDocument();
    await user.click(reveal);
    await user.click(reveal);
    expect(letters()).toBe('GOJS');
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(onSolved).toHaveBeenCalledWith({ stars: 1, detail: '4 casillas reveladas' });
    expect(screen.getByRole('heading', { name: '¡Resuelto!' })).toHaveFocus();
  });

  it('el tablero de 4×4 con dos pistas por fila también se juega con el teclado', async () => {
    const hard = byId('cuatro-por-cuatro');
    const { user, onSolved } = play(hard);
    expect(screen.getAllByRole('textbox')).toHaveLength(16);
    expect(cell(1, 3)).toHaveAccessibleDescription(
      'Fila 1: .(A).\\1, incompleta. [JAVA]+, incompleta. Columna 3: [S-W](G|O)+A, incompleta.',
    );
    await user.click(cell(1, 1));
    await user.keyboard(hard.solution.join('').toLowerCase());
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: 'sin revelar casillas' });
    const items = within(screen.getByRole('region', { name: '¡Resuelto!' })).getAllByRole('listitem');
    // Una línea por pista: 6 de las filas y 4 de las columnas.
    expect(items).toHaveLength(10);
    expect(await axeViolations()).toEqual([]);
  });

  it('otro puzzle empieza con el tablero en limpio', async () => {
    const user = userEvent.setup();
    const { Component } = regex;
    // La sección Puzzles puede pasar al siguiente sin desmontar el componente.
    function Section() {
      const [puzzle, setPuzzle] = useState(easy);
      return (
        <main>
          <h1>{puzzle.title}</h1>
          <button type="button" onClick={() => setPuzzle(byId('editor-y-versiones'))}>
            Siguiente
          </button>
          <Component puzzle={puzzle} onSolved={() => {}} />
        </main>
      );
    }
    renderWithGame(<Section />);
    await user.click(cell(1, 1));
    await user.keyboard('go');
    expect(letters()).toBe('GO');
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getAllByRole('textbox')).toHaveLength(6);
    expect(letters()).toBe('');
  });
});
