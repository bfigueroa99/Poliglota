// Lo que no llegó a correr no es un error del jugador: SQLite que no carga va por `failed`, como en los otros lenguajes.

import { expect, it, vi } from 'vitest';
import { SQL_WORKSHOPS } from './content/sql';
import { startStep } from './start';

it('sin workers, un taller de SQL avisa por `failed` y no da por fallidas las pruebas', async () => {
  const on = { loading: vi.fn(), done: vi.fn(), failed: vi.fn() };
  const [w] = SQL_WORKSHOPS;
  startStep(w, w.steps[0], w.steps[0].solution, on);
  await vi.waitFor(() => expect(on.failed).toHaveBeenCalledOnce());
  expect(on.failed.mock.calls[0][0]).toMatch(/no puede correr SQLite/);
  expect(on.done).not.toHaveBeenCalled();
});
