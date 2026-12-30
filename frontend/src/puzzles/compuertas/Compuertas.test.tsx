// @vitest-environment jsdom
// Un puzzle de Compuertas jugado como lo juega alguien, con las tarjetas y el teclado: leer la tabla pedida, agregar y
// quitar piezas, probar un circuito incompleto, uno con un ciclo y uno que falla en algunas filas (y leer cuál), y
// después el bueno. Con axe.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fillCircuit } from '../../test/compuertas';
import { axeViolations, renderWithGame } from '../../test/utils';
import { Compuertas, MAX_GATES } from './Compuertas';
import { COMPUERTAS } from './puzzles';

const byId = (id: string) => COMPUERTAS.find((p) => p.id === id)!;

function setup(puzzle = byId('or')) {
  const onSolved = vi.fn();
  const user = userEvent.setup();
  renderWithGame(
    <main>
      <Compuertas puzzle={puzzle} onSolved={onSolved} />
    </main>,
  );
  return { onSolved, user };
}

const cards = () => within(screen.getByRole('region', { name: 'Tu circuito' })).getAllByRole('group');
const table = () => within(screen.getByRole('region', { name: 'Tabla de verdad' })).getByRole('table');
const bodyRows = () => within(table()).getAllByRole('row').slice(1);

describe('un puzzle de Compuertas', () => {
  it('muestra qué armar, las piezas, el par y la tabla pedida, sin piezas todavía; pasa axe', async () => {
    setup();
    const goal = screen.getByRole('region', { name: 'Qué armar' });
    expect(goal).toHaveTextContent('Arma un OR');
    expect(goal).toHaveTextContent('Piezas: NAND, NOT, AND. El par es de 3 piezas: el mínimo.');
    expect(within(table()).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['a b', 'Debe dar s']);
    expect(bodyRows().map((r) => r.textContent)).toEqual(['0 00', '0 11', '1 01', '1 11']);
    // Solo la tarjeta de las salidas, sin conectar.
    expect(cards()).toHaveLength(1);
    expect(screen.getByRole('combobox', { name: 's sale de' })).toHaveDisplayValue('— sin conectar');
    expect(screen.getByText('Todavía no hay piezas: elige una y agrégala.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('agregar y quitar piezas: los números no cambian y lo que tomaba de la quitada queda sin conectar', async () => {
    const { user } = setup();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Pieza' }), 'NOT');
    await user.click(screen.getByRole('button', { name: 'Agregar' }));
    await user.click(screen.getByRole('button', { name: 'Agregar' }));
    expect(cards().map((c) => c.querySelector('legend')?.textContent)).toEqual(['P1 · NOT', 'P2 · NOT', 'Salidas del circuito']);
    expect(cards()[0]).toHaveAccessibleName('P1 · NOT');
    // Una pieza no se ofrece a sí misma: P2 puede tomar de P1, pero no de P2.
    const p2 = screen.getByRole('combobox', { name: 'P2, entrada 1' });
    expect(within(p2).getAllByRole('option').map((o) => o.textContent)).toEqual(['— sin conectar', 'entrada a', 'entrada b', 'P1 · NOT']);
    await user.selectOptions(p2, 'P1 · NOT');
    await user.selectOptions(screen.getByRole('combobox', { name: 's sale de' }), 'P1 · NOT');
    await user.click(screen.getByRole('button', { name: 'Quitar P1' }));
    expect(cards().map((c) => c.querySelector('legend')?.textContent)).toEqual(['P2 · NOT', 'Salidas del circuito']);
    expect(screen.getByRole('combobox', { name: 'P2, entrada 1' })).toHaveDisplayValue('— sin conectar');
    expect(screen.getByRole('combobox', { name: 's sale de' })).toHaveDisplayValue('— sin conectar');
    expect(screen.getByRole('status')).toHaveTextContent('Se quitó P1; lo que tomaba de P1 quedó sin conectar.');
    // La siguiente es P3, no otra P1.
    await user.click(screen.getByRole('button', { name: 'Agregar' }));
    expect(screen.getByRole('group', { name: 'P3 · NOT' })).toBeInTheDocument();
    for (let n = 2; n < MAX_GATES; n++) await user.click(screen.getByRole('button', { name: 'Agregar' }));
    expect(cards()).toHaveLength(MAX_GATES + 1);
    expect(screen.getByRole('button', { name: 'Agregar' })).toBeDisabled();
  });

  it('Probar dice qué falta conectar y nombra un ciclo, sin resolverlo', async () => {
    const { user, onSolved } = setup();
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('La salida s no está conectada: elige de dónde sale.');

    await user.click(screen.getByRole('button', { name: 'Agregar' }));
    await user.click(screen.getByRole('button', { name: 'Agregar' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 's sale de' }), 'P1 · NAND');
    await user.selectOptions(screen.getByRole('combobox', { name: 'P1, entrada 1' }), 'entrada a');
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('A P1 · NAND le falta su entrada 2.');

    // P1 toma de P2 y P2 de P1.
    await user.selectOptions(screen.getByRole('combobox', { name: 'P1, entrada 2' }), 'P2 · NAND');
    await user.selectOptions(screen.getByRole('combobox', { name: 'P2, entrada 1' }), 'P1 · NAND');
    await user.selectOptions(screen.getByRole('combobox', { name: 'P2, entrada 2' }), 'entrada b');
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'P1, P2 forman un ciclo: cada una toma la salida de la que le sigue en la lista, y la última la de la primera, así que ninguna se puede calcular primero.',
    );
    expect(onSolved).not.toHaveBeenCalled();
    expect(await axeViolations()).toEqual([]);
  });

  it('un ciclo de tres piezas se nombra en el orden en que se toman una a otra', async () => {
    const { user } = setup();
    await fillCircuit(user, byId('or'), {
      // P1 toma de P3, P3 de P2 y P2 de P1.
      gates: [
        { id: 1, part: 'nand', inputs: [{ input: 0 }, { gate: 3, output: 0 }] },
        { id: 2, part: 'not', inputs: [{ gate: 1, output: 0 }] },
        { id: 3, part: 'not', inputs: [{ gate: 2, output: 0 }] },
      ],
      outputs: [{ gate: 1, output: 0 }],
    });
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'P1, P3, P2 forman un ciclo: cada una toma la salida de la que le sigue en la lista, y la última la de la primera, así que ninguna se puede calcular primero.',
    );
  });

  it('probar dos veces con el mismo error vuelve a montar el aviso, para que el lector lo lea otra vez', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    const first = screen.getByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    const second = screen.getByRole('alert');
    expect(second).toHaveTextContent(first.textContent ?? '');
    expect(second).not.toBe(first);
    expect(first).not.toBeInTheDocument();
  });

  it('un circuito que da otra tabla: marca cada fila que falla, con texto, y dice la primera', async () => {
    const { user, onSolved } = setup();
    // Una NAND de a y b: da 1 en 00, donde el OR da 0, y 0 en 11, donde el OR da 1.
    await user.click(screen.getByRole('button', { name: 'Agregar' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'P1, entrada 1' }), 'entrada a');
    await user.selectOptions(screen.getByRole('combobox', { name: 'P1, entrada 2' }), 'entrada b');
    await user.selectOptions(screen.getByRole('combobox', { name: 's sale de' }), 'P1 · NAND');
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Fallan 2 filas de 4. La primera es a = 0, b = 0: s da 1 y debería dar 0.');
    expect(within(table()).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['a b', 'Debe dar s', 'Tu circuito', '¿Bien?']);
    expect(bodyRows().map((r) => within(r).getAllByRole('cell').map((c) => c.textContent))).toEqual([
      ['0 0', '0', '1', '✗ falla'],
      ['0 1', '1', '1', '✓ sí'],
      ['1 0', '1', '1', '✓ sí'],
      ['1 1', '1', '0', '✗ falla'],
    ]);
    expect(onSolved).not.toHaveBeenCalled();
    // Cambiar el circuito deja vieja la prueba: vuelve la tabla pedida, sin columnas del circuito.
    await user.selectOptions(screen.getByRole('combobox', { name: 'P1, entrada 2' }), 'entrada a');
    expect(within(table()).getAllByRole('columnheader')).toHaveLength(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('se arma y se resuelve con el teclado: Tab recorre las listas en orden y Enter agrega y prueba', async () => {
    const { user, onSolved } = setup(byId('not-con-nand'));
    // jsdom no cambia una lista con las flechas: aquí se elige con selectOptions sobre la lista que tiene el foco, y la
    // e2e (e2e/estatico/compuertas.e2e.ts) lo hace con flecha abajo en Chromium.
    screen.getByRole('combobox', { name: 'Pieza' }).focus();
    await user.keyboard('{Tab}{Enter}');
    expect(screen.getByRole('group', { name: 'P1 · NAND' })).toBeInTheDocument();
    await user.keyboard('{Tab}');
    expect(screen.getByRole('combobox', { name: 'P1, entrada 1' })).toHaveFocus();
    await user.selectOptions(document.activeElement as HTMLSelectElement, 'entrada a');
    await user.keyboard('{Tab}');
    expect(screen.getByRole('combobox', { name: 'P1, entrada 2' })).toHaveFocus();
    await user.selectOptions(document.activeElement as HTMLSelectElement, 'entrada a');
    // Después de «Quitar P1», la salida.
    await user.keyboard('{Tab}');
    expect(screen.getByRole('button', { name: 'Quitar P1' })).toHaveFocus();
    await user.keyboard('{Tab}');
    expect(screen.getByRole('combobox', { name: 's sale de' })).toHaveFocus();
    await user.selectOptions(document.activeElement as HTMLSelectElement, 'P1 · NAND');
    await user.keyboard('{Tab}');
    expect(screen.getByRole('button', { name: 'Probar' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: '1 pieza (par 1)' });
    const done = screen.getByRole('region', { name: 'Resuelto: da la tabla entera' });
    expect(within(done).getByRole('heading', { level: 3 })).toHaveFocus();
    expect(done).toHaveTextContent('Tu circuito usa 1 pieza; el par es 1. Desde el puzzle siguiente, NOT es una pieza más.');
    expect(screen.queryByRole('button', { name: 'Probar' })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('con piezas de más, menos estrellas; las sueltas no cuentan', async () => {
    const { user, onSolved } = setup(byId('and'));
    // AND como NOT (NOT (a NAND b))… invertido dos veces más: cuatro piezas, par 2. Más una NOT suelta.
    await fillCircuit(user, byId('and'), {
      gates: [
        { id: 1, part: 'nand', inputs: [{ input: 0 }, { input: 1 }] },
        { id: 2, part: 'not', inputs: [{ gate: 1, output: 0 }] },
        { id: 3, part: 'not', inputs: [{ gate: 2, output: 0 }] },
        { id: 4, part: 'not', inputs: [{ gate: 3, output: 0 }] },
        { id: 5, part: 'not', inputs: [null] },
      ],
      outputs: [{ gate: 4, output: 0 }],
    });
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    expect(onSolved).toHaveBeenCalledWith({ stars: 2, detail: '4 piezas (par 2)' });
  });

  it('las piezas de dos salidas se eligen por cada una: el sumador de 2 bits en el par', async () => {
    const p = byId('sumador-de-2-bits');
    const { user, onSolved } = setup(p);
    expect(bodyRows()).toHaveLength(16);
    await fillCircuit(user, p, p.solution);
    expect(screen.getByRole('combobox', { name: 's2 sale de' })).toHaveDisplayValue('P2 · Sumador completo: acarreo');
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: '2 piezas (par 2)' });
    expect(screen.getByRole('region', { name: 'Resuelto: da la tabla entera' })).not.toHaveTextContent('es una pieza más');
  });
});
