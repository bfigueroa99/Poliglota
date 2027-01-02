// @vitest-environment jsdom
// Un puzzle de Subredes jugado como lo juega alguien: leer las metas y la tabla de cada equipo, llenar los campos con el
// teclado, probar con algo vacío (no cuenta), probar una configuración que falla y leer por qué falla cada meta, y
// resolverlo. Las estrellas bajan con cada prueba fallida. Lo que escribe el jugador queda como texto. Con axe.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axeViolations, renderWithGame } from '../../test/utils';
import { fillNet } from '../../test/subredes';
import { SUBREDES } from './puzzles';
import { Subredes } from './Subredes';

const byId = (id: string) => SUBREDES.find((p) => p.id === id)!;

function setup(puzzle = byId('la-mascara-que-falta')) {
  const onSolved = vi.fn();
  const user = userEvent.setup();
  renderWithGame(
    <main>
      <Subredes puzzle={puzzle} onSolved={onSolved} />
    </main>,
  );
  return { onSolved, user, puzzle };
}

const goals = () => within(screen.getByRole('region', { name: /^Metas/ })).getAllByRole('listitem').map((li) => li.textContent);
const probar = () => screen.getByRole('button', { name: 'Probar' });

describe('un puzzle de Subredes', () => {
  it('muestra las metas sin probar, la red dibujada y una tabla por equipo con los campos que faltan; pasa axe', async () => {
    setup();
    expect(goals()).toEqual(['○ Sin probarA y B se hablan', '○ Sin probarA C no le llega nada de A']);
    expect(screen.getByRole('img', { name: 'La red dibujada: lo mismo que dice la configuración de abajo' })).toHaveTextContent('A10.0.0.5 ?');
    expect(screen.getAllByRole('table').map((t) => t.querySelector('caption')?.textContent)).toEqual(['A · PC', 'B · PC', 'C · PC']);
    const a = screen.getByRole('table', { name: 'A · PC' });
    expect(within(a).getByRole('rowheader', { name: 'IP en eth0' }).closest('tr')).toHaveTextContent('10.0.0.5');
    expect(within(a).getByRole('textbox', { name: 'Máscara en eth0 de A' })).toHaveValue('');
    expect(within(screen.getByRole('table', { name: 'C · PC' })).getByRole('row', { name: /Máscara en eth0/ })).toHaveTextContent('255.255.255.192');
    // Solo el campo que falta se escribe.
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    expect(await axeViolations()).toEqual([]);
  });

  it('probar con el campo vacío no cuenta; una máscara que mete a C falla, dice por qué y quita una estrella', async () => {
    const { user, onSolved } = setup();
    await user.click(probar());
    expect(screen.getByRole('alert')).toHaveTextContent('Falta llenar: «Máscara en eth0 de A». Probar así no cuenta.');
    expect(goals()[0]).toContain('○ Sin probar');

    // Con el teclado: desde Probar, Mayúsculas+Tab vuelve al campo; la máscara demasiado corta y Enter.
    const box = screen.getByRole('textbox', { name: 'Máscara en eth0 de A' });
    expect(probar()).toHaveFocus();
    await user.tab({ shift: true });
    expect(box).toHaveFocus();
    await user.keyboard('/25{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Se cumplen 1 de 2 metas: cada una dice arriba por qué falla.');
    expect(goals()).toEqual([
      '✓ Se cumpleA y B se hablanEl paquete llega y la respuesta vuelve.',
      '✗ FallaA C no le llega nada de ALe llega: A → C.',
    ]);
    expect(screen.getByRole('heading', { name: /Metas/ })).toHaveTextContent('en la última prueba se cumplen 1 de 2');
    expect(screen.getByText(/1 prueba fallida\./)).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    // Algo que no se lee lo dice al lado mientras se escribe, y al probar dice qué se escribe.
    await user.clear(box);
    await user.type(box, '255.255.0.255');
    expect(box).toHaveAccessibleDescription('Así no se lee: Probar dice por qué.');
    expect(screen.getByRole('heading', { name: /Metas/ })).toHaveTextContent('cambiaste algo después');
    await user.keyboard('{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('255.255.0.255 no es una máscara: escríbela como /20, 20 o 255.255.240.0.');

    await user.clear(box);
    await user.type(box, '255.255.255.192{Enter}');
    expect(onSolved).toHaveBeenCalledWith({ stars: 1, detail: '2 pruebas fallidas' });
    expect(screen.getByRole('heading', { name: 'Resuelto: se cumplen todas las metas' })).toHaveFocus();
    expect(box).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Probar' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('¡Resuelto! Se cumplen todas las metas, 2 pruebas fallidas.');
    expect(await axeViolations()).toEqual([]);
  });

  it('con rutas: una ruta demasiado ancha deja que internet le llegue al laboratorio; la solución da 3 estrellas a la primera', async () => {
    const puzzle = byId('salida-a-internet');
    const { user, onSolved } = setup(puzzle);
    await fillNet(user, puzzle, { ...puzzle.solution, 'R1.route1.dest': '10.0.0.0/16' });
    await user.click(probar());
    expect(goals()[2]).toBe('✗ FallaA L no le llega nada de InternetLe llega: Internet → R1 → R2 → L.');
    expect(onSolved).not.toHaveBeenCalled();

    // Otro intento, ya con la solución: una prueba fallida, dos estrellas.
    await fillNet(user, puzzle, puzzle.solution);
    await user.click(probar());
    expect(onSolved).toHaveBeenCalledWith({ stars: 2, detail: '1 prueba fallida' });
    expect(within(screen.getByRole('region', { name: 'Resuelto: se cumplen todas las metas' })).getByText(/Siguiente salto de la ruta 2 de R1/)).toHaveTextContent('10.0.0.2');
  });

  it('a la primera son tres estrellas, y lo escrito se muestra como texto, nunca como HTML', async () => {
    const puzzle = byId('dos-en-un-switch');
    const { user, onSolved } = setup(puzzle);
    const box = screen.getByRole('textbox', { name: 'IP en eth0 de B' });
    await user.type(box, '<b>hola</b>');
    expect(screen.getByRole('img', { name: /La red dibujada/ })).toHaveTextContent('<b>hola</b>');
    expect(document.querySelector('.sub b')).toBeNull();
    await user.clear(box);
    await user.type(box, `${puzzle.solution['B.eth0.ip']}{Enter}`);
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: 'a la primera' });
  });
});
