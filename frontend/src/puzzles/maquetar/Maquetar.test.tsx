// @vitest-environment jsdom
// Un puzzle de Maquetar jugado como lo juega alguien: leer qué hacer y dónde quedan las cajas, escribir CSS con el
// teclado, ver la tabla cambiar mientras escribe, probar lo que no se entiende (una propiedad que no va, un «;» que
// falta, un valor que no existe, una línea fuera de la grilla) y leer qué corregir, probar lo que deja cajas fuera de
// su marca, y resolverlo. Con axe.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BODEGA, cajaLabel, fillLayout } from '../../test/maquetar';
import { axeViolations, renderWithGame } from '../../test/utils';
import { Maquetar } from './Maquetar';
import { MAQUETAR } from './puzzles';

const byId = (id: string) => MAQUETAR.find((p) => p.id === id)!;

function setup(puzzle = byId('al-centro')) {
  const onSolved = vi.fn();
  const user = userEvent.setup();
  renderWithGame(
    <main>
      <Maquetar puzzle={puzzle} onSolved={onSolved} />
    </main>,
  );
  return { onSolved, user };
}

const table = () => within(screen.getByRole('region', { name: 'La bodega' })).getByRole('table');
/** Cada fila de la tabla como se lee: caja, dónde queda, su marca y si está en ella. */
const rows = () =>
  within(table())
    .getAllByRole('row')
    .slice(1)
    .map((r) => [within(r).getByRole('rowheader'), ...within(r).getAllByRole('cell')].map((c) => c.textContent));

describe('un puzzle de Maquetar', () => {
  it('muestra qué hacer, lo que entiende, el par, la bodega en palabras y el CSS que ya pone el tablero; pasa axe', async () => {
    setup();
    const goal = screen.getByRole('region', { name: 'Qué hacer' });
    expect(goal).toHaveTextContent('Llévalas al centro de la fila');
    expect(goal).toHaveTextContent('El par es de 1 declaración. Este puzzle entiende:');
    expect(within(goal).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'justify-content: flex-start, flex-end, center, space-between, space-around, space-evenly.',
    ]);
    // Sin escribir nada, las tres cajas quedan a la izquierda, fuera de sus marcas.
    expect(rows()).toEqual([
      ['A', 'x 0, y 0', 'x 40, y 0', '✗ no'],
      ['B', 'x 40, y 0', 'x 80, y 0', '✗ no'],
      ['C', 'x 80, y 0', 'x 120, y 0', '✗ no'],
    ]);
    expect(screen.getByRole('img', { name: /^La bodega con las cajas y sus marcas/ })).toBeInTheDocument();
    expect(screen.getByText(/^\.bodega \{/)).toHaveTextContent('.bodega { display: flex; width: 200px; height: 200px; } .caja { width: 40px; height: 40px; flex-shrink: 0; }');
    // Este puzzle no tiene nada que escribir en las cajas: solo la bodega.
    expect(screen.getAllByRole('textbox').map((t) => t.getAttribute('aria-label') ?? t.closest('label')?.textContent)).toEqual([BODEGA]);
    expect(await axeViolations()).toEqual([]);
  });

  it('se resuelve con el teclado: la tabla sigue lo escrito y Probar da las tres estrellas', async () => {
    const { user, onSolved } = setup();
    await user.tab();
    expect(screen.getByRole('textbox', { name: BODEGA })).toHaveFocus();
    await user.keyboard('justify-content: flex-end;');
    // La tabla cambia mientras se escribe, antes de Probar.
    expect(rows().map((r) => r[1])).toEqual(['x 80, y 0', 'x 120, y 0', 'x 160, y 0']);
    await user.keyboard('{Backspace>9/}center;');
    expect(rows().map((r) => r[3])).toEqual(['✓ sí', '✓ sí', '✓ sí']);
    expect(screen.getByText('Llevas 1 declaración.')).toBeInTheDocument();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Probar' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: '1 declaración (par 1)' });
    const done = screen.getByRole('heading', { name: 'Resuelto: cada caja en su marca' });
    expect(done).toHaveFocus();
    expect(screen.getByRole('region', { name: 'Resuelto: cada caja en su marca' })).toHaveTextContent('Usaste 1 declaración; el par es 1.');
    expect(screen.getByRole('status')).toHaveTextContent('¡Resuelto! 1 declaración (par 1).');
    expect(screen.getByRole('textbox', { name: BODEGA })).toBeDisabled();
    expect(await axeViolations()).toEqual([]);
  });

  it('Probar dice qué corregir cuando algo no se entiende, y no lo resuelve', async () => {
    const { user, onSolved } = setup(byId('al-rincon'));
    const css = screen.getByRole('textbox', { name: BODEGA });
    const probar = async (text: string) => {
      await user.clear(css);
      if (text) {
        await user.click(css);
        await user.paste(text);
      }
      await user.click(screen.getByRole('button', { name: 'Probar' }));
      return screen.getByRole('alert').textContent;
    };
    expect(await probar('justify-content: flex-end\nalign-items: flex-end;')).toBe(
      'En la bodega: Falta un «;» después de «justify-content: flex-end»: cada declaración termina en punto y coma.',
    );
    expect(await probar('justify-content: end;')).toBe(
      'En la bodega: «justify-content: end»: acepta flex-start, flex-end, center, space-between, space-around, space-evenly.',
    );
    expect(await probar('flex-direction: column;')).toBe('En la bodega: Este tablero no entiende «flex-direction» en este puzzle: aquí valen justify-content, align-items.');
    expect(await probar('display: flex;')).toBe('En la bodega: «display» ya viene puesto: no hace falta escribirlo.');
    expect(await probar('.bodega { justify-content: center; }')).toBe('En la bodega: Aquí van solo las declaraciones, sin el selector ni las llaves: el tablero ya los pone.');
    expect(await probar('justify-content flex-end;')).toBe('En la bodega: Falta el «:» en «justify-content flex-end»: cada declaración es «propiedad: valor;».');
    // Mayúsculas y un comentario no importan, como en CSS; lo que no calza dice cuánto falta.
    expect(await probar('/* al fondo */ JUSTIFY-CONTENT: Flex-End;')).toBe('Ninguna caja está en su marca. A la caja A le falta: 160 px más abajo.');
    expect(await probar('align-items: flex-end;')).toBe('Ninguna caja está en su marca. A la caja A le falta: 120 px más a la derecha.');
    expect(await probar('justify-content: space-between; align-items: flex-end;')).toBe('1 de 2 cajas en su marca. A la caja A le falta: 120 px más a la derecha.');
    expect(onSolved).not.toHaveBeenCalled();
    expect(await axeViolations()).toEqual([]);
  });

  it('probar dos veces con el mismo error vuelve a montar el aviso, para que el lector lo lea otra vez', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    const first = screen.getByRole('alert');
    expect(first).toHaveTextContent('Ninguna caja está en su marca. A la caja A le falta: 40 px más a la derecha.');
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    const second = screen.getByRole('alert');
    expect(second).toHaveTextContent(first.textContent ?? '');
    expect(second).not.toBe(first);
    // Escribir algo borra el aviso viejo.
    await user.type(screen.getByRole('textbox', { name: BODEGA }), 'j');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('en grid, cada caja tiene su CSS: una propiedad de la bodega en una caja y una línea fuera de la grilla dicen qué corregir', async () => {
    const puzzle = byId('una-caja-a-lo-ancho');
    const { user, onSolved } = setup(puzzle);
    expect(screen.getAllByRole('textbox')).toHaveLength(3);
    expect(screen.getByText(/^\.bodega \{/)).toHaveTextContent(
      '.bodega { display: grid; width: 200px; height: 200px; grid-template-columns: repeat(5, 1fr); grid-template-rows: repeat(5, 1fr); }',
    );
    // En grid, la tabla también dice cuánto mide cada caja.
    expect(rows()[0]).toEqual(['A', 'x 0, y 0 · 40 × 40', 'x 40, y 160 · 160 × 40', '✗ no']);
    await user.type(screen.getByRole('textbox', { name: cajaLabel(0) }), 'grid-template-columns: 1fr;');
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('En la caja A: «grid-template-columns» va en la bodega, no en una caja.');
    await user.clear(screen.getByRole('textbox', { name: cajaLabel(0) }));
    await user.type(screen.getByRole('textbox', { name: cajaLabel(1) }), 'grid-row: span 2 / 1;');
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'En la caja B: esa línea cae antes de la primera fila, y aquí la grilla no crece hacia atrás. Cuenta las líneas desde 1.',
    );
    await user.clear(screen.getByRole('textbox', { name: cajaLabel(1) }));
    await fillLayout(user, puzzle.solution);
    expect(rows().map((r) => r[3])).toEqual(['✓ sí', '✓ sí']);
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: '3 declaraciones (par 3)' });
    expect(await axeViolations()).toEqual([]);
  });

  it('con declaraciones de más, menos estrellas: la que repite un valor que ya venía también cuenta', async () => {
    const puzzle = byId('al-centro');
    const { user, onSolved } = setup(puzzle);
    await fillLayout(user, { bodega: 'justify-content: flex-start;\njustify-content: center;' });
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    expect(onSolved).toHaveBeenCalledWith({ stars: 2, detail: '2 declaraciones (par 1)' });
  });
});
