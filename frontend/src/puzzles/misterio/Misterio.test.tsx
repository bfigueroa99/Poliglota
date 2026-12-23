// @vitest-environment jsdom
// Un caso del Misterio SQL jugado como lo juega alguien: leer el caso y sus tablas, correr consultas (con el botón y
// con Ctrl+Enter) y ver sus filas en una tabla con encabezados, equivocarse en el SQL y leer el error, acusar a quien no
// es y después a quien sí. Con un caso hecho para la prueba. En jsdom no hay workers: SQLite corre en el mismo hilo
// (test/sql.ts), con el mismo motor que el worker. Con axe.

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeViolations, renderWithGame } from '../../test/utils';
import { Misterio } from './Misterio';
import type { MisterioDef } from './types';

vi.mock('./client', async () => (await import('../../test/sql')).clientHere);

const CASE: MisterioDef = {
  id: 'caso-de-prueba',
  title: 'Caso de prueba',
  difficulty: 1,
  story: 'Alguien se comió el queque. Fue quien entró a la **Cocina**.',
  setup: `CREATE TABLE gente (id INTEGER PRIMARY KEY, nombre TEXT);
INSERT INTO gente VALUES (1, 'Ada Ríos'), (2, 'Bruno Salas');
CREATE TABLE puertas (gente_id INTEGER, puerta TEXT);
INSERT INTO puertas VALUES (1, 'Puente'), (2, 'Cocina');`,
  tables: [
    { name: 'gente', columns: ['id', 'nombre'], about: 'Quién va a bordo.' },
    { name: 'puertas', columns: ['gente_id', 'puerta'], about: 'Qué puerta abrió cada uno.' },
  ],
  starter: 'SELECT * FROM gente;',
  answer: 'Bruno Salas',
  solution: "SELECT g.nombre FROM puertas AS p JOIN gente AS g ON g.id = p.gente_id WHERE p.puerta = 'Cocina';",
  epilogue: 'Las puertas dicen el **id**; el nombre está en `gente`.',
};

function setup() {
  const onSolved = vi.fn();
  const user = userEvent.setup();
  renderWithGame(
    <main>
      <Misterio puzzle={CASE} onSolved={onSolved} />
    </main>,
  );
  return { onSolved, user };
}

const editor = () => screen.getByRole('textbox', { name: 'Tu consulta (SQL)' });
const run = () => screen.getByRole('button', { name: 'Ejecutar' });
const accuseBox = () => screen.getByRole('textbox', { name: '¿Quién fue? Escribe su nombre completo' });

async function write(user: ReturnType<typeof userEvent.setup>, query: string) {
  await user.clear(editor());
  await user.click(editor());
  await user.paste(query);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('un caso del Misterio SQL', () => {
  it('muestra el caso, las tablas con sus columnas y el editor con la consulta de partida; pasa axe', async () => {
    setup();
    expect(screen.getByRole('region', { name: 'El caso' })).toHaveTextContent('Alguien se comió el queque.');
    const tables = screen.getByRole('region', { name: 'Las tablas del caso' });
    expect(within(tables).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'gente (id, nombre) Quién va a bordo.',
      'puertas (gente_id, puerta) Qué puerta abrió cada uno.',
    ]);
    expect(editor()).toHaveValue('SELECT * FROM gente;');
    expect(await axeViolations()).toEqual([]);
  });

  it('ejecutar muestra las filas en una tabla con sus encabezados; Ctrl+Enter también la corre; pasa axe', async () => {
    const { user } = setup();
    await user.click(run());
    const result = await screen.findByRole('region', { name: 'Resultado' });
    expect(within(result).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['id', 'nombre']);
    expect(within(result).getAllByRole('row').slice(1).map((tr) => tr.textContent)).toEqual(['1Ada Ríos', '2Bruno Salas']);
    expect(result).toHaveTextContent('2 filas');
    expect(within(result).getByRole('region', { name: 'Filas del resultado' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('status')).toHaveTextContent('La consulta devolvió 2 filas.');
    expect(await axeViolations()).toEqual([]);

    await write(user, "SELECT gente_id FROM puertas WHERE puerta = 'Cocina'");
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(await screen.findByRole('cell', { name: '2' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Resultado' })).toHaveTextContent('1 fila');
    expect(screen.getByRole('region', { name: 'Resultado' })).not.toHaveTextContent('se recortaron');
    expect(screen.getByText(/Llevas 2 consultas/)).toBeInTheDocument();
  });

  it('un error de SQL se muestra con su pista y el mensaje de SQLite, sin romper la pantalla; la siguiente corre igual', async () => {
    const { user } = setup();
    await write(user, 'SELECT * FROM personas');
    await user.click(run());
    const error = await screen.findByRole('region', { name: 'Error de SQL' });
    expect(error).toHaveTextContent('No existe la tabla «personas».');
    expect(error).toHaveTextContent('SQLite dice: no such table: personas');
    expect(screen.getByRole('status')).toHaveTextContent('La consulta dio un error.');
    expect(await axeViolations()).toEqual([]);

    await write(user, 'SELECT count(*) AS n FROM gente');
    await user.click(run());
    expect(await screen.findByRole('columnheader', { name: 'n' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Error de SQL' })).not.toBeInTheDocument();
  });

  it('un texto enorme se recorta y lo avisa', async () => {
    const { user } = setup();
    await write(user, 'SELECT hex(zeroblob(4000)) AS h');
    await user.click(run());
    const result = await screen.findByRole('region', { name: 'Resultado' });
    expect(result).toHaveTextContent('Los textos muy largos se recortaron');
    expect(within(result).getByRole('cell').textContent).toMatch(/^0{1000}…$/);
  });

  it('ATTACH no corre: el aviso lo explica, sin el mensaje de SQLite', async () => {
    const { user } = setup();
    await write(user, "ATTACH 'x.db' AS x");
    await user.click(run());
    const error = await screen.findByRole('region', { name: 'Error de SQL' });
    expect(error).toHaveTextContent('ATTACH no se puede usar en el Misterio');
    expect(error).not.toHaveTextContent('SQLite dice');
  });

  it('una consulta vacía no corre: dice que falta escribirla', async () => {
    const { user } = setup();
    await user.clear(editor());
    await user.click(run());
    const error = screen.getByRole('region', { name: 'Error de SQL' });
    expect(error).toHaveTextContent('Escribe una consulta antes de ejecutarla.');
    // Es un aviso nuestro, no de SQLite: sin «SQLite dice».
    expect(error).not.toHaveTextContent('SQLite');
  });

  it('una consulta que no devuelve filas lo dice', async () => {
    const { user } = setup();
    await write(user, "SELECT nombre FROM gente WHERE nombre = 'Nadie'");
    await user.click(run());
    expect(await screen.findByText('Ninguna fila cumple la consulta.')).toBeInTheDocument();
    await write(user, 'DELETE FROM gente');
    await user.click(run());
    await waitFor(() => expect(screen.getByRole('region', { name: 'Resultado' })).toHaveTextContent('La consulta corrió y no devolvió filas.'));
    expect(screen.getByRole('status')).toHaveTextContent('La consulta corrió y no devolvió filas.');
  });

  it('acusar a quien no es quita una estrella; acusar a quien sí cierra el caso con la solución y su explicación', async () => {
    const { user, onSolved } = setup();
    await user.click(screen.getByRole('button', { name: 'Acusar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe el nombre de quien acusas.');

    await user.type(accuseBox(), 'Ada Ríos{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('«Ada Ríos» no es quien buscas.');
    expect(accuseBox()).toHaveAttribute('aria-invalid', 'true');
    expect(accuseBox()).toHaveAccessibleDescription(/no es quien buscas/);
    expect(screen.getByText(/Llevas 1 acusación equivocada/)).toBeInTheDocument();
    expect(onSolved).not.toHaveBeenCalled();
    expect(await axeViolations()).toEqual([]);

    // Solo el nombre de pila de quien fue: se pide el completo y no cuenta.
    await user.clear(accuseBox());
    await user.type(accuseBox(), 'Bruno{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe el nombre completo, con nombre y apellido. Esto no cuenta como acusación.');
    expect(screen.getByText(/Llevas 1 acusación equivocada/)).toBeInTheDocument();

    await user.clear(accuseBox());
    await user.type(accuseBox(), 'bruno salas{Enter}');
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(onSolved).toHaveBeenCalledWith({ stars: 2, detail: '1 acusación equivocada' });
    const closed = screen.getByRole('region', { name: 'Caso cerrado: fue Bruno Salas' });
    expect(within(closed).getByRole('region', { name: 'Consulta que resuelve el caso' })).toHaveTextContent("WHERE p.puerta = 'Cocina'");
    expect(within(closed).getByRole('region', { name: 'Consulta que resuelve el caso' })).toHaveAttribute('tabindex', '0');
    expect(closed).toHaveTextContent('Las puertas dicen el id; el nombre está en gente.');
    expect(screen.queryByRole('textbox', { name: /¿Quién fue?/ })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('¡Caso cerrado! Fue Bruno Salas.');
    expect(await axeViolations()).toEqual([]);
  });
});
