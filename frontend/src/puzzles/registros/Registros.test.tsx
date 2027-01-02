// @vitest-environment jsdom
// Un puzzle de Registros jugado como lo juega alguien: leer lo pedido y el ejemplo, escribir el programa con el teclado
// en un editor que no corrige ni pone mayúsculas, equivocarse al escribir y leer en qué línea, probar el ejemplo, ir de
// a un paso (cada paso se anuncia en palabras y la instrucción que sigue está marcada en la lista, no solo con color),
// enviar algo que falla en otra entrada y leer cuál, y resolverlo. Lo que escribe el jugador queda como texto. Con axe.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axeViolations, renderWithGame } from '../../test/utils';
import { REGISTROS } from './puzzles';
import { Registros } from './Registros';

const byId = (id: string) => REGISTROS.find((p) => p.id === id)!;

function setup(puzzle = byId('la-copia')) {
  const onSolved = vi.fn();
  const user = userEvent.setup();
  renderWithGame(
    <main>
      <Registros puzzle={puzzle} onSolved={onSolved} />
    </main>,
  );
  return { onSolved, user, puzzle };
}

const editor = () => screen.getByRole('textbox', { name: 'Programa en ensamblador' });
const button = (name: string) => screen.getByRole('button', { name });
const status = () => screen.getByRole('status');
const rows = (name: string) =>
  within(screen.getByRole('table', { name }))
    .getAllByRole('row')
    .slice(1)
    .map((r) => [...r.querySelectorAll('th, td')].map((c) => c.textContent));

describe('un puzzle de Registros', () => {
  it('muestra lo pedido, el ejemplo, los pares y un editor sin autocorrector ni mayúsculas; pasa axe', async () => {
    setup();
    expect(screen.getByText('Escribe en la salida cada número de la entrada, en el mismo orden.')).toBeInTheDocument();
    const ej = within(screen.getByRole('region', { name: 'El ejemplo' }));
    expect(ej.getByText('Entrada').nextElementSibling).toHaveTextContent('3, 8, -1, 5');
    expect(ej.getByText('Salida pedida').nextElementSibling).toHaveTextContent('3, 8, -1, 5');
    expect(ej.getByText(/^Par:/)).toHaveTextContent('Par: 3 instrucciones y 19 pasos. «Enviar» corre 3 entradas más.');
    const box = editor();
    expect(box.tagName).toBe('TEXTAREA');
    expect(box).toHaveAttribute('inputmode', 'text');
    expect(box).toHaveAttribute('autocorrect', 'off');
    expect(box).toHaveAttribute('autocapitalize', 'none');
    expect(box).toHaveAttribute('spellcheck', 'false');
    expect(box).toHaveAccessibleDescription('Una instrucción por línea, como in x5. Las etiquetas van al comienzo, con dos puntos: otra:.');
    expect(await axeViolations()).toEqual([]);
  });

  it('un error al escribir se marca en su línea, en el campo y en un aviso; al corregirlo se va', async () => {
    const { user } = setup();
    await user.click(editor());
    await user.keyboard('otra:{Enter}  in x5{Enter}  out x5, x6{Enter}  j otra');
    await user.click(button('Probar'));
    expect(screen.getByRole('alert')).toHaveTextContent('Línea 3: out se escribe así: out x5, con los operandos separados por comas.');
    expect(editor()).toHaveAttribute('aria-invalid', 'true');
    expect(editor()).toHaveAccessibleDescription(/Línea 3: out se escribe así/);
    // Sin correr nada: no hay corrida a la vista.
    expect(screen.queryByRole('region', { name: /La corrida/ })).not.toBeInTheDocument();
    await user.type(editor(), '{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(editor()).not.toHaveAttribute('aria-invalid');
    expect(await axeViolations()).toEqual([]);
  });

  it('un salto a una etiqueta que no existe, y un ciclo sin fin, dicen qué pasó', async () => {
    const { user } = setup();
    await user.type(editor(), 'in x5{Enter}j fin');
    await user.click(button('Probar'));
    expect(screen.getByRole('alert')).toHaveTextContent('Línea 2: no hay ninguna etiqueta fin. Se pone así, al comienzo de una línea: fin:.');
    await user.clear(editor());
    await user.type(editor(), 'otra:{Enter}j otra');
    await user.click(button('Probar'));
    const run = within(screen.getByRole('region', { name: /La corrida/ }));
    expect(run.getByText(/5000 pasos|5.000 pasos/)).toHaveTextContent('Línea 2: el programa llegó a 5.000 pasos sin terminar. ¿Hay un ciclo que no sale nunca?');
    expect(status()).toHaveTextContent('Probar: se detuvo. Línea 2: el programa llegó a 5.000 pasos sin terminar.');
  });

  it('«Un paso» corre de a una instrucción: la que sigue va marcada en la lista, y cada paso se anuncia', async () => {
    const { user } = setup();
    await user.type(editor(), 'otra:{Enter}  in x5{Enter}  out x5{Enter}  j otra');
    await user.click(button('Un paso'));
    expect(status()).toHaveTextContent('Paso 1, línea 2: in x5: x5 ← 3. Sigue la línea 3.');
    const listing = within(screen.getByRole('list', { name: 'El programa' }));
    const items = listing.getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual(['2in x5', '3out x5 ← sigue', '4j otra']);
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(rows('Registros')).toEqual([['x5', '3']]);
    expect(screen.getByText('Leído').nextElementSibling).toHaveTextContent('3 · quedan 8, -1, 5');

    // Con el teclado: el foco sigue en «Un paso», y Enter corre el siguiente.
    expect(button('Un paso')).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(status()).toHaveTextContent('Paso 2, línea 3: out x5: escribe 3. Sigue la línea 4.');
    expect(screen.getByText('Escrito').nextElementSibling).toHaveTextContent('3');
    await user.keyboard('{Enter}');
    expect(status()).toHaveTextContent('Paso 3, línea 4: j otra: salta a otra. Sigue la línea 2.');
    expect(await axeViolations()).toEqual([]);

    // «Probar» la corre entera. Dos veces con el mismo resultado: el aviso se monta de nuevo, y se vuelve a leer.
    await user.click(button('Probar'));
    expect(status()).toHaveTextContent('Probar: terminó en 13 pasos. Escribió 3, 8, -1, 5; es lo pedido.');
    const first = status();
    await user.click(button('Probar'));
    expect(status()).toHaveTextContent('Probar: terminó en 13 pasos. Escribió 3, 8, -1, 5; es lo pedido.');
    expect(status()).not.toBe(first);
    expect(screen.getByText(/El par de pasos se cuenta en la entrada de «Enviar» que más pasos pide/)).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: /La corrida/ })).getByText(/Terminó en 13 pasos/)).toHaveTextContent('Terminó en 13 pasos. La salida es la pedida.');
  });

  it('la memoria se ve en una tabla con lo que no está en 0', async () => {
    const { user } = setup(byId('al-reves'));
    await user.type(editor(), 'in x5{Enter}sw x5, 8(x0)');
    await user.click(button('Probar'));
    expect(rows('Memoria (lo que no está en 0)')).toEqual([['8', '4']]);
    expect(rows('Registros')).toEqual([
      ['x0', '0'],
      ['x5', '4'],
    ]);
  });

  it('«Enviar» corre las otras entradas: si una falla, dice cuál y qué se pedía; resuelto, da las estrellas por los pares', async () => {
    const { user, onSolved, puzzle } = setup(byId('sin-ceros'));
    // Pasa el ejemplo escribiendo de memoria su salida: «Enviar» corre las otras.
    await user.type(editor(), 'li x5, 4{Enter}out x5{Enter}li x5, 7{Enter}out x5{Enter}li x5, -2{Enter}out x5');
    await user.click(button('Enviar'));
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Todavía no. Con otra entrada (2.ª de las que corre «Enviar»), 0, 0, 0:');
    expect(alert).toHaveTextContent('se pide nada;');
    expect(alert).toHaveTextContent('tu programa escribió 4, 7, -2.');
    expect(alert).toHaveTextContent('La entrada anterior sí dio lo pedido.');
    expect(onSolved).not.toHaveBeenCalled();
    expect(await axeViolations()).toEqual([]);

    await user.clear(editor());
    await user.type(editor(), puzzle.solution.replace(/\n/g, '{Enter}'));
    await user.click(button('Enviar'));
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: '4 instrucciones (par 4) y 25 pasos (par 25)' });
    const done = screen.getByRole('heading', { name: 'Resuelto: las 4 entradas dan lo pedido' });
    expect(done).toHaveFocus();
    expect(screen.getByRole('region', { name: 'Programa de referencia' })).toHaveTextContent('beq x5, x0, otra');
    expect(screen.queryByRole('button', { name: 'Enviar' })).not.toBeInTheDocument();
    expect(editor()).toHaveAttribute('readonly');
    expect(status()).toHaveTextContent('¡Resuelto! 4 instrucciones (par 4) y 25 pasos (par 25).');
    expect(await axeViolations()).toEqual([]);
  });

  it('lo que escribe el jugador queda como texto, también en los avisos', async () => {
    const { user } = setup();
    await user.type(editor(), '<img src=x onerror=alert(1)>');
    await user.click(button('Probar'));
    expect(screen.getByRole('alert')).toHaveTextContent('Línea 1: <img no es una instrucción de este procesador.');
    expect(document.querySelector('img[src="x"]')).toBeNull();
  });
});
