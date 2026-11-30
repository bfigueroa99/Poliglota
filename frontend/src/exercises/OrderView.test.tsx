// @vitest-environment jsdom
// «Ordena las líneas»: cada botón muestra su línea de código tal cual, con los espacios y la sangría.
// jsdom no dibuja, así que la prueba de verdad es una captura en el navegador. Aquí se fija la estructura que la
// hace posible: el botón es flex, y en un flex los nodos de texto sueltos (los espacios entre los tramos
// resaltados) no se dibujan. Por eso el código va entero dentro de un solo hijo, .code-line-text.

import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { OrderExercise } from '../core/types';
import { OrderView } from './views';

const ex: OrderExercise = {
  kind: 'order',
  prompt: 'Ordena las líneas',
  explain: 'Primero la función, adentro la variable.',
  lines: ['fn main() {', '    let name = "Ana";', '}'],
};

function lineButtons(revealed: boolean, picked: number[]) {
  render(<OrderView ex={ex} value={{ kind: 'order', picked }} onChange={() => {}} revealed={revealed} syntax="rust" seed={1} />);
  return screen.getAllByRole('button');
}

describe('OrderView', () => {
  it('cada botón lleva la línea en un solo hijo, con sus espacios y su sangría', () => {
    const buttons = lineButtons(false, [1]);
    expect(buttons).toHaveLength(3);
    const texts = buttons.map((b) => {
      // Ningún nodo de texto suelto dentro del botón flex: todo el código va en .code-line-text.
      expect([...b.childNodes].every((n) => n.nodeType === Node.ELEMENT_NODE)).toBe(true);
      const text = b.querySelector('.code-line-text');
      expect(text).not.toBeNull();
      return text?.textContent;
    });
    expect(texts.sort()).toEqual([...ex.lines].sort());
    // La línea elegida es la primera de la respuesta y conserva su sangría.
    expect(buttons[0].querySelector('.code-line-text')?.textContent).toBe('    let name = "Ana";');
  });

  it('dos líneas que solo difieren en la sangría tienen nombres distintos, y la sangría se dice', () => {
    const closing: OrderExercise = { ...ex, lines: ['fn main() {', '    if ok {', '    }', '}'] };
    render(<OrderView ex={closing} value={{ kind: 'order', picked: [2] }} onChange={() => {}} revealed={false} syntax="rust" seed={1} />);
    // Elegida: la de cuatro espacios. En el resto, la que cierra main, sin sangría.
    expect(screen.getByRole('button', { name: 'Quitar: } (con 4 espacios de sangría)' })).toBeTruthy();
    const pool = within(screen.getByRole('group', { name: 'Líneas por ubicar' }));
    expect(pool.getByRole('button', { name: '}' })).toBeTruthy();
    expect(pool.getByRole('button', { name: 'if ok { (con 4 espacios de sangría)' })).toBeTruthy();
    // Lo que se ve sigue siendo el código tal cual.
    expect(pool.getByRole('button', { name: '}' }).querySelector('.code-line-text')?.textContent).toBe('}');
  });

  it('tras comprobar, cada línea dice su sangría y si quedó en su lugar', () => {
    const closing: OrderExercise = { ...ex, lines: ['fn main() {', '    }', '}'] };
    render(<OrderView ex={closing} value={{ kind: 'order', picked: [0, 2, 1] }} onChange={() => {}} revealed={true} syntax="rust" seed={1} />);
    expect(screen.getByRole('button', { name: 'fn main() { (correcta)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '} (con 4 espacios de sangría) (tu respuesta, incorrecta)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '} (tu respuesta, incorrecta)' })).toBeTruthy();
  });

  it('tras comprobar, el texto y el veredicto van separados', () => {
    const buttons = lineButtons(true, [0, 1, 2]);
    for (const [i, b] of buttons.entries()) {
      expect(b.querySelector('.code-line-text')?.textContent).toBe(ex.lines[i]);
      expect(b.querySelector('.verdict-icon')).not.toBeNull();
    }
  });
});
