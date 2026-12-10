// @vitest-environment jsdom
// El Banco de pruebas jugado como lo juega alguien: leer el enunciado y los ejemplos, escribir la función, probar con
// los ejemplos (gratis), enviar (las ocultas y la grande), leer el caso que falló, ver las soluciones y los
// comentarios al resolverla, rendirse antes, y cambiar de lenguaje sin perder el borrador. Con una kata hecha para la
// prueba, no una del juego. En jsdom no hay workers: JavaScript corre en el mismo hilo, con el mismo juez. Con axe.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeViolations, renderWithGame, seedProgress } from '../../test/utils';
import { Banco } from './Banco';
import type { KataDef } from './types';

// El juez busca la kata por su id en el catálogo (codigo/games.ts): la de la prueba va en su lugar.
const kata = vi.hoisted((): KataDef => ({
  id: 'suma-de-prueba',
  title: 'Suma de prueba',
  difficulty: 2,
  fn: 'sumAll',
  pyFn: 'sum_all',
  params: [{ name: 'values', pyName: 'values', ts: 'number[]', py: 'list[int]' }],
  returns: { ts: 'number', py: 'int' },
  story: 'Suma las lecturas de `values` y devuelve el total.',
  tags: ['arreglos', 'sumas'],
  constraints: ['`0 ≤ n ≤ 1000`'],
  examples: [[[1, 2, 3]], [[5]]],
  hidden: [[[]], [[-1, 1]]],
  big: { label: 'mil lecturas', make: () => [Array.from({ length: 1000 }, () => 1)] },
  reference: (values: number[]) => values.reduce((a, b) => a + b, 0),
  hint: 'Recorre la lista una vez.',
  solutions: [
    { label: 'Clara', idea: 'Un acumulador. O(n).', javascript: 'function sumAll(values) {\n  let t = 0;\n  for (const v of values) t += v;\n  return t;\n}', python: 'def sum_all(values):\n    return sum(values)' },
    { label: 'Ingeniosa', idea: 'Con `reduce`. O(n).', javascript: 'function sumAll(values) {\n  return values.reduce((a, b) => a + b, 0);\n}', python: 'def sum_all(values):\n    from functools import reduce\n    return reduce(lambda a, b: a + b, values, 0)' },
  ],
}));

vi.mock('./katas', () => ({ KATAS: [kata] }));

const RIGHT = 'function sumAll(values) {\n  return values.reduce((a, b) => a + b, 0);\n}';
const ONLY_FIRST = 'function sumAll(values) {\n  return values[0];\n}';

function setup() {
  const onSolved = vi.fn();
  const user = userEvent.setup();
  renderWithGame(
    <main>
      <Banco puzzle={kata} onSolved={onSolved} />
    </main>,
  );
  return { onSolved, user };
}

const editor = (lang = 'JavaScript') => screen.getByRole('textbox', { name: `Tu solución · ${lang}` }) as HTMLTextAreaElement;

async function write(user: ReturnType<typeof userEvent.setup>, code: string) {
  await user.clear(editor());
  await user.click(editor());
  await user.paste(code);
}

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('el Banco de pruebas', () => {
  it('muestra el enunciado, los temas, las restricciones, los ejemplos con lo esperado y la función vacía; pasa axe', async () => {
    setup();
    expect(screen.getByText(/Suma las lecturas de/)).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Temas' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['arreglos', 'sumas']);
    const limits = screen.getByRole('region', { name: 'Restricciones' });
    expect(limits).toHaveTextContent('0 ≤ n ≤ 1000');
    expect(limits).toHaveTextContent('Hay una prueba grande (mil lecturas) con un tope de 4 segundos.');
    const examples = within(screen.getByRole('region', { name: 'Ejemplos' })).getAllByRole('listitem');
    expect(examples.map((li) => li.textContent)).toEqual(['sumAll([1, 2, 3]) →devuelve 6', 'sumAll([5]) →devuelve 5']);
    expect(editor().value).toBe('function sumAll(values) {\n  // Tu código aquí\n}\n');
    expect(screen.getByRole('button', { name: 'Probar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('Probar corre solo los ejemplos y no cuenta; Enviar una correcta a la primera da 3 estrellas', async () => {
    const { user, onSolved } = setup();
    await write(user, ONLY_FIRST);
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    const tried = await screen.findByRole('region', { name: 'Respuesta equivocada' });
    expect(within(tried).getByRole('list', { name: 'Ejemplos' })).toHaveTextContent('Falló: sumAll([1, 2, 3])');
    expect(within(tried).getByRole('list', { name: 'Ejemplos' })).toHaveTextContent('Pasó: sumAll([5])');
    expect(within(tried).getByText('Ejemplo que falló').nextElementSibling).toHaveTextContent('sumAll([1, 2, 3])');

    await write(user, RIGHT);
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    expect(await screen.findByRole('region', { name: 'Los ejemplos pasan' })).toBeInTheDocument();
    expect(onSolved).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(await screen.findByRole('region', { name: 'Aceptada' })).toHaveTextContent('Pasó todas las pruebas, también las ocultas.');
    expect(onSolved).toHaveBeenCalledWith({ stars: 3, detail: 'a la primera: ningún envío falló' });
    expect(screen.getAllByRole('status').some((s) => s.textContent === '¡Aceptada! Pasó todas las pruebas.')).toBe(true);
    // Al resolverla: las soluciones con su etiqueta y su idea, los comentarios y en qué lenguaje quedó resuelta.
    const solutions = screen.getByRole('region', { name: 'Otras formas de resolverla' });
    expect(within(solutions).getAllByRole('listitem')).toHaveLength(2);
    expect(solutions).toHaveTextContent('Clara Un acumulador. O(n).');
    expect(screen.getByRole('region', { name: 'Comentarios del banco' })).toHaveTextContent('Nada que comentar sobre el estilo: está limpia.');
    expect(screen.getByText(/Resuelta en:/)).toHaveTextContent('Resuelta en: JavaScript. ¿Y en TypeScript o Python? Cada lenguaje lo hace a su manera.');
    expect(await axeViolations()).toEqual([]);
  });

  it('un envío que falla una prueba oculta muestra el caso y quita una estrella', async () => {
    const { user, onSolved } = setup();
    await write(user, 'function sumAll(values) {\n  var t = values[0];\n  for (let i = 1; i < values.length; i++) t += values[i];\n  return t;\n}');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    const failed = await screen.findByRole('region', { name: 'Respuesta equivocada' });
    expect(failed).toHaveTextContent('Pasaron 3 de 4 pruebas. Mira el caso que falló.');
    expect(within(failed).getByText('Prueba oculta que falló').nextElementSibling).toHaveTextContent('sumAll([])');
    expect(within(failed).getByText('Se esperaba').nextElementSibling).toHaveTextContent('0');
    expect(within(failed).getByText('Qué pasó').nextElementSibling).toHaveTextContent('undefined');
    expect(onSolved).not.toHaveBeenCalled();
    // Las soluciones siguen cerradas.
    expect(within(screen.getByRole('region', { name: 'Otras formas de resolverla' })).queryByRole('listitem')).not.toBeInTheDocument();

    await write(user, 'function sumAll(values) {\n  var t = 0;\n  for (const v of values) t += v;\n  return t;\n}');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    await screen.findByRole('region', { name: 'Aceptada' });
    expect(onSolved).toHaveBeenCalledWith({ stars: 2, detail: 'con 1 envío fallido' });
    // El comentario del banco sobre `var`.
    expect(screen.getByRole('region', { name: 'Comentarios del banco' })).toHaveTextContent(/Sugerencia Usa let o const en vez de var/);
    // Los dos envíos quedan en el historial, el más nuevo primero.
    const sent = within(screen.getByRole('list', { name: 'Tus envíos', hidden: true })).getAllByRole('listitem', { hidden: true });
    expect(sent).toHaveLength(2);
    expect(sent[0]).toHaveTextContent('Aceptada');
    expect(sent[1]).toHaveTextContent('Respuesta equivocada · 3 de 4');
  });

  it('«Probar» no deja rastro en el historial de envíos', async () => {
    const { user } = setup();
    await write(user, RIGHT);
    await user.click(screen.getByRole('button', { name: 'Probar' }));
    await screen.findByRole('region', { name: 'Los ejemplos pasan' });
    expect(screen.queryByText(/Tus envíos/)).not.toBeInTheDocument();
  });

  it('una función con otro nombre o un error de sintaxis se explican y no cuentan como envío fallido', async () => {
    const { user, onSolved } = setup();
    await write(user, 'function suma(values) {\n  return 0;\n}');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(await screen.findByRole('region', { name: 'Falta la función' })).toHaveTextContent('No encontré la función sumAll');
    await write(user, 'function sumAll(values) {\n  return (\n}');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(await screen.findByRole('region', { name: 'Error' })).toHaveTextContent('Error de sintaxis');
    await write(user, RIGHT);
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    await screen.findByRole('region', { name: 'Aceptada' });
    expect(onSolved).toHaveBeenCalledWith(expect.objectContaining({ stars: 3 }));
  });

  it('ver las soluciones antes pide confirmar y deja a lo más una estrella', async () => {
    const { user, onSolved } = setup();
    const solutions = screen.getByRole('region', { name: 'Otras formas de resolverla' });
    await user.click(within(solutions).getByRole('button', { name: 'Verlas ahora' }));
    expect(solutions).toHaveTextContent('Si las ves antes de resolverla, esta kata te da a lo más una estrella.');
    await user.click(within(solutions).getByRole('button', { name: 'Sigo intentando' }));
    expect(within(solutions).queryByRole('listitem')).not.toBeInTheDocument();
    await user.click(within(solutions).getByRole('button', { name: 'Verlas ahora' }));
    await user.click(within(solutions).getByRole('button', { name: 'Mostrarlas' }));
    expect(within(solutions).getAllByRole('listitem')).toHaveLength(2);
    await write(user, RIGHT);
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    await screen.findByRole('region', { name: 'Aceptada' });
    expect(onSolved).toHaveBeenCalledWith({ stars: 1, detail: 'con las soluciones a la vista' });
  });

  it('si ya la resolviste en otra visita, las soluciones están abiertas sin advertencia', async () => {
    seedProgress({ puzzles: { 'banco/suma-de-prueba': { stars: 2, at: '2026-11-30T10:00:00.000Z' } } });
    setup();
    const solutions = screen.getByRole('region', { name: 'Otras formas de resolverla' });
    expect(within(solutions).getAllByRole('listitem')).toHaveLength(2);
    expect(within(solutions).queryByRole('button', { name: 'Verlas ahora' })).not.toBeInTheDocument();
  });

  it('una respuesta equivocada en la prueba grande cuenta como envío fallido', async () => {
    const { user, onSolved } = setup();
    await write(user, 'function sumAll(values) {\n  return values.length > 100 ? 0 : values.reduce((a, b) => a + b, 0);\n}');
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    const failed = await screen.findByRole('region', { name: 'Respuesta equivocada' });
    expect(failed).toHaveTextContent('La prueba grande no pasó.');
    expect(within(failed).getByText('Prueba grande que falló').nextElementSibling).toHaveTextContent('mil lecturas');
    expect(within(failed).getByText('Devolvió').nextElementSibling).toHaveTextContent('0');
    await write(user, RIGHT);
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    await screen.findByRole('region', { name: 'Aceptada' });
    expect(onSolved).toHaveBeenCalledWith({ stars: 2, detail: 'con 1 envío fallido' });
  });

  it('cada lenguaje tiene su borrador, que no se pierde al cambiar ni al volver', async () => {
    const { user } = setup();
    await write(user, RIGHT);
    await user.click(screen.getByRole('radio', { name: 'Python' }));
    expect(editor('Python').value).toBe('def sum_all(values: list[int]) -> int:\n    # Tu código aquí\n    pass\n');
    // En el enunciado, los ejemplos pasan a la sintaxis de Python.
    expect(within(screen.getByRole('region', { name: 'Ejemplos' })).getAllByRole('listitem')[0]).toHaveTextContent('sum_all([1, 2, 3])');
    await user.click(screen.getByRole('radio', { name: 'JavaScript' }));
    expect(editor().value).toBe(RIGHT);
    expect(window.localStorage.getItem('poliglota.banco.lang')).toBe('javascript');
    expect(window.localStorage.getItem('poliglota.banco.suma-de-prueba.javascript')).toBe(RIGHT);
  });
});
