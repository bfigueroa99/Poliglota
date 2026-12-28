// @vitest-environment jsdom
// Un puzzle de Autómatas jugado como lo juega alguien, solo con la tabla y el teclado: armar el autómata, probar los
// ejemplos y una cadena propia (también una con un símbolo que no es del alfabeto), enviar uno que no calza y leer la
// cadena más corta en que difiere, y después el bueno. Con axe.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fillAutomaton } from '../../test/automatas';
import { axeViolations, renderWithGame } from '../../test/utils';
import { Automatas, MAX_STATES } from './Automatas';
import { AUTOMATAS } from './puzzles';

const contiene = AUTOMATAS.find((p) => p.id === 'contiene-ab')!;
const empieza = AUTOMATAS.find((p) => p.id === 'empieza-con-a')!;

function setup(puzzle = contiene) {
  const onSolved = vi.fn();
  const user = userEvent.setup();
  renderWithGame(
    <main>
      <Automatas puzzle={puzzle} onSolved={onSolved} />
    </main>,
  );
  return { onSolved, user };
}

const rows = () => within(screen.getByRole('region', { name: 'Tu autómata' })).getAllByRole('group');

describe('un puzzle de Autómatas', () => {
  it('muestra el lenguaje, el par y una tarjeta con un estado inicial sin transiciones; pasa axe', async () => {
    setup();
    expect(screen.getByRole('region', { name: 'El lenguaje' })).toHaveTextContent('contienen ab');
    expect(screen.getByRole('region', { name: 'El lenguaje' })).toHaveTextContent('El par es de 3 estados');
    expect(rows()).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'q0 es el inicial' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'q0 acepta' })).not.toBeChecked();
    expect(screen.getByRole('combobox', { name: 'Desde q0 con a' })).toHaveDisplayValue('— rechaza');
    expect(screen.getByRole('button', { name: 'Quitar q0' })).toBeDisabled();
    expect(await axeViolations()).toEqual([]);
  });

  it('agregar y quitar estados: se quita el último y lo que llevaba a él queda sin transición', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Agregar un estado' }));
    await user.click(screen.getByRole('button', { name: 'Agregar un estado' }));
    expect(rows().map((r) => r.querySelector('legend')?.textContent)).toEqual(['q0', 'q1', 'q2']);
    expect(rows()[1]).toHaveAccessibleName('q1');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Desde q0 con b' }), 'q2');
    await user.click(screen.getByRole('radio', { name: 'q2 es el inicial' }));
    await user.click(screen.getByRole('button', { name: 'Quitar q2' }));
    expect(rows()).toHaveLength(2);
    expect(screen.getByRole('combobox', { name: 'Desde q0 con b' })).toHaveDisplayValue('— rechaza');
    expect(screen.getByRole('radio', { name: 'q0 es el inicial' })).toBeChecked();
    expect(screen.getByRole('status')).toHaveTextContent('Se quitó q2; lo que llevaba a q2 quedó sin transición.');
    for (let i = 2; i < MAX_STATES; i++) await user.click(screen.getByRole('button', { name: 'Agregar un estado' }));
    expect(rows()).toHaveLength(MAX_STATES);
    expect(screen.getByRole('button', { name: 'Agregar un estado' })).toBeDisabled();
  });

  it('probar los ejemplos dice cuáles dan lo que deben, en palabras; pasa axe', async () => {
    const { user } = setup();
    // Solo q0, que acepta todo lo que lee con a y b: acierta en las que contienen ab y falla en las demás.
    await user.click(screen.getByRole('checkbox', { name: 'q0 acepta' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Desde q0 con a' }), 'q0');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Desde q0 con b' }), 'q0');
    await user.click(screen.getByRole('button', { name: 'Probar los ejemplos' }));
    const table = screen.getByRole('table', { name: 'Los ejemplos' });
    const lines = within(table).getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell').map((c) => c.textContent));
    expect(lines).toEqual([
      ['ε (vacía)', 'acepta', 'rechazar', '✗ no'],
      ['ab', 'acepta', 'aceptar', '✓ sí'],
      ['ba', 'acepta', 'rechazar', '✗ no'],
      ['aab', 'acepta', 'aceptar', '✓ sí'],
      ['bba', 'acepta', 'rechazar', '✗ no'],
      ['abaa', 'acepta', 'aceptar', '✓ sí'],
    ]);
    expect(screen.getByRole('status')).toHaveTextContent('Prueba 1: 3 de 6 ejemplos dan lo que deben.');
    // Probar otra vez, con el mismo resultado, cambia el aviso: el lector lo vuelve a leer.
    await user.click(screen.getByRole('button', { name: 'Probar los ejemplos' }));
    expect(screen.getByRole('status')).toHaveTextContent('Prueba 2: 3 de 6 ejemplos dan lo que deben.');
    expect(await axeViolations()).toEqual([]);
    // Cambiar la tabla borra las pruebas viejas.
    await user.click(screen.getByRole('checkbox', { name: 'q0 acepta' }));
    expect(screen.queryByRole('table', { name: 'Los ejemplos' })).not.toBeInTheDocument();
  });

  it('una cadena propia: su recorrido, dónde se detiene si falta una transición, y un aviso si trae otro símbolo', async () => {
    const { user } = setup(empieza);
    await fillAutomaton(user, empieza.solution);
    const box = screen.getByRole('textbox', { name: 'Una cadena tuya' });
    await user.type(box, 'ab{Enter}');
    expect(screen.getByText(/^«ab»:/)).toHaveTextContent('«ab»: q0 —a→ q1 —b→ q1 termina en q1, que acepta.');
    await user.clear(box);
    await user.type(box, 'ba{Enter}');
    expect(screen.getByText(/^«ba»:/)).toHaveTextContent('«ba»: q0 se detiene en q0: no hay transición con «b», así que rechaza.');
    await user.clear(box);
    await user.type(box, 'abc{Enter}');
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('«c» no es un símbolo de este autómata: usa solo «a» y «b».');
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(box).toHaveAccessibleDescription(alert.textContent ?? '');
    expect(await axeViolations()).toEqual([]);
    // La cadena vacía se prueba con el campo vacío.
    await user.clear(box);
    await user.click(screen.getByRole('button', { name: 'Correr' }));
    expect(screen.getByText(/^ε \(la cadena vacía\):/)).toHaveTextContent('termina en q0, que no acepta: rechaza.');
  });

  it('enviar uno que no calza da la cadena más corta en que difiere y cuesta una estrella; el bueno lo resuelve', async () => {
    const { user, onSolved } = setup();
    // «Termina en b» en vez de «contiene ab»: se separan en «b».
    await user.click(screen.getByRole('button', { name: 'Agregar un estado' }));
    await user.click(screen.getByRole('checkbox', { name: 'q1 acepta' }));
    for (const s of ['q0', 'q1']) {
      await user.selectOptions(screen.getByRole('combobox', { name: `Desde ${s} con a` }), 'q0');
      await user.selectOptions(screen.getByRole('combobox', { name: `Desde ${s} con b` }), 'q1');
    }
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Todavía no: tu autómata acepta «b» y debería rechazarla. Es la cadena más corta en que difiere del pedido.',
    );
    expect(screen.getByText(/Llevas 1 envío fallido\./)).toBeInTheDocument();
    // El mismo envío otra vez: el aviso se monta de nuevo (otro elemento), y el lector lo vuelve a leer.
    const first = screen.getByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(screen.getByRole('alert')).not.toBe(first);
    expect(screen.getByRole('alert')).toHaveTextContent('acepta «b» y debería rechazarla');
    expect(onSolved).not.toHaveBeenCalled();
    expect(await axeViolations()).toEqual([]);

    // Ahora el de tres estados: q1 es «lo último fue a» y q2 «ya apareció ab».
    await user.click(screen.getByRole('checkbox', { name: 'q1 acepta' }));
    await user.click(screen.getByRole('button', { name: 'Agregar un estado' }));
    await user.click(screen.getByRole('checkbox', { name: 'q2 acepta' }));
    const go = (s: string, c: string, t: string) => user.selectOptions(screen.getByRole('combobox', { name: `Desde ${s} con ${c}` }), t);
    await go('q0', 'a', 'q1');
    await go('q0', 'b', 'q0');
    await go('q1', 'a', 'q1');
    await go('q1', 'b', 'q2');
    await go('q2', 'a', 'q2');
    await go('q2', 'b', 'q2');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(onSolved).toHaveBeenCalledWith({ stars: 2, detail: '3 estados (par 3), 2 envíos fallidos' });
    const done = screen.getByRole('region', { name: 'Resuelto: acepta justo lo pedido' });
    expect(done).toHaveTextContent('Tu autómata usa 3 estados; el mínimo es 3.');
    // «Enviar» ya no está: el foco queda en el título de lo resuelto.
    expect(within(done).getByRole('heading', { level: 3 })).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Enviar' })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('un estado trampa escrito a mano no cuesta estrellas: el par no lo cuenta', async () => {
    const { user, onSolved } = setup(empieza);
    await fillAutomaton(user, {
      alphabet: ['a', 'b'],
      start: 0,
      accepting: [false, true, false],
      delta: [
        [1, 2],
        [1, 1],
        [2, 2],
      ],
    });
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: '2 estados (par 2), al primer envío' });
  });

  it('solo con el teclado: Tab recorre cada tarjeta, las flechas mueven el inicial y el espacio marca la aceptación', async () => {
    const { user } = setup(empieza);
    // «Agregar un estado» con Enter; después se vuelve al comienzo y se entra con Tab: el primer control es el radio del inicial.
    screen.getByRole('button', { name: 'Agregar un estado' }).focus();
    await user.keyboard('{Enter}');
    expect(rows()).toHaveLength(2);
    (document.activeElement as HTMLElement).blur();
    await user.tab();
    expect(screen.getByRole('radio', { name: 'q0 es el inicial' })).toHaveFocus();
    // Las flechas mueven el inicial (es un solo grupo de radios) y lo devuelven.
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'q1 es el inicial' })).toBeChecked();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('radio', { name: 'q0 es el inicial' })).toBeChecked();
    // Tab: la aceptación de q0 y sus dos destinos; después, sin pasar por el radio de q1, la aceptación de q1.
    await user.tab();
    expect(screen.getByRole('checkbox', { name: 'q0 acepta' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('combobox', { name: 'Desde q0 con a' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('combobox', { name: 'Desde q0 con b' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('checkbox', { name: 'q1 acepta' })).toHaveFocus();
    await user.keyboard(' ');
    expect(screen.getByRole('checkbox', { name: 'q1 acepta' })).toBeChecked();
  });
});
