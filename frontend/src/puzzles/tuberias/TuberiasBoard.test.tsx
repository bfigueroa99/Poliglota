// @vitest-environment jsdom
// El tablero de Tuberías jugado como lo juega alguien: con el teclado (Tab, Enter, Espacio y flechas), consultando
// por rol y nombre, y con axe sin faltas antes y después de resolver.

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axeViolations, renderWithGame } from '../../test/utils';
import type { PuzzleResult } from '../types';
import type { TuberiasPuzzle } from './model';
import { PUZZLES } from './puzzles';
import { TuberiasBoard } from './TuberiasBoard';

const puzzle = (id: string) => PUZZLES.find((p) => p.id === id)!;

/** Monta el tablero como lo mostraría la sección Puzzles: dentro de la página, bajo el título del puzzle. */
function play(p: TuberiasPuzzle) {
  const onSolved = vi.fn<(r: PuzzleResult) => void>();
  const user = userEvent.setup();
  renderWithGame(
    <main>
      <h1>Puzzles</h1>
      <h2>{p.title}</h2>
      <TuberiasBoard puzzle={p} onSolved={onSolved} />
    </main>,
  );
  return { user, onSolved };
}

/** Las opciones de un paso: ahí se buscan sus casillas y grupos, que pueden repetirse en otro paso. */
const options = (cmd: string, n: number) => within(screen.getByRole('group', { name: `Opciones de ${cmd} (paso ${n})` }));

/** Un comando o una tubería escrita en un `<code>` (se arma por palabras: no es un solo nodo de texto). */
const code = (text: string) => screen.getByText((_, el) => el?.tagName === 'CODE' && el.textContent === text);

const status = () => screen.getByText((_, el) => el?.getAttribute('role') === 'status' && el.classList.contains('tub-status'));

/** Lleva el foco a un control y aprieta teclas: el resto de la partida va con teclado, sin clics. */
async function press(user: ReturnType<typeof userEvent.setup>, el: HTMLElement, keys: string) {
  el.focus();
  await user.keyboard(keys);
}

describe('el tablero de Tuberías', () => {
  it('se arma la tubería con el teclado y se resuelve en el par: 3 estrellas, una sola vez', async () => {
    const { user, onSolved } = play(puzzle('paginas-perdidas'));
    expect(await axeViolations()).toEqual([]);
    expect(screen.getByText(/Alguien anduvo probando puertas/)).toBeInTheDocument();
    expect(screen.getByText('Par:')).toHaveTextContent('Par: 2 comandos');
    expect(status()).toHaveTextContent('Le sobran 11 líneas; la primera distinta es la línea 1.');

    // Tab: el objetivo y el archivo (se pueden desplazar con el teclado) y después la caja de herramientas.
    await user.tab();
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Agregar grep' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('heading', { name: 'Paso 1: grep GET' })).toHaveFocus();
    expect(screen.getByText('Agregaste grep como paso 1.')).toBeInTheDocument();

    // Subir y Bajar están apagados con un solo paso: el Tab va a Quitar, a las banderas y al patrón.
    await user.tab();
    expect(screen.getByRole('button', { name: 'Quitar grep (paso 1)' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('checkbox', { name: '-v las que no' })).toHaveFocus();
    await user.tab();
    await user.tab();
    expect(screen.getByRole('radio', { name: 'GET' })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: '404' })).toBeChecked();
    expect(screen.getByRole('heading', { name: 'Paso 1: grep 404' })).toBeInTheDocument();

    // La salida del paso, en un <pre>, con su cuenta de líneas.
    const step1 = screen.getByRole('figure', { name: /Salida del paso 1/ });
    expect(step1).toHaveTextContent('· 4 líneas');
    expect(step1.querySelector('pre')).toHaveTextContent('10.0.0.5 GET /favicon.ico 404');
    expect(status()).toHaveTextContent('Le sobran 3 líneas; la primera distinta es la línea 1.');

    await user.tab();
    expect(step1.querySelector('pre')).toHaveFocus();
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Agregar wc' })).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: 'En el par: 2 comandos' });
    expect(screen.getByRole('heading', { name: '¡Resuelto!' })).toHaveFocus();
    expect(status()).toHaveTextContent('¡La salida calza!');
    expect(screen.getByRole('img', { name: '3 de 3 estrellas' })).toBeInTheDocument();
    expect(code('cat access.log | grep 404 | wc -l').closest('pre')).toBeInTheDocument();
    const explained = screen.getByRole('heading', { name: 'Qué hizo cada comando' }).nextElementSibling as HTMLElement;
    expect(within(explained).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'cat access.log lee el archivo y lo pasa a la tubería.',
      'grep 404 deja solo las líneas donde aparece 404.',
      'wc -l cuenta las líneas.',
    ]);

    // Resuelto, la tubería queda fija: ni caja de herramientas ni opciones que cambien la salida.
    expect(screen.queryByRole('button', { name: 'Agregar grep' })).toBeNull();
    expect(screen.getByRole('checkbox', { name: '-v las que no' })).toBeDisabled();
    await press(user, screen.getByRole('checkbox', { name: '-v las que no' }), ' ');
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(await axeViolations()).toEqual([]);
  });

  it('se reordena con Subir y el foco sigue al paso movido; con un comando de más son 2 estrellas', async () => {
    const { user, onSolved } = play(puzzle('paginas-perdidas'));
    await press(user, screen.getByRole('button', { name: 'Agregar wc' }), '{Enter}');
    await press(user, screen.getByRole('button', { name: 'Agregar head' }), '{Enter}');
    await press(user, options('head', 2).getByRole('radio', { name: '3' }), '{ArrowRight}');
    expect(screen.getByRole('heading', { name: 'Paso 2: head -n 5' })).toBeInTheDocument();
    await press(user, screen.getByRole('button', { name: 'Agregar grep' }), '{Enter}');
    await press(user, screen.getByRole('radio', { name: 'GET' }), '{ArrowRight}');
    // wc | head | grep: grep busca 404 en «12», y no sale nada.
    expect(screen.getByRole('figure', { name: /Salida del paso 3/ })).toHaveTextContent('(no sale nada)');
    expect(status()).toHaveTextContent('La salida está vacía; el objetivo tiene 1 línea.');

    await press(user, screen.getByRole('button', { name: 'Subir grep (paso 3)' }), '{Enter}');
    expect(screen.getByRole('button', { name: 'Subir grep (paso 2)' })).toHaveFocus();
    expect(screen.getByText('grep quedó como paso 2.')).toBeInTheDocument();
    expect(onSolved).not.toHaveBeenCalled();

    await user.keyboard('{Enter}');
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(onSolved).toHaveBeenCalledWith({ stars: 2, detail: '3 comandos (par 2)' });
    expect(code('cat access.log | grep 404 | wc -l | head -n 5').closest('pre')).toBeInTheDocument();
    expect(screen.getByText('Se puede con 2 comandos:')).toHaveTextContent('Se puede con 2 comandos: cat access.log | grep 404 | wc -l');
  });

  it('con tres comandos de más es 1 estrella', async () => {
    const { user, onSolved } = play(puzzle('el-podio'));
    await press(user, screen.getByRole('button', { name: 'Agregar sort' }), '{Enter}');
    for (const n of [2, 3, 4]) {
      await press(user, screen.getByRole('button', { name: 'Agregar head' }), '{Enter}');
      await press(user, options('head', n).getByRole('radio', { name: '1' }), '{ArrowRight}');
    }
    await press(user, screen.getByRole('button', { name: 'Agregar tail' }), '{Enter}');
    await press(user, options('tail', 5).getByRole('radio', { name: '1' }), '{ArrowRight}');
    expect(screen.getByRole('heading', { name: 'Paso 5: tail -n 3' })).toBeInTheDocument();
    expect(status()).toHaveTextContent('Tiene 3 líneas, como el objetivo, pero no calzan 3; la primera distinta es la línea 1.');
    // -r y -n con Espacio: sort -rn | head -n 3 | head -n 3 | head -n 3 | tail -n 3.
    await press(user, screen.getByRole('checkbox', { name: '-n números' }), ' ');
    expect(onSolved).not.toHaveBeenCalled();
    await press(user, screen.getByRole('checkbox', { name: '-r al revés' }), ' ');
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(onSolved).toHaveBeenCalledWith({ stars: 1, detail: '5 comandos (par 2)' });
  });

  it('avisa cuando las líneas están pero en otro orden', async () => {
    const { user, onSolved } = play(puzzle('el-podio'));
    await press(user, screen.getByRole('button', { name: 'Agregar sort' }), '{Enter}');
    await press(user, screen.getByRole('checkbox', { name: '-n números' }), ' ');
    expect(screen.getByRole('heading', { name: 'Paso 1: sort -n' })).toBeInTheDocument();
    expect(screen.getByText(/ordena las líneas como números, de menor a mayor/)).toBeInTheDocument();
    await press(user, screen.getByRole('button', { name: 'Agregar tail' }), '{Enter}');
    await press(user, options('tail', 2).getByRole('radio', { name: '1' }), '{ArrowRight}');
    expect(status()).toHaveTextContent('Tiene las mismas líneas que el objetivo, pero en otro orden.');
    expect(onSolved).not.toHaveBeenCalled();
  });

  it('al quitar un paso, el foco pasa al vecino y, sin pasos, a la caja de herramientas', async () => {
    const { user } = play(puzzle('el-podio'));
    await press(user, screen.getByRole('button', { name: 'Agregar sort' }), '{Enter}');
    await press(user, screen.getByRole('button', { name: 'Agregar head' }), '{Enter}');
    await press(user, screen.getByRole('button', { name: 'Quitar sort (paso 1)' }), '{Enter}');
    expect(screen.getByRole('button', { name: 'Quitar head (paso 1)' })).toHaveFocus();
    expect(screen.getByText('Quitaste sort.')).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Agregar sort' })).toHaveFocus();
    expect(screen.queryByRole('heading', { name: /^Paso/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Vaciar la tubería' })).toBeDisabled();
  });

  it('al pasar a otro puzzle empieza de cero', async () => {
    const onSolved = vi.fn<(r: PuzzleResult) => void>();
    const user = userEvent.setup();
    // Sin proveedores alrededor: `rerender` cambia solo el puzzle y React reusa el mismo componente.
    const { rerender } = render(<TuberiasBoard puzzle={puzzle('el-podio')} onSolved={onSolved} />);
    await press(user, screen.getByRole('button', { name: 'Agregar sort' }), '{Enter}');
    expect(screen.getByRole('heading', { name: 'Paso 1: sort' })).toBeInTheDocument();
    rerender(<TuberiasBoard puzzle={puzzle('ciudades')} onSolved={onSolved} />);
    expect(screen.queryByRole('heading', { name: /^Paso/ })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Comienzo: cat clientes.csv' })).toBeInTheDocument();
  });

  it('Vaciar la tubería deja el archivo tal cual', async () => {
    const { user } = play(puzzle('ciudades'));
    await press(user, screen.getByRole('button', { name: 'Agregar cut' }), '{Enter}');
    await press(user, screen.getByRole('button', { name: 'Vaciar la tubería' }), '{Enter}');
    expect(screen.queryByRole('heading', { name: /^Paso/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Agregar cut' })).toHaveFocus();
    expect(status()).toHaveTextContent('Le sobran 4 líneas; la primera distinta es la línea 1.');
  });

  it('el difícil se arma con sus opciones (separador, tr, -rn) y la línea se copia', async () => {
    const { user, onSolved } = play(puzzle('lo-mas-pedido'));
    await press(user, screen.getByRole('button', { name: 'Agregar cut' }), '{Enter}');
    await press(user, options('cut', 1).getByRole('radio', { name: '1' }), '{ArrowRight}{ArrowRight}');
    expect(screen.getByRole('heading', { name: 'Paso 1: cut -d, -f3' })).toBeInTheDocument();
    await press(user, screen.getByRole('button', { name: 'Agregar tr' }), '{Enter}');
    expect(screen.getByRole('heading', { name: "Paso 2: tr ';' '\\n'" })).toBeInTheDocument();
    expect(screen.getByText(/cambia cada «;» por un salto de línea/)).toBeInTheDocument();
    await press(user, screen.getByRole('button', { name: 'Agregar sort' }), '{Enter}');
    await press(user, screen.getByRole('button', { name: 'Agregar uniq' }), '{Enter}');
    await press(user, screen.getByRole('checkbox', { name: '-c cuenta' }), ' ');
    await press(user, screen.getByRole('button', { name: 'Agregar sort' }), '{Enter}');
    await press(user, options('sort', 5).getByRole('checkbox', { name: '-r al revés' }), ' ');
    await press(user, options('sort', 5).getByRole('checkbox', { name: '-n números' }), ' ');
    expect(status()).toHaveTextContent('Le sobran 2 líneas; las 3 primeras calzan.');
    await press(user, screen.getByRole('button', { name: 'Agregar head' }), '{Enter}');
    await press(user, options('head', 6).getByRole('radio', { name: '1' }), '{ArrowRight}');

    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: 'En el par: 6 comandos' });
    const line = "cat pedidos.csv | cut -d, -f3 | tr ';' '\\n' | sort | uniq -c | sort -rn | head -n 3";
    expect(code(line).closest('pre')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copiar' }));
    expect(await navigator.clipboard.readText()).toBe(line);
    expect(screen.getByText('Tubería copiada al portapapeles.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });
});
