// @vitest-environment jsdom
// Un bloque de código que no cabe a lo ancho: su <code> se desplaza de lado, recibe el foco y el marco dice por qué lado
// hay más (data-more), para la sombra de ese borde. La sombra va en el marco, afuera de lo que se desplaza: el texto
// nunca queda debajo (styles.css, «Código»). jsdom no mide, así que las medidas se ponen a mano.

import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '../test/utils';
import { CodeBlock, SlotCodeBlock } from './Code';

/** Lo que mediría el navegador en el <code>: cuánto mide su contenido, cuánto se ve y cuánto se desplazó. */
function medir(el: HTMLElement, { scrollWidth, clientWidth, scrollLeft }: { scrollWidth: number; clientWidth: number; scrollLeft: number }) {
  Object.defineProperty(el, 'scrollWidth', { configurable: true, value: scrollWidth });
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: clientWidth });
  Object.defineProperty(el, 'scrollLeft', { configurable: true, value: scrollLeft });
  fireEvent.scroll(el);
}

describe.each([
  ['un bloque de código', () => <CodeBlock code={'let mensaje = "una línea larga";'} syntax="rust" />],
  ['un bloque con su hueco lleno', () => <SlotCodeBlock code={'for i in ___ {}'} syntax="rust" fill="1..=10" />],
])('%s', (_, ui) => {
  it('el <code> es lo que se desplaza; el marco dice por dónde sigue, y solo si sigue', () => {
    const { container } = render(ui());
    const pre = container.querySelector('pre.code-block') as HTMLElement;
    const code = pre.querySelector(':scope > code') as HTMLElement;
    // Cabe: sin sombras ni parada al tabular.
    expect(pre).not.toHaveAttribute('data-more');
    expect(code).not.toHaveAttribute('tabindex');

    medir(code, { scrollWidth: 500, clientWidth: 300, scrollLeft: 0 });
    expect(pre).toHaveAttribute('data-more', 'despues');
    expect(code).toHaveAttribute('tabindex', '0');
    expect(pre).not.toHaveAttribute('tabindex');

    medir(code, { scrollWidth: 500, clientWidth: 300, scrollLeft: 120 });
    expect(pre).toHaveAttribute('data-more', 'ambos');

    medir(code, { scrollWidth: 500, clientWidth: 300, scrollLeft: 200 });
    expect(pre).toHaveAttribute('data-more', 'antes');

    // Si deja de no caber (la pantalla se ensanchó), vuelve a ser un bloque quieto.
    medir(code, { scrollWidth: 300, clientWidth: 300, scrollLeft: 0 });
    expect(pre).not.toHaveAttribute('data-more');
    expect(code).not.toHaveAttribute('tabindex');
  });
});
