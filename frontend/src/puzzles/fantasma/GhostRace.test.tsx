// @vitest-environment jsdom
// La carrera contra el fantasma, jugada con teclas de verdad. El tiempo es falso: `performance.now` devuelve un reloj
// que la prueba mueve, y los ticks del fantasma (setInterval) corren solo cuando la prueba hace pasar el tiempo.

import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axeViolations, renderWithGame, typed } from '../../test/utils';
import { GhostRace } from './GhostRace';
import { GHOST_PUZZLES, type GhostPuzzle } from './puzzles';
import { loadGhost } from './storage';

/** Diez caracteres; el rival, a 25 PPM, escribe uno cada 480 ms y llega a los 4,8 s. */
const corto: GhostPuzzle = { id: 'prueba', title: 'Prueba', difficulty: 1, rivalWpm: 25, text: 'hola ñandú' };

let clock = 0;

beforeEach(() => {
  clock = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Pasa el tiempo: el reloj de la carrera y los ticks que mueven al fantasma. */
function wait(ms: number) {
  act(() => {
    clock += ms;
    vi.advanceTimersByTime(ms);
  });
}

/** Escribe `text` sin errores, una tecla cada `every` ms. */
async function race(user: ReturnType<typeof userEvent.setup>, text: string, every: number) {
  for (const ch of text) {
    await user.keyboard(typed(ch));
    wait(every);
  }
}

function setup(puzzle: GhostPuzzle = corto) {
  const user = userEvent.setup();
  const onSolved = vi.fn();
  // Dentro de un <main>, como en la sección de puzzles: axe pide que todo esté en una región.
  renderWithGame(
    <main>
      <GhostRace puzzle={puzzle} onSolved={onSolved} />
    </main>,
  );
  return { user, onSolved };
}

const status = () => screen.getByRole('status');

describe('la carrera contra el fantasma', () => {
  it('una carrera completa le gana a un fantasma lento: lo dice, guarda la carrera y llama a onSolved una vez por la carrera', async () => {
    const { user, onSolved } = setup();
    expect(screen.getByText(/Primera carrera: el fantasma corre a/)).toHaveTextContent('25 PPM');
    const input = screen.getByRole('textbox', { name: 'Escribe el texto' });
    expect(input).toHaveFocus();
    expect(input).toHaveAccessibleDescription(/Texto a escribir: hola ñandú/);
    expect(screen.getByText('El fantasma larga con tu primera tecla.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    // Una tecla cada 150 ms: 1,35 s contra los 4,8 s del rival.
    await race(user, corto.text, 150);

    expect(screen.getByRole('heading', { name: '¡Le ganaste al fantasma por 3,5 s!' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '3 de 3 estrellas' })).toBeInTheDocument();
    expect(screen.getByText('Tu primera marca en este texto: desde ahora, el fantasma es esta carrera.')).toBeInTheDocument();
    expect(status()).toHaveTextContent(
      '¡Le ganaste al fantasma por 3,5 s! 89 PPM y 100 % de precisión: 3 de 3 estrellas. Consistencia sin medir. Sin teclas con errores.',
    );
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: '89 PPM y 100 %: le ganaste al fantasma por 3,5 s' });
    expect(loadGhost('prueba', corto.text.length)).toEqual([0, 150, 300, 450, 600, 750, 900, 1050, 1200, 1350]);

    // Después de la meta, las teclas no hacen nada.
    await user.keyboard('xyz');
    wait(1000);
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(await axeViolations()).toEqual([]);
  });

  it('una tecla equivocada no avanza, se anuncia y baja la precisión', async () => {
    const { user } = setup();
    await user.keyboard('x');
    expect(status()).toHaveTextContent('Error: la tecla es «h»');
    expect(screen.getByText('0 %')).toBeInTheDocument();
    await user.keyboard('h');
    expect(screen.getByText('50 %')).toBeInTheDocument();
  });

  it('el fantasma avanza con el reloj y se ve quién va adelante', async () => {
    const { user } = setup();
    await race(user, 'hol', 100);
    // Van 0,3 s: el rival todavía no escribe su primer carácter.
    expect(screen.getByText('Vas 3 caracteres adelante del fantasma')).toBeInTheDocument();
    wait(1700);
    // A los 2 s, el rival lleva 4 (uno cada 480 ms).
    expect(screen.getByText('El fantasma va 1 carácter adelante')).toBeInTheDocument();
    await user.keyboard('a');
    expect(screen.getByText('Vas parejo con el fantasma')).toBeInTheDocument();
    // Llega a los 4,8 s y lo avisa una vez; se puede terminar igual.
    wait(3000);
    expect(screen.getByText('El fantasma ya llegó: termina igual, todavía hay estrellas.')).toBeInTheDocument();
    expect(status()).toHaveTextContent('El fantasma llegó a la meta. Termina igual: todavía hay estrellas.');
  });

  it('la ventaja se anuncia cada tanto, no en cada tecla', async () => {
    const haiku = GHOST_PUZZLES[0];
    const { user } = setup(haiku);
    // 15 teclas en 1,5 s: ninguna se anuncia.
    await race(user, haiku.text.slice(0, 15), 100);
    expect(status()).toBeEmptyDOMElement();
    // A los 5 s de carrera, sí: 15 contra los 10 del rival (uno cada 480 ms).
    wait(3500);
    expect(status()).toHaveTextContent('Vas 5 caracteres adelante del fantasma');
    // Y no otra vez hasta pasados otros 5 s.
    await race(user, haiku.text.slice(15, 20), 100);
    expect(status()).toHaveTextContent('Vas 5 caracteres adelante del fantasma');
    // A los 10,5 s: 20 contra 21.
    wait(5000);
    expect(status()).toHaveTextContent('El fantasma va 1 carácter adelante');
  });

  it('perder por poco da dos estrellas; por mucho, una', async () => {
    const { user, onSolved } = setup();
    // 9 × 560 = 5,04 s contra 4,8: pierde por 0,24 s, menos de un 10 % de su tiempo.
    await race(user, corto.text, 560);
    expect(screen.getByRole('heading', { name: 'El fantasma te ganó por 0,2 s' })).toBeInTheDocument();
    expect(screen.getByText('Dos estrellas: perdiste por poco (a menos de un 10 % de su tiempo).')).toBeInTheDocument();
    expect(onSolved).toHaveBeenCalledWith({ stars: 2, detail: '24 PPM y 100 %: el fantasma ganó por 0,2 s' });
  });

  it('sin almacenamiento se juega igual, y la revancha vuelve a ser contra el rival', async () => {
    const fail = () => {
      throw new Error('bloqueado');
    };
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail, removeItem: fail, clear: fail });
    const { user, onSolved } = setup();
    await race(user, corto.text, 150);
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Esta carrera no quedó guardada en el navegador: la revancha es contra el mismo rival.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Revancha' }));
    expect(screen.getByText(/Primera carrera: el fantasma corre a/)).toHaveTextContent('25 PPM');
  });

  it('la revancha usa el fantasma guardado, y solo lo cambia si mejoras', async () => {
    const { user, onSolved } = setup();
    await race(user, corto.text, 150);
    expect(onSolved).toHaveBeenCalledTimes(1);

    // Con el teclado: Tab hasta «Revancha» y Enter.
    await user.tab();
    expect(screen.getByRole('button', { name: 'Revancha' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('textbox', { name: 'Escribe el texto' })).toHaveFocus();
    expect(screen.getByText(/El fantasma es tu mejor carrera/)).toHaveTextContent('El fantasma es tu mejor carrera: 89 PPM, 1,4 s.');
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();

    // Más lento que la vez anterior (2,7 s contra 1,35): el fantasma gana y sigue siendo el mismo.
    await race(user, corto.text, 300);
    expect(screen.getByRole('heading', { name: 'El fantasma te ganó por 1,4 s' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '1 de 3 estrellas' })).toBeInTheDocument();
    expect(screen.getByText('Tu récord sigue en 1,4 s: la revancha es contra él.')).toBeInTheDocument();
    expect(loadGhost('prueba', corto.text.length)).toEqual([0, 150, 300, 450, 600, 750, 900, 1050, 1200, 1350]);
    // Cada carrera terminada avisa con su resultado, también una revancha que sale peor: la sección decide.
    expect(onSolved).toHaveBeenCalledTimes(2);
    expect(onSolved).toHaveBeenLastCalledWith({ stars: 1, detail: '44 PPM y 100 %: el fantasma ganó por 1,4 s' });

    // Por un pelo: 1,395 s contra 1,35 (a menos de un 10 %).
    await user.click(screen.getByRole('button', { name: 'Revancha' }));
    await race(user, corto.text, 155);
    expect(screen.getByRole('heading', { name: 'El fantasma te ganó por menos de una décima' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '2 de 3 estrellas' })).toBeInTheDocument();
    expect(onSolved).toHaveBeenCalledTimes(3);

    // Más rápido: le gana a su propio fantasma, que pasa a ser esta carrera.
    await user.click(screen.getByRole('button', { name: 'Revancha' }));
    await race(user, corto.text, 120);
    expect(screen.getByRole('heading', { name: '¡Le ganaste al fantasma por 0,3 s!' })).toBeInTheDocument();
    expect(screen.getByText('Mejoraste tu tiempo: esta carrera es el nuevo fantasma.')).toBeInTheDocument();
    expect(loadGhost('prueba', corto.text.length)).toEqual([0, 120, 240, 360, 480, 600, 720, 840, 960, 1080]);
    expect(onSolved).toHaveBeenCalledTimes(4);
    expect(await axeViolations()).toEqual([]);
  });

  it('una revancha que sube las estrellas avisa otra vez, una sola vez por carrera', async () => {
    const { user, onSolved } = setup();
    // Primera carrera, perdida por mucho contra el rival (9 × 900 = 8,1 s contra 4,8): una estrella.
    await race(user, corto.text, 900);
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(onSolved).toHaveBeenLastCalledWith(expect.objectContaining({ stars: 1 }));

    // La revancha es contra esa carrera (8,1 s): ganarle con todo bien da tres estrellas, y se avisa.
    await user.click(screen.getByRole('button', { name: 'Revancha' }));
    await race(user, corto.text, 150);
    expect(screen.getByRole('img', { name: '3 de 3 estrellas' })).toBeInTheDocument();
    expect(onSolved).toHaveBeenCalledTimes(2);
    expect(onSolved).toHaveBeenLastCalledWith(expect.objectContaining({ stars: 3 }));

    // Después de la meta, las teclas no hacen nada: la misma carrera no vuelve a avisar.
    await user.keyboard('xyz');
    wait(1000);
    expect(onSolved).toHaveBeenCalledTimes(2);
  });

  it('al terminar, el teclado pasa a mostrar cómo le fue a cada tecla y la consistencia; la revancha lo devuelve (issue #177)', async () => {
    const filas: GhostPuzzle = { id: 'filas', title: 'Filas', difficulty: 1, rivalWpm: 25, text: 'asdf asdf asdf' };
    const { user } = setup(filas);
    const figure = () => screen.queryByRole('figure', { name: 'Tus teclas en este texto' });
    expect(figure()).not.toBeInTheDocument();

    // Una x donde tocaba la s; la segunda d llega tras un segundo; todo lo demás, cada 200 ms.
    const keys: [string, number][] = [
      ['a', 0], ['x', 200], ['s', 200], ['d', 200], ['f', 200], [' ', 200],
      ['a', 200], ['s', 200], ['d', 1000], ['f', 200], [' ', 200],
      ['a', 200], ['s', 200], ['d', 200], ['f', 200],
    ];
    for (const [ch, ms] of keys) {
      wait(ms);
      await user.keyboard(typed(ch));
    }

    // Las mismas cifras que en un nivel (screens/ResultadoMecanografia.test.tsx): 12 tiempos, once de 200 ms y uno de
    // 1000, dan 17 %; la d, a 467 ms, es lenta.
    const shown = figure();
    expect(shown).toBeInTheDocument();
    expect(within(shown!).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Consistencia: 17 %. Qué tan parejo fue tu ritmo de una tecla a otra: 100 % es el mismo tiempo en todas.',
      'Con errores: s 1 vez.',
      'Lentas para tu ritmo en este texto: d 467 ms.',
      'Sin errores ni lentitud: las otras 3 teclas.',
      'Apagadas: las teclas que no salieron en este texto.',
    ]);
    expect(status()).toHaveTextContent(/de 3 estrellas\. Consistencia 17 %\. 1 tecla con errores\.$/);
    expect(await axeViolations()).toEqual([]);

    // La revancha vuelve al teclado que marca la tecla que sigue (su pista vuelve a describir el campo), con el foco
    // en el campo y la región viva en blanco.
    await user.click(screen.getByRole('button', { name: 'Revancha' }));
    expect(figure()).not.toBeInTheDocument();
    const input = screen.getByRole('textbox', { name: 'Escribe el texto' });
    expect(input).toHaveFocus();
    expect(input).toHaveAccessibleDescription(/^Texto a escribir: asdf asdf asdf .*Meñique izquierdo/);
    expect(status()).toBeEmptyDOMElement();
  });

  it('un error en un espacio también sale en el mapa de la carrera y en el anuncio', async () => {
    const { user } = setup({ id: 'espacio', title: 'Espacio', difficulty: 1, rivalWpm: 25, text: 'ab ab' });
    for (const ch of ['a', 'b', 'x', ' ', 'a', 'b']) {
      wait(100);
      await user.keyboard(typed(ch));
    }
    const shown = screen.getByRole('figure', { name: 'Tus teclas en este texto' });
    expect(within(shown).getAllByRole('listitem').map((li) => li.textContent)).toContain('Con errores: Espacio 1 vez.');
    expect(status()).toHaveTextContent(/ 1 tecla con errores\.$/);
  });
});
