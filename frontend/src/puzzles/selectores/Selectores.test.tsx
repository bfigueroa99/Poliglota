// @vitest-environment jsdom
// Un puzzle de Selectores jugado como lo juega alguien: leer qué tomar y qué no, ver el HTML con lo marcado, escribir un
// selector con el teclado y ver cambiar lo que toma, probar uno que toma de más, uno que no se lee y uno que el puzzle
// no acepta y leer qué corregir, y resolverlo con Enter. Lo que escribe el jugador queda como texto, nunca como HTML.
// Con axe.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axeViolations, renderWithGame } from '../../test/utils';
import { Selectores } from './Selectores';
import { SELECTORES } from './puzzles';

const byId = (id: string) => SELECTORES.find((p) => p.id === id)!;

function setup(puzzle = byId('las-notas')) {
  const onSolved = vi.fn();
  const user = userEvent.setup();
  const { container } = renderWithGame(
    <main>
      <Selectores puzzle={puzzle} onSolved={onSolved} />
    </main>,
  );
  return { onSolved, user, container };
}

const html = () => screen.getByRole('region', { name: 'El HTML' });
/** Cada línea del HTML que dice algo de su elemento: la etiqueta y lo que pasa con él. */
const states = () =>
  within(html())
    .getAllByRole('listitem')
    .filter((li) => li.querySelector(':scope > .sel-state'))
    .map((li) => `${li.querySelector(':scope > code')?.textContent} · ${li.querySelector(':scope > .sel-state')?.textContent}`);
const field = () => screen.getByRole('textbox', { name: 'Tu selector' });

describe('un puzzle de Selectores', () => {
  it('muestra qué tomar, qué no, el par, la bodega dibujada y el HTML con lo marcado; pasa axe', async () => {
    setup();
    const goal = screen.getByRole('region', { name: 'Qué hacer' });
    expect(goal).toHaveTextContent('Toma todos los párrafos (<p>) de la bodega');
    expect(goal).toHaveTextContent('No debe tomar: El <div class="nota">: es una nota, pero no es un párrafo.');
    expect(goal).toHaveTextContent('El par es de 1 carácter.');
    expect(screen.getByRole('img', { name: 'La bodega dibujada: lo mismo que dice el HTML de abajo' })).toBeInTheDocument();
    // Sin escribir nada, el HTML dice solo qué está marcado.
    expect(states()).toEqual([
      '<p>Revisar las amarras antes de despegar.</p> · ● marcado',
      '<p>Abrir con cuidado.</p> · ● marcado',
      '<p class="nota">Contar las cajas otra vez.</p> · ● marcado',
    ]);
    expect(within(html()).getByText('3 elementos marcados.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('lo tomado cambia mientras se escribe; Probar dice lo que sobra y lo que falta, y no lo resuelve', async () => {
    const { user, onSolved } = setup();
    await user.tab();
    expect(field()).toHaveFocus();
    await user.keyboard('.nota');
    expect(states()).toEqual([
      '<p>Revisar las amarras antes de despegar.</p> · ✗ marcado, falta tomarlo',
      '<p>Abrir con cuidado.</p> · ✗ marcado, falta tomarlo',
      '<div class="nota">Mensaje de voz: 3 min</div> · ✗ sobra: no está marcado',
      '<p class="nota">Contar las cajas otra vez.</p> · ✓ marcado y tomado',
    ]);
    expect(screen.getByText(/^Toma 2 elementos: 1 de 3 marcados\. Llevas 5 caracteres\./)).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Toma 2 elementos; 3 marcados. Sobra: <div class="nota">Mensaje de voz: 3 min</div>. Faltan: <p>Revisar las amarras antes de despegar.</p>, <p>Abrir con cuidado.</p>.',
    );
    expect(onSolved).not.toHaveBeenCalled();
    expect(await axeViolations()).toEqual([]);
  });

  it('un selector que no se lee, o que aquí no vale, dice por qué; nada se rompe', async () => {
    const { user, onSolved } = setup();
    await user.type(field(), 'p >');
    expect(screen.getByText(/^Así todavía no se lee: Probar dice por qué\./)).toBeInTheDocument();
    // Mientras no se lee, el HTML vuelve a decir solo qué está marcado.
    expect(states().every((s) => s.endsWith('● marcado'))).toBe(true);
    await user.keyboard('{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Falta a quién después de «>».');
    await user.clear(field());
    await user.type(field(), 'p:hover{Enter}');
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(':hover depende de lo que hace la persona, y aquí nadie toca nada: elige por lo que dice el HTML.');
    // Lo que va entre comillas invertidas se lee como código.
    expect(within(alert).getByText(':hover').tagName).toBe('CODE');
    expect(onSolved).not.toHaveBeenCalled();
    expect(await axeViolations()).toEqual([]);
  });

  it('lo que escribe el jugador queda como texto: ni HTML ni CSS en la página', async () => {
    const { user, container } = setup();
    const evil = '<img src=x onerror=alert(1)>';
    await user.type(field(), `${evil}{Enter}`);
    expect(field()).toHaveValue(evil);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('style')).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('«<» no va ahí.');
  });

  it('se resuelve con Enter: tres estrellas en el par, el foco al resultado y el de referencia con su porqué', async () => {
    const { user, onSolved } = setup();
    await user.type(field(), 'p{Enter}');
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: '1 carácter (par 1)' });
    const done = screen.getByRole('heading', { name: 'Resuelto: toma justo lo marcado' });
    expect(done).toHaveFocus();
    const region = screen.getByRole('region', { name: 'Resuelto: toma justo lo marcado' });
    expect(region).toHaveTextContent('Tu selector, p, cuesta 1 carácter; el par es 1.');
    expect(region).toHaveTextContent('El de referencia: p');
    expect(region).toHaveTextContent('La clase nota del <div> no lo vuelve párrafo.');
    expect(screen.getByRole('status')).toHaveTextContent('¡Resuelto! 1 carácter (par 1).');
    expect(screen.queryByRole('textbox', { name: 'Tu selector' })).not.toBeInTheDocument();
    expect(states().every((s) => s.endsWith('✓ marcado y tomado'))).toBe(true);
    expect(await axeViolations()).toEqual([]);
  });

  it('un selector largo que también lo resuelve da menos estrellas, y los espacios alrededor de «>» no cuentan', async () => {
    const p = byId('sueltas-en-el-estante');
    const { user, onSolved } = setup(p);
    await user.type(field(), 'section > .estante > li.caja{Enter}');
    expect(onSolved).toHaveBeenCalledWith({ stars: 1, detail: '24 caracteres (par 10)' });
  });

  it('el HTML muestra el texto de un elemento que también tiene hijos, tras su etiqueta', () => {
    setup(byId('el-estante-b'));
    const lines = within(html())
      .getAllByRole('listitem')
      .map((li) => li.querySelector(':scope > code')?.textContent);
    expect(lines).toContain('<li class="caja">Herramientas');
    // Y dice lo que pasa con él, como con cualquier otro elemento.
    expect(states()).toContain('<li class="caja">Herramientas · ● marcado');
  });

  it('otro puzzle empieza de cero', async () => {
    const onSolved = vi.fn();
    const user = userEvent.setup();
    const { rerender } = renderWithGame(<Selectores puzzle={byId('las-notas')} onSolved={onSolved} />);
    await user.type(field(), 'div');
    rerender(<Selectores puzzle={byId('lo-fragil')} onSolved={onSolved} />);
    expect(field()).toHaveValue('');
    expect(screen.getByRole('region', { name: 'Qué hacer' })).toHaveTextContent('la clase fragil');
  });
});
