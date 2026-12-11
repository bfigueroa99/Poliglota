// @vitest-environment jsdom
// La animación de la lección desde el lado de quien la mira: se reproduce sola al quedar a la vista (salvo con
// «reducir movimiento»), se pausa, se recorre paso a paso, y quien usa lector de pantalla la tiene entera como lista.

import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VimDemo } from '../../core/types';
import { axeViolations } from '../../test/utils';
import { LessonDemo } from './LessonDemo';

const demo: VimDemo = {
  kind: 'vim',
  start: 'una eb',
  steps: [
    { keys: 'w', say: 'En modo normal, [[w]] salta a la palabra siguiente.' },
    { keys: 'i', say: 'Con [[i]] entras a insertar.' },
    { keys: 'w<Esc>', say: 'La [[w]] se escribe y [[Esc]] vuelve.' },
  ],
};

/** Un IntersectionObserver de mentira: la animación queda a la vista apenas se observa. */
function visibleOnObserve() {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private cb: IntersectionObserverCallback) {}
      observe() {
        this.cb([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
      }
      disconnect() {}
    },
  );
}

function reducedMotion() {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce'), addEventListener() {}, removeEventListener() {} }));
}

/** La animación dentro de una página, como en la lección (axe pide que todo esté en una región). */
const show = () =>
  render(
    <main>
      <LessonDemo demo={demo} syntax="vim" />
    </main>,
  );

const count = () => screen.getByText(/^Paso \d de 3$/).textContent;
/**
 * Deja pasar el tiempo de a poco: cada cuadro programa el siguiente recién al dibujarse, y React dibuja al salir de
 * cada act. Con un solo salto largo, la animación avanzaría un cuadro.
 */
async function wait(ms: number) {
  for (let t = 0; t < ms; t += 100) await act(() => vi.advanceTimersByTimeAsync(100));
}

// Los temporizadores de la animación, simulados. Testing Library espera un setTimeout después de cada acción y solo
// sabe adelantarlo con la API de Jest: se la presta la de Vitest, si no esa espera no termina nunca.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('jest', { advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms) });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('la animación de la lección', () => {
  it('cuenta sus pasos a un lector de pantalla y empieza detenida si no se ve', async () => {
    show();
    const figure = screen.getByRole('figure', { name: 'Animación de la lección' });
    const steps = within(figure).getAllByRole('listitem');
    expect(steps.map((li) => li.textContent)).toEqual([
      'En modo normal, w salta a la palabra siguiente.',
      'Con i entras a insertar.',
      'La w se escribe y Esc vuelve.',
    ]);
    expect(count()).toBe('Paso 1 de 3');
    expect(screen.getByRole('button', { name: 'Reproducir la animación' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Paso anterior' })).toBeDisabled();
    // axe espera con setTimeout: con los temporizadores falsos no terminaría.
    vi.useRealTimers();
    expect(await axeViolations()).toEqual([]);
  });

  it('«siguiente» reproduce un paso y se detiene al terminarlo', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    show();
    expect(screen.getByText('NORMAL')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Paso siguiente' }));
    expect(screen.getByRole('button', { name: 'Pausar la animación' })).toBeInTheDocument();
    await wait(10000);
    // Terminó el primer paso (el cursor saltó) y se detuvo ahí.
    expect(count()).toBe('Paso 1 de 3');
    expect(screen.getByRole('button', { name: 'Reproducir la animación' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Paso siguiente' }));
    await wait(10000);
    expect(count()).toBe('Paso 2 de 3');
    expect(screen.getByText('INSERTAR')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Paso anterior' }));
    await wait(10000);
    expect(count()).toBe('Paso 1 de 3');
    expect(screen.getByText('NORMAL')).toBeInTheDocument();
  });

  it('se reproduce sola al quedar a la vista, se pausa, y al final se puede ver de nuevo', async () => {
    visibleOnObserve();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    show();
    expect(screen.getByRole('button', { name: 'Pausar la animación' })).toBeInTheDocument();

    await wait(1000);
    await user.click(screen.getByRole('button', { name: 'Pausar la animación' }));
    const paused = count();
    await wait(30000);
    expect(count()).toBe(paused);

    await user.click(screen.getByRole('button', { name: 'Reproducir la animación' }));
    await wait(60000);
    expect(count()).toBe('Paso 3 de 3');
    // El editor dibuja el cursor aparte del resto de la línea: se mira el texto entero del buffer.
    expect(document.querySelector('.vim-buffer')).toHaveTextContent('una web');
    expect(screen.getByRole('button', { name: 'Paso siguiente' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Ver de nuevo la animación' }));
    expect(count()).toBe('Paso 1 de 3');
    expect(screen.getByRole('button', { name: 'Pausar la animación' })).toBeInTheDocument();
  });

  it('con «reducir movimiento» no arranca sola', async () => {
    visibleOnObserve();
    reducedMotion();
    show();
    await wait(10000);
    expect(count()).toBe('Paso 1 de 3');
    expect(screen.getByRole('button', { name: 'Reproducir la animación' })).toBeInTheDocument();
  });
});
