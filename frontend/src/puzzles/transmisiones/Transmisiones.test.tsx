// @vitest-environment jsdom
// Una Transmisión jugada como la juega alguien: leer la primera parte, ver la entrada, probar el programa con el
// ejemplo, correrlo con la entrada y usar lo que imprimió como respuesta, equivocarse, abrir la segunda parte y
// terminar; también el camino de «Otro lenguaje» (escribir la respuesta a mano) y volver a un día a medio resolver.
// Con un día hecho para la prueba, no uno del juego. En jsdom no hay workers: JavaScript corre en el mismo hilo. Con axe.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeViolations, renderWithGame } from '../../test/utils';
import { deviceSeed, inputFor } from './rules';
import { Transmisiones } from './Transmisiones';
import type { TransmisionDef } from './types';

const numbers = (input: string) => input.split('\n').map(Number);

const day: TransmisionDef = {
  id: 'dia-de-prueba',
  title: 'Día de prueba',
  difficulty: 1,
  day: 1,
  opensOn: '2026-12-01',
  part1: 'Suma las lecturas. Con el ejemplo, la respuesta es **6**.',
  part2: 'Ahora suma sus cuadrados. Con el ejemplo, **14**.',
  example: '1\n2\n3',
  exampleAnswers: [6, 14],
  generate: (rng) => Array.from({ length: 20 }, () => rng.int(1, 99)).join('\n'),
  solve1: (input) => numbers(input).reduce((a, b) => a + b, 0),
  solve2: (input) => numbers(input).reduce((a, b) => a + b * b, 0),
};

const SUM = "const n = INPUT.split('\\n').map(Number);\nconsole.log(n.reduce((a, b) => a + b, 0));";

function setup() {
  const onSolved = vi.fn();
  const user = userEvent.setup();
  const view = renderWithGame(
    <main>
      <Transmisiones puzzle={day} onSolved={onSolved} />
    </main>,
  );
  const input = inputFor(day, deviceSeed());
  return { onSolved, user, input, view };
}

const editor = () => screen.getByRole('textbox', { name: 'Tu programa · JavaScript' }) as HTMLTextAreaElement;
const answerBox = (part: 1 | 2) => screen.getByRole('textbox', { name: `Respuesta de la parte ${part}` });
const consoleText = () => screen.getByRole('region', { name: 'Consola' }).textContent ?? '';

async function write(user: ReturnType<typeof userEvent.setup>, code: string) {
  await user.clear(editor());
  await user.click(editor());
  await user.paste(code);
}

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('una Transmisión', () => {
  it('muestra la primera parte, la entrada con su tamaño y el editor; la segunda parte todavía no; pasa axe', async () => {
    const { input } = setup();
    expect(screen.getByText('Transmisión del 1 de diciembre · parte 1 de 2')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Parte 1' })).toHaveTextContent('Suma las lecturas.');
    expect(screen.queryByRole('region', { name: /Parte 2/ })).not.toBeInTheDocument();
    const panel = screen.getByRole('region', { name: 'Tu entrada' });
    expect(panel).toHaveTextContent('20 líneas, menos de 1 KB. Es única de este dispositivo');
    expect(within(panel).getByLabelText('Tu entrada completa')).toHaveTextContent(input.split('\n')[0]);
    expect(within(panel).getByRole('button', { name: 'Descargar entrada-01.txt' })).toBeInTheDocument();
    expect(editor().value).toContain('const lines = INPUT.split');
    expect(await axeViolations()).toEqual([]);
  });

  it('probar con el ejemplo dice si da la respuesta del enunciado', async () => {
    const { user } = setup();
    await write(user, 'console.log(5);');
    await user.click(screen.getByRole('button', { name: 'Probar con el ejemplo' }));
    const output = screen.getByRole('region', { name: 'Consola' });
    expect(await within(output).findByText('Con el ejemplo, tu programa da 5 y la respuesta del enunciado es 6.')).toBeInTheDocument();
    await write(user, SUM);
    await user.click(screen.getByRole('button', { name: 'Probar con el ejemplo' }));
    expect(await within(output).findByText(/^Con el ejemplo, tu programa da 6: es la respuesta del enunciado/)).toBeInTheDocument();
  });

  it('una respuesta equivocada se explica; lo impreso se usa como respuesta; las dos partes dan el puzzle', async () => {
    const { user, onSolved, input } = setup();
    await user.type(answerBox(1), '1');
    await user.click(screen.getByRole('button', { name: 'Enviar respuesta' }));
    expect(screen.getByRole('alert')).toHaveTextContent('«1» no es la respuesta. Prueba tu programa con el ejemplo: con él, la respuesta de esta parte es 6.');
    expect(screen.getByText(/parte 1 de 2 · 1 respuesta equivocada/)).toBeInTheDocument();

    await write(user, SUM);
    await user.click(screen.getByRole('button', { name: 'Ejecutar con mi entrada' }));
    const sum = String(day.solve1(input));
    await user.click(await screen.findByRole('button', { name: `Usar «${sum}» como respuesta` }));
    expect(answerBox(1)).toHaveValue(sum);
    expect(answerBox(1)).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Enviar respuesta' }));

    // La segunda parte se abre sobre la misma entrada; la primera queda con su respuesta.
    expect(screen.getByRole('region', { name: 'Parte 1 Resuelta' })).toHaveTextContent(`Tu respuesta: ${sum}`);
    expect(screen.getByRole('region', { name: 'Parte 2' })).toHaveTextContent('Ahora suma sus cuadrados.');
    expect(screen.getAllByRole('status').some((s) => s.textContent === '¡Primera parte resuelta! Se abrió la segunda, sobre la misma entrada.')).toBe(true);
    expect(onSolved).not.toHaveBeenCalled();

    await user.type(answerBox(2), String(day.solve2(input)));
    await user.keyboard('{Enter}');
    expect(onSolved).toHaveBeenCalledWith({ stars: 2, detail: 'con 1 respuesta equivocada' });
    expect(screen.getByText('Transmisión del 1 de diciembre · las dos partes resueltas · 1 respuesta equivocada')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /Respuesta/ })).not.toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('con «Otro lenguaje» no hay editor: se copia la entrada y se escribe la respuesta (con separadores, si se quiere)', async () => {
    const { user, onSolved, input } = setup();
    await user.click(screen.getByRole('radio', { name: 'Otro lenguaje' }));
    expect(screen.queryByRole('textbox', { name: /Tu programa/ })).not.toBeInTheDocument();
    expect(screen.getByText(/córrela con tu programa en el lenguaje que quieras/)).toBeInTheDocument();
    await user.type(answerBox(1), ` ${day.solve1(input)} {Enter}`);
    const squares = String(day.solve2(input)).replace(/\B(?=(\d{3})+$)/g, ' ');
    await user.type(answerBox(2), `${squares}{Enter}`);
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: 'sin respuestas equivocadas' });
  });

  it('un día a medio resolver vuelve con la segunda parte abierta', async () => {
    const { user, input, view } = setup();
    await user.type(answerBox(1), `${day.solve1(input)}{Enter}`);
    view.unmount();
    setup();
    expect(screen.getByText('Transmisión del 1 de diciembre · parte 2 de 2')).toBeInTheDocument();
    expect(answerBox(2)).toBeInTheDocument();
  });

  it('un programa que no imprime nada, o que falla, lo dice en la consola', async () => {
    const { user } = setup();
    await write(user, 'const x = 1;');
    await user.click(screen.getByRole('button', { name: 'Ejecutar con mi entrada' }));
    const output = screen.getByRole('region', { name: 'Consola' });
    expect(await within(output).findByText('Tu programa no imprimió nada: imprime la respuesta al final.')).toBeInTheDocument();
    await write(user, 'console.log("a");\nnull.x;');
    await user.click(screen.getByRole('button', { name: 'Ejecutar con mi entrada' }));
    await within(output).findByText(/^Línea 2: TypeError/);
    expect(consoleText()).toContain('a');
    expect(screen.queryByRole('button', { name: /como respuesta/ })).not.toBeInTheDocument();
  });
});
