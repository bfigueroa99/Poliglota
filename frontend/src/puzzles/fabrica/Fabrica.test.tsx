// @vitest-environment jsdom
// La Fábrica jugada como la juega alguien: escribir el programa que la arma, correrlo, ver la fábrica producir paso
// a paso, leer en la consola lo que no se pudo construir y por qué, y el camino de «Otro lenguaje» (el puente y el
// código de la fábrica). En jsdom no hay workers: JavaScript y TypeScript corren en el mismo hilo, con la misma
// función que usa el worker. Con axe.

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeViolations, renderWithGame } from '../../test/utils';
import { Fabrica } from './Fabrica';
import { encodeLayout } from './layout';
import { FABRICA, type FabricaDef } from './puzzles';

const first = FABRICA[0];
const SEVEN_BELTS = encodeLayout(first.id, [1, 2, 3, 4, 5, 6, 7].map((x) => ({ kind: 'belt' as const, x, y: 0, dir: 'east' as const })));

function setup(puzzle: FabricaDef = first) {
  const onSolved = vi.fn();
  const user = userEvent.setup();
  // En la app va dentro del <main> de la pantalla del puzzle (PuzzlePlay.tsx).
  renderWithGame(
    <main>
      <Fabrica puzzle={puzzle} onSolved={onSolved} />
    </main>,
  );
  return { onSolved, user };
}

const editor = (lang = 'JavaScript') => screen.getByRole('textbox', { name: `Tu programa · ${lang}` });
const consoleText = () => within(screen.getByRole('region', { name: 'Consola' })).getByText((_, el) => el?.tagName === 'PRE').textContent ?? '';

async function write(user: ReturnType<typeof userEvent.setup>, code: string, lang?: string) {
  const box = editor(lang);
  await user.clear(box);
  await user.click(box);
  await user.paste(code);
}

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('la Fábrica', () => {
  it('muestra la historia, el pedido, la cubierta en palabras y el programa inicial; pasa axe', async () => {
    setup();
    expect(screen.getByText(first.story)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'El puzzle' })).toHaveTextContent('Pedido 5 minerales en 25 tics');
    expect(screen.getByRole('img', { name: 'Cubierta de 9 por 1, 0 cintas y 0 máquinas, 0 en camino, llegaron 0 de 5 minerales, tic 0 de 25.' })).toBeInTheDocument();
    expect((editor() as HTMLTextAreaElement).value).toContain('Primera cinta · Pedido: 5 minerales en 25 tics · Par: costo 7');
    expect(await axeViolations()).toEqual([]);
  });

  it('arma la fábrica, la corre al instante y avisa las estrellas', async () => {
    const { user, onSolved } = setup();
    await write(user, first.solution);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Velocidad' }), 'Al instante');
    await user.click(screen.getByRole('button', { name: 'Ejecutar' }));
    await waitFor(() => expect(onSolved).toHaveBeenCalledTimes(1));
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: expect.stringMatching(/^costo 7 \(par 7\), en \d+ tics$/) });
    expect(consoleText()).toContain('Tu fábrica cuesta 7 (par 7). A producir.');
    expect(screen.getByRole('status')).toHaveTextContent(/¡Pedido cumplido en el tic \d+! Tu fábrica cuesta 7 \(par 7\)\. 3 de 3 estrellas\./);
  });

  it('se puede pausar y avanzar de a un tic', async () => {
    const { user, onSolved } = setup();
    await write(user, first.solution);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Velocidad' }), 'Lenta');
    await user.click(screen.getByRole('button', { name: 'Ejecutar' }));
    await user.click(await screen.findByRole('button', { name: 'Pausa' }));
    const time = screen.getByRole('progressbar', { name: 'Tiempo que pasó' });
    const before = Number(time.getAttribute('aria-valuenow'));
    await user.click(screen.getByRole('button', { name: 'Un paso' }));
    expect(time).toHaveAttribute('aria-valuenow', String(before + 1));
    expect(onSolved).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Al final' }));
    expect(onSolved).toHaveBeenCalled();
  });

  it('cuenta en la consola lo que no se pudo construir y por qué, y el error del programa', async () => {
    const { user, onSolved } = setup();
    await write(user, "place('belt', 0, 0, 'east');\nplace('belt', 30, 0, 'east');\nplace('horno', 2, 0, 'east');");
    await user.selectOptions(screen.getByRole('combobox', { name: 'Velocidad' }), 'Al instante');
    await user.click(screen.getByRole('button', { name: 'Ejecutar' }));
    await waitFor(() => expect(consoleText()).toContain('Se acabó el tiempo'));
    const text = consoleText();
    expect(text).toContain('Línea 3: place: no conozco el edificio "horno". Usa "belt", "smelter", "press" o "mixer".');
    expect(text).toContain('place belt 0 0 east: la casilla (0, 0) ya está ocupada.');
    expect(text).toContain('place belt 30 0 east: (30, 0) está fuera de la cubierta.');
    expect(text).toContain('Se acabó el tiempo: llegaron 0 de 5 minerales. Las fuentes perdieron 13 piezas.');
    expect(onSolved).not.toHaveBeenCalled();
    expect(await axeViolations()).toEqual([]);
  });

  it('cada lenguaje guarda su borrador, aparte del Invernadero', async () => {
    const { user } = setup();
    await write(user, '// mi fábrica');
    await user.click(screen.getByRole('radio', { name: 'Python' }));
    expect((editor('Python') as HTMLTextAreaElement).value).toContain('place("belt", 1, 0, "east")');
    await user.click(screen.getByRole('radio', { name: 'JavaScript' }));
    expect(editor()).toHaveValue('// mi fábrica');
    expect(window.localStorage.getItem(`poliglota.fabrica.${first.id}.javascript`)).toBe('// mi fábrica');
  });
});

describe('otro lenguaje', () => {
  it('explica el puente, da el iniciador y el comando, y pasa axe', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('radio', { name: 'Otro lenguaje' }));
    const panel = screen.getByRole('region', { name: 'Cualquier lenguaje, en tu computador' });
    expect(within(panel).getByRole('link', { name: 'Descargar fabrica.mjs' })).toHaveAttribute('href', 'fabrica.mjs');
    expect(panel).toHaveTextContent('node fabrica.mjs primera-cinta -- python3 fabrica.py');
    await user.selectOptions(within(panel).getByRole('combobox', { name: /Toma un iniciador/ }), 'C');
    expect(panel).toHaveTextContent('cc -O2 -o fabrica fabrica.c');
    expect(await axeViolations()).toEqual([]);
  });

  it('arma la fábrica de un código del puente y la cuenta como resuelta', async () => {
    const { user, onSolved } = setup();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Velocidad' }), 'Al instante');
    await user.click(screen.getByRole('radio', { name: 'Otro lenguaje' }));
    await user.click(screen.getByRole('textbox', { name: /Pega el código/ }));
    await user.paste(SEVEN_BELTS.replace(/;/g, ';\n'));
    await user.click(screen.getByRole('button', { name: 'Reproducir' }));
    await waitFor(() => expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: expect.stringContaining('costo 7 (par 7)') }));
  });

  it('rechaza un código de otro puzzle, del Invernadero o imposible, y dice por qué', async () => {
    const { user, onSolved } = setup();
    await user.click(screen.getByRole('radio', { name: 'Otro lenguaje' }));
    const box = screen.getByRole('textbox', { name: /Pega el código/ });
    const tryCode = async (code: string) => {
      await user.clear(box);
      await user.click(box);
      await user.paste(code);
      await user.click(screen.getByRole('button', { name: 'Reproducir' }));
      return screen.getByRole('alert').textContent;
    };
    expect(await tryCode('fab1.aleacion.1.b1,0e')).toBe('Ese código es del puzzle «aleacion», no de este («primera-cinta»).');
    expect(await tryCode('inv1.primera-fila.1.H')).toContain('no parece un código de la Fábrica');
    expect(await tryCode('fab1.primera-cinta.1.b0,0e')).toContain('el edificio de (0, 0) no se puede poner ahí');
    expect(onSolved).not.toHaveBeenCalled();
  });
});
