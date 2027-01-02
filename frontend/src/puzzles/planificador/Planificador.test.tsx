// @vitest-environment jsdom
// Un puzzle del Planificador jugado como lo juega alguien: leer los procesos y las metas, escribir el plan o elegir la
// política con el teclado, probar con algo vacío o con un plan que no se puede correr (no cuenta), probar uno que falla
// y leer por qué, ver la línea de tiempo en sus tablas, y resolverlo. Las estrellas bajan con cada prueba fallida. Lo
// que escribe el jugador queda como texto. Con axe.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fillPlanificador } from '../../test/planificador';
import { axeViolations, renderWithGame } from '../../test/utils';
import { PLANIFICADOR } from './puzzles';
import { Planificador } from './Planificador';

const byId = (id: string) => PLANIFICADOR.find((p) => p.id === id)!;

function setup(puzzle = byId('el-convoy')) {
  const onSolved = vi.fn();
  const user = userEvent.setup();
  renderWithGame(
    <main>
      <Planificador puzzle={puzzle} onSolved={onSolved} />
    </main>,
  );
  return { onSolved, user, puzzle };
}

const goals = () => within(screen.getByRole('region', { name: /^Metas/ })).getAllByRole('listitem').map((li) => li.textContent);
const probar = () => screen.getByRole('button', { name: 'Probar' });
const rows = (name: string) =>
  within(screen.getByRole('table', { name }))
    .getAllByRole('row')
    .slice(1)
    .map((r) => [...r.querySelectorAll('th, td')].map((c) => c.textContent));

describe('un puzzle del Planificador', () => {
  it('muestra los procesos en una tabla, las metas sin probar y el campo del plan; pasa axe', async () => {
    setup();
    expect(rows('Los procesos')).toEqual([
      ['A', 't = 0', '9 ms'],
      ['B', 't = 0', '2 ms'],
      ['C', 't = 0', '5 ms'],
      ['D', 't = 0', '1 ms'],
    ]);
    expect(goals()).toEqual(['○ Sin probarLa espera promedio es de 3 ms o menos']);
    const box = screen.getByRole('textbox', { name: 'El orden en la CPU' });
    expect(box).toHaveAttribute('inputmode', 'text');
    expect(box).toHaveAccessibleDescription('Las letras en el orden en que corren, separadas por espacios, como C A B. Cada una corre entera.');
    // Sin probar no hay línea de tiempo.
    expect(screen.queryByRole('img', { name: /Gantt/ })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('lo vacío y un plan que no se puede correr no cuentan; el orden de la lista falla, dice por qué y muestra la línea de tiempo', async () => {
    const { user, onSolved } = setup();
    await user.click(probar());
    expect(screen.getByRole('alert')).toHaveTextContent('Falta llenar: «El orden en la CPU». Probar así no cuenta.');

    // Con el teclado: desde Probar, Mayúsculas+Tab vuelve al campo.
    const box = screen.getByRole('textbox', { name: 'El orden en la CPU' });
    await user.tab({ shift: true });
    expect(box).toHaveFocus();
    await user.keyboard('A B Z D{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('«Z» no es ninguno de los procesos: son A, B, C y D. Probar así no cuenta.');
    await user.clear(box);
    await user.keyboard('A B C{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('No corre todo: a D le falta 1 ms. Probar así no cuenta.');
    expect(screen.getByText(/Sin pruebas fallidas\./)).toBeInTheDocument();

    await user.clear(box);
    await user.keyboard('A B C D{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Se cumplen 0 de 1 meta: cada una dice arriba por qué falla.');
    expect(goals()).toEqual(['✗ FallaLa espera promedio es de 3 ms o menosDa 9 ms: 36 ms de espera entre 4 procesos.']);
    expect(screen.getByText(/1 prueba fallida\./)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'El diagrama de Gantt: lo mismo que dice la tabla de abajo' })).toHaveTextContent('CPUABCDt = 0t = 17');
    expect(rows('Cada tramo')).toEqual([
      ['A', 't = 0', 't = 9'],
      ['B', 't = 9', 't = 11'],
      ['C', 't = 11', 't = 16'],
      ['D', 't = 16', 't = 17'],
    ]);
    // «Termina» es un instante; la espera y el retorno, duraciones.
    expect(rows('Cómo le fue a cada proceso').map((r) => r.map((c) => c?.replace(/\u00a0/g, ' ')))).toEqual([
      ['A', 't = 9', '0 ms', '9 ms'],
      ['B', 't = 11', '9 ms', '11 ms'],
      ['C', 't = 16', '11 ms', '16 ms'],
      ['D', 't = 17', '16 ms', '17 ms'],
    ]);
    expect(screen.getByText(/^Espera promedio/)).toHaveTextContent('Espera promedio: 9 ms. Retorno promedio: 13,25 ms. 3 cambios de contexto.');
    expect(await axeViolations()).toEqual([]);

    await user.clear(box);
    expect(screen.getByRole('heading', { name: /Metas/ })).toHaveTextContent('cambiaste algo después');
    await user.keyboard('d b c a{Enter}');
    expect(onSolved).toHaveBeenCalledWith({ stars: 2, detail: '1 prueba fallida' });
    expect(screen.getByRole('heading', { name: 'Resuelto: se cumplen todas las metas' })).toHaveFocus();
    expect(box).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Probar' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('¡Resuelto! Se cumplen todas las metas, 1 prueba fallida.');
    expect(await axeViolations()).toEqual([]);
  });

  it('la política con el teclado: flechas entre las políticas, Tab al quantum y Enter; un quantum chico hace demasiados cambios', async () => {
    const { user, onSolved } = setup(byId('por-turnos'));
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.closest('label')?.textContent)).toEqual([
      'FIFO · por orden de llegada',
      'SJF · el más corto de los que llegaron, sin interrumpir',
      'SRTF · el que tiene menos por delante, interrumpiendo',
      'Round robin · turnos de un quantum',
    ]);
    const q = screen.getByRole('textbox', { name: 'Quantum (solo round robin)' });
    expect(q).toHaveAttribute('inputmode', 'numeric');

    // Round robin sin quantum no cuenta.
    radios[0].focus();
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('radio', { name: /^Round robin/ })).toBeChecked();
    await user.tab();
    expect(q).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Falta llenar: «Quantum (solo round robin)». Probar así no cuenta.');

    await user.keyboard('1{Enter}');
    expect(goals()).toEqual([
      '✓ Se cumpleNadie pasa más de 5 ms seguidos sin CPULo más largo: A pasa 2 ms seguidos sin CPU, de t = 1 a t = 3.',
      '✗ FallaA lo más 6 cambios de contextoHay 11.',
    ]);
    expect(await axeViolations()).toEqual([]);

    // FIFO: el editor pasa 9 ms sin CPU.
    await user.click(screen.getByRole('radio', { name: /^FIFO/ }));
    await user.click(probar());
    expect(goals()[0]).toBe('✗ FallaNadie pasa más de 5 ms seguidos sin CPUE pasa 9 ms seguidos sin CPU, de t = 1 a t = 10.');

    await fillPlanificador(user, byId('por-turnos'), { policy: 'rr', quantum: '3' });
    await user.keyboard('{Enter}');
    expect(onSolved).toHaveBeenCalledWith({ stars: 1, detail: '2 pruebas fallidas' });
  });

  it('con dos núcleos y plazos, la tabla dice quién termina tarde; a la primera son tres estrellas', async () => {
    const puzzle = byId('a-tiempo');
    const { user, onSolved } = setup(puzzle);
    await fillPlanificador(user, puzzle, { core1: 'A B', core2: 'C D E' });
    await user.click(probar());
    expect(goals()).toEqual(['✗ FallaNadie pasa su plazoB termina en t = 7 y su plazo es t = 6.']);
    expect(rows('Cada tramo')[0]).toEqual(['1', 'A', 't = 0', 't = 4']);
    expect(rows('Cómo le fue a cada proceso').find((r) => r[0] === 'B')?.map((c) => c?.replace(/\u00a0/g, ' '))).toEqual(['B', 't = 7', '3 ms', '6 ms', 't = 6, tarde']);
    expect(onSolved).not.toHaveBeenCalled();
  });

  it('lo escrito se muestra como texto, nunca como HTML, y la solución da tres estrellas a la primera', async () => {
    const puzzle = byId('el-que-menos-falta');
    const { user, onSolved } = setup(puzzle);
    const box = screen.getByRole('textbox', { name: 'El orden en la CPU' });
    await user.type(box, '<b>A</b>{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('«<b» no se lee: escribe una letra, sola o con sus ms, como A2. Probar así no cuenta.');
    expect(document.querySelector('.pl b')).toBeNull();
    await user.clear(box);
    await user.type(box, `${puzzle.solution.core1}{Enter}`);
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: 'a la primera' });
  });
});
