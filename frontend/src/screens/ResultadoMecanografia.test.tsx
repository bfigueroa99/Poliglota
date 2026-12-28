// @vitest-environment jsdom
// El resultado de un texto de mecanografía, tecla por tecla (issue #177): al terminar, el teclado de la pantalla pasa a
// mostrar cómo le fue a cada tecla en ese texto, y debajo lo dice en texto, con la consistencia del ritmo. Vale en un
// nivel y en la práctica libre. El reloj es falso (`performance.now`), así que los tiempos son exactos.

import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TypingExercise } from '../core/types';
import { axeViolations, renderApp, renderWithGame, seedProgress, typed } from '../test/utils';
import { Player } from './Player';

vi.mock('../ui/sound', () => ({ play: vi.fn() }));

let clock = 0;

beforeEach(() => {
  clock = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
});

afterEach(() => {
  vi.restoreAllMocks();
});

const filas: TypingExercise = {
  kind: 'typing',
  prompt: 'Escribe la fila base tres veces',
  explain: 'Los índices descansan en la f y la j.',
  text: 'asdf asdf asdf',
  targetWpm: 1,
};

/** Cada tecla con los ms que pasan antes de pulsarla. */
async function typeAt(user: ReturnType<typeof userEvent.setup>, keys: [string, number][]) {
  for (const [ch, wait] of keys) {
    act(() => {
      clock += wait;
    });
    await user.keyboard(typed(ch));
  }
}

const legend = () => within(screen.getByRole('figure', { name: 'Tus teclas en este texto' })).getAllByRole('listitem').map((li) => li.textContent);

describe('el resultado de un texto de mecanografía', () => {
  it('en un nivel, dice qué teclas se fallaron, cuáles fueron lentas y qué tan parejo fue el ritmo', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderWithGame(
      <Player
        spec={{
          mode: 'level',
          title: 'Fila base',
          color: '#3366cc',
          items: [{ exercise: filas, key: 'mecanografia/fila/0', trackId: 'mecanografia', levelId: 'fila', syntax: 'plain' }],
          hearts: 3,
          backHref: '#pista-mecanografia',
          backLabel: 'Volver al mapa',
          level: { trackId: 'mecanografia', levelId: 'fila', boss: false },
        }}
      />,
    );
    // Mientras se escribe, no hay resultado: el teclado dice qué tecla sigue.
    expect(screen.queryByRole('figure', { name: 'Tus teclas en este texto' })).not.toBeInTheDocument();

    // Una x donde tocaba la s; la segunda d llega tras un segundo; todo lo demás, cada 200 ms.
    await typeAt(user, [
      ['a', 0], ['x', 200], ['s', 200], ['d', 200], ['f', 200], [' ', 200],
      ['a', 200], ['s', 200], ['d', 1000], ['f', 200], [' ', 200],
      ['a', 200], ['s', 200], ['d', 200], ['f', 200],
    ]);

    // 12 tiempos: once de 200 ms y uno de 1000. Media 266,7, desviación 221,1: 1 − 0,83 ≈ 17 %. La d va en promedio a
    // 467 ms, más de 1,5 veces los 267 de las teclas del texto (con los dos espacios). Bien: a, f y el espacio.
    expect(legend()).toEqual([
      'Consistencia: 17 %. Qué tan parejo fue tu ritmo de una tecla a otra: 100 % es el mismo tiempo en todas.',
      'Con errores: s 1 vez.',
      'Lentas para tu ritmo en este texto: d 467 ms.',
      'Sin errores ni lentitud: las otras 3 teclas.',
      'Apagadas: las teclas que no salieron en este texto.',
    ]);
    expect(screen.getByText('Terminado. Consistencia 17 %. 1 tecla con errores.')).toHaveAttribute('role', 'status');
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('en la práctica libre, con un ritmo parejo y sin errores, lo dice así', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderApp('#practica');
    await user.click(screen.getByRole('tab', { name: 'Mecanografía' }));
    const panel = screen.getByRole('tabpanel', { name: 'Mecanografía' });
    const text = 'hola mundo, que tal todo.';
    await user.type(within(panel).getByRole('textbox', { name: 'Tu texto para escribir' }), text);
    await user.click(within(panel).getByRole('button', { name: 'Usar mi texto' }));
    await typeAt(user, [...text].map((ch): [string, number] => [ch, 300]));

    expect(legend()).toEqual([
      'Consistencia: 100 %. Qué tan parejo fue tu ritmo de una tecla a otra: 100 % es el mismo tiempo en todas.',
      'Todas sin errores y a buen ritmo.',
      'Apagadas: las teclas que no salieron en este texto.',
    ]);
    // El campo ya no apunta a la pista de qué tecla sigue, que se fue con el teclado.
    expect(within(panel).getByRole('textbox', { name: 'Escribe el texto' })).toHaveAccessibleDescription(`Texto a escribir: ${text}`);
    expect(await axeViolations()).toEqual([]);
  });

  it('un error en un espacio también sale en la lista, y el resultado se anuncia', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderApp('#practica');
    await user.click(screen.getByRole('tab', { name: 'Mecanografía' }));
    const panel = screen.getByRole('tabpanel', { name: 'Mecanografía' });
    await user.type(within(panel).getByRole('textbox', { name: 'Tu texto para escribir' }), 'ab cd');
    await user.click(within(panel).getByRole('button', { name: 'Usar mi texto' }));
    await typeAt(user, [['a', 100], ['b', 100], ['x', 100], [' ', 100], ['c', 100], ['d', 100]]);
    expect(legend()).toEqual([
      'Consistencia: sin medir. Hace falta un texto más largo para saber qué tan parejo fue tu ritmo.',
      'Con errores: Espacio 1 vez.',
      'Sin errores ni lentitud: las otras 4 teclas.',
      'Apagadas: las teclas que no salieron en este texto.',
    ]);
    expect(within(panel).getByText('Terminado. Consistencia sin medir. 1 tecla con errores.')).toHaveAttribute('role', 'status');
  });

  it('a, A y á son una sola tecla en la cuenta de la lista', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderApp('#practica');
    await user.click(screen.getByRole('tab', { name: 'Mecanografía' }));
    const panel = screen.getByRole('tabpanel', { name: 'Mecanografía' });
    await user.type(within(panel).getByRole('textbox', { name: 'Tu texto para escribir' }), 'aAb x');
    await user.click(within(panel).getByRole('button', { name: 'Usar mi texto' }));
    await typeAt(user, [['a', 100], ['A', 100], ['b', 100], ['z', 100], [' ', 100], ['x', 100]]);
    expect(legend()).toContain('Sin errores ni lentitud: las otras 3 teclas.');
  });

  it('en un texto corto no hay tiempos suficientes para la consistencia, y lo explica', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderApp('#practica');
    await user.click(screen.getByRole('tab', { name: 'Mecanografía' }));
    const panel = screen.getByRole('tabpanel', { name: 'Mecanografía' });
    await user.type(within(panel).getByRole('textbox', { name: 'Tu texto para escribir' }), 'hola');
    await user.click(within(panel).getByRole('button', { name: 'Usar mi texto' }));
    await typeAt(user, [...'hola'].map((ch): [string, number] => [ch, 300]));
    expect(legend()[0]).toBe('Consistencia: sin medir. Hace falta un texto más largo para saber qué tan parejo fue tu ritmo.');
  });
});
