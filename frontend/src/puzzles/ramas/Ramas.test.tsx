// @vitest-environment jsdom
// Un reto de Ramas jugado como lo juega alguien: leer los dos grafos, escribir comandos (también mal), mirar lo que dice
// Git, deshacer, y resolverlo. Solo con el teclado y con axe.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axeViolations, renderWithGame } from '../../test/utils';
import { PUZZLES } from './puzzles';
import { Ramas } from './Ramas';

function setup(id: string) {
  const onSolved = vi.fn();
  const user = userEvent.setup();
  renderWithGame(
    <main>
      <Ramas puzzle={PUZZLES.find((p) => p.id === id)!} onSolved={onSolved} />
    </main>,
  );
  const input = screen.getByRole('textbox', { name: 'Tu comando' });
  const git = (line: string) => user.type(input, `${line}{Enter}`);
  return { onSolved, user, input, git };
}

const commits = (name: string) => within(screen.getByRole('group', { name })).getAllByRole('listitem').map((li) => li.querySelector('.sr-only')!.textContent);
const mine = () => commits('El grafo de tu repositorio');
const status = () => screen.getByRole('status');

describe('Ramas de Git', () => {
  it('los grafos se leen en palabras, y se resuelve escribiendo: tres estrellas con los comandos justos', async () => {
    const { onSolved, git, input } = setup('una-sola-linea');
    expect(mine()).toEqual([
      'c5, encima de c2. Lo apunta la rama main.',
      'c4, encima de c3. Lo apunta la rama sonda. HEAD está en sonda.',
      'c3, encima de c2.',
      'c2, encima de c1.',
      'c1, el primer commit.',
    ]);
    expect(screen.getByText('Se puede con 3 comandos.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
    await git('git rebase main');
    expect(mine().slice(0, 2)).toEqual(["c4', copia de c4, encima de c3'. Lo apunta la rama sonda. HEAD está en sonda.", "c3', copia de c3, encima de c5."]);
    expect(mine()).toContain('c4, encima de c3. Quedó sin rama.');
    expect(status()).toHaveTextContent("«sonda» ahora sale de c5, con las copias c3', c4'.");
    await git('git switch main');
    expect(onSolved).not.toHaveBeenCalled();
    await git('git merge sonda');
    expect(onSolved).toHaveBeenCalledExactlyOnceWith({ stars: 3, detail: 'En el par: 3 comandos' });
    expect(status()).toHaveTextContent('¡Es el grafo que se pedía!');
    expect(screen.getByRole('heading', { level: 3, name: 'Lo que hizo Git' })).toBeInTheDocument();
    // El foco no se pierde, y ya no se ejecuta nada más.
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('readonly');
    expect(await axeViolations()).toEqual([]);
  });

  it('un comando mal escrito lo dice, no cuenta ni cambia nada, y se puede corregir', async () => {
    const { git, input, user } = setup('primera-rama');
    const before = mine();
    await git('git swich radar');
    expect(status()).toHaveTextContent(/«git swich» no existe o no está en este puzzle/);
    expect(input).toHaveValue('git swich radar');
    expect(mine()).toEqual(before);
    expect(screen.getByText('Se puede con 2 comandos.')).toBeInTheDocument();
    await user.clear(input);
    await git('git switch radar');
    expect(status()).toHaveTextContent('No existe «radar»');
    expect(await axeViolations()).toEqual([]);
  });

  it('el mensaje del commit va entre comillas, como en Git', async () => {
    const { git, onSolved } = setup('primera-rama');
    await git('git switch -c radar');
    await git('git commit -m "radar nuevo"');
    expect(onSolved).toHaveBeenCalledExactlyOnceWith({ stars: 3, detail: 'En el par: 2 comandos' });
  });

  it('las ramas calzan pero HEAD no: dice dónde falta', async () => {
    const { git, onSolved } = setup('avance-rapido');
    await git('git switch arreglo');
    await git('git switch -c otra');
    await git('git branch -D main');
    await git('git branch main');
    await git('git switch arreglo');
    await git('git branch -d otra');
    expect(status()).toHaveTextContent('Las ramas ya calzan; falta que HEAD quede en main.');
    await git('git switch main');
    expect(onSolved).toHaveBeenCalledExactlyOnceWith({ stars: 1, detail: '7 comandos (par 1)' });
  });

  it('Deshacer quita el último y su cuenta; volver al comienzo limpia todo; ↑ trae lo escrito', async () => {
    const { git, input, user } = setup('dos-caminos');
    const before = mine();
    await git('git commit');
    await git('git merge main');
    expect(screen.getByText('Llevas 2 comandos; se puede con 3.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(screen.getByText('Llevas 1 comando; se puede con 3.')).toBeInTheDocument();
    expect(mine()).toHaveLength(before.length + 1);
    expect(input).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(input).toHaveValue('git merge main');
    await user.keyboard('{ArrowUp}');
    expect(input).toHaveValue('git commit');
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(input).toHaveValue('');
    // Tras un error la línea sigue en el campo: ↑ trae la de antes, no la misma.
    await git('git marge main');
    await user.keyboard('{ArrowUp}');
    expect(input).toHaveValue('git merge main');
    await user.click(screen.getByRole('button', { name: 'Volver al comienzo' }));
    expect(mine()).toEqual(before);
    expect(screen.queryByRole('list', { name: 'Lo que ya escribiste' })).toBeNull();
  });
});
