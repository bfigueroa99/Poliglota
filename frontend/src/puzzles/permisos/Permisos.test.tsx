// @vitest-environment jsdom
// Un puzzle de Permisos jugado como lo juega alguien: leer quién es quién, los archivos y las reglas, escribir comandos
// (también mal y también uno que no cambia nada), deshacer, volver al comienzo y resolverlo. Solo con el teclado y con
// axe.

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axeViolations, renderWithGame } from '../../test/utils';
import { Permisos } from './Permisos';
import { PERMISOS } from './puzzles';

function setup(id: string) {
  const onSolved = vi.fn();
  const user = userEvent.setup();
  renderWithGame(
    <main>
      <Permisos puzzle={PERMISOS.find((p) => p.id === id)!} onSolved={onSolved} />
    </main>,
  );
  const input = screen.getByRole('textbox', { name: 'Tu comando' });
  const type = (line: string) => user.type(input, `${line}{Enter}`);
  return { onSolved, user, input, type };
}

const files = () =>
  within(screen.getByRole('table', { name: 'Archivos' }))
    .getAllByRole('row')
    .slice(1)
    .map((r) => {
      const [mode, who] = within(r).getAllByRole('cell');
      return [within(r).getByRole('rowheader').textContent, mode.querySelector('code')?.textContent, ...[...who.querySelectorAll('.permisos-who')].map((s) => s.textContent)];
    });
/** Lo que oye un lector de pantalla en la columna Permisos. */
const heard = () =>
  within(screen.getByRole('table', { name: 'Archivos' }))
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByRole('cell')[0].querySelector('.sr-only')?.textContent);
const rules = () => within(screen.getByRole('region', { name: /^Reglas/ })).getAllByRole('listitem');
const status = () => screen.getByRole('status');

describe('Permisos', () => {
  it('en la ayuda, `-R` no se corta en su guion (issue #536) y se copia tal cual', () => {
    setup('solo-ops');
    const code = [...document.querySelectorAll('.inline-code')].find((c) => c.textContent === '-R')!;
    expect(code.querySelector('.code-join')?.textContent).toBe('-R');
  });

  it('se lee quién es quién, los archivos y las reglas con su porqué, y se resuelve con el teclado: tres estrellas en el par', async () => {
    const { onSolved, type, input, user } = setup('solo-ops');
    const people = within(screen.getByRole('region', { name: 'Quién es quién' })).getAllByRole('listitem');
    expect(people.map((li) => li.textContent)).toEqual(['ana grupo ana', 'dani grupos dani, ops', 'eva grupos eva, ops', 'bruno grupo bruno']);
    expect(files()).toEqual([['deploy.sh', '-rwxr-xr-x', 'ana', 'ana']]);
    expect(heard()).toEqual(['archivo; dueño lee, escribe, ejecuta; grupo lee, ejecuta; resto lee, ejecuta']);
    expect(screen.getByRole('heading', { level: 3, name: 'Reglas · se cumplen 7 de 9' })).toBeInTheDocument();
    // Lo que se cumple o no se dice con palabras, no solo con la marca.
    expect(rules()[0]).toHaveTextContent('✓ Se cumple');
    expect(rules()[0]).toHaveTextContent('dani corre deploy.sh');
    expect(rules()[0]).toHaveTextContent('dani es del resto (ni dueño ni del grupo ana) de deploy.sh, con r-x.');
    expect(rules()[4]).toHaveTextContent('✗ Falta');
    expect(rules()[4]).toHaveTextContent('ana no corre deploy.sh');
    expect(rules()[4]).toHaveTextContent('ana es el dueño de deploy.sh, con rwx.');
    expect(screen.getByText('Se puede con 2 comandos.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);

    await type('chgrp ops deploy.sh');
    expect(files()).toEqual([['deploy.sh', '-rwxr-xr-x', 'ana', 'ops']]);
    expect(status()).toHaveTextContent('deploy.sh queda -rwxr-xr-x ana ops. Se cumplen 7 de 9 reglas.');
    expect(onSolved).not.toHaveBeenCalled();
    await type('chmod 650 deploy.sh');
    expect(onSolved).toHaveBeenCalledExactlyOnceWith({ stars: 3, detail: 'En el par: 2 comandos' });
    expect(status()).toHaveTextContent('¡Se cumplen todas las reglas!');
    expect(rules().every((r) => r.textContent?.startsWith('✓ Se cumple'))).toBe(true);
    const lesson = screen.getByRole('region', { name: 'Lo que hizo Linux' });
    expect(within(lesson).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['chgrp ops deploy.sh', 'chmod 650 deploy.sh']);
    // El foco no se pierde, y ya no se ejecuta nada más.
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('readonly');
    await user.type(input, 'x{Enter}');
    expect(onSolved).toHaveBeenCalledTimes(1);
    expect(await axeViolations()).toEqual([]);
  });

  it('un comando mal escrito lo dice y no cuenta; uno que no cambia nada tampoco; u+s se rechaza con su motivo', async () => {
    const { type, input, onSolved } = setup('el-script-no-corre');
    await type('chmod u+s copia.sh');
    expect(status()).toHaveTextContent('chmod: +s pide s: setuid y setgid no entran en este puzzle; solo r, w y x.');
    // La línea mala se queda para corregirla.
    expect(input).toHaveValue('chmod u+s copia.sh');
    await userEvent.clear(input);
    await type('chmod 644 copia.sh');
    expect(status()).toHaveTextContent('No cambió nada: ya estaba así.');
    expect(screen.getByText('Se puede con 1 comando.')).toBeInTheDocument();
    const log = within(screen.getByRole('list', { name: 'Lo que ya escribiste' })).getAllByRole('listitem');
    expect(log.map((li) => li.querySelector('code')?.textContent)).toEqual(['# chmod u+s copia.sh', '# chmod 644 copia.sh']);
    expect(log[0]).toHaveTextContent('✗');
    await type('chmod 700 copia.sh');
    await type('chmod 744 copia.sh');
    // Dos comandos para lo que se podía con uno: 2 estrellas.
    expect(onSolved).toHaveBeenCalledExactlyOnceWith({ stars: 2, detail: '2 comandos (par 1)' });
  });

  it('↑ trae lo anterior, Deshacer quita el último y Volver al comienzo deja todo como al principio', async () => {
    const { type, input, user } = setup('la-carpeta-cerrada');
    await type('chmod 755 privado');
    expect(files()[0]).toEqual(['privado/', 'drwxr-xr-x', 'ana', 'equipo']);
    expect(heard()[0]).toBe('carpeta; dueño lee, escribe, entra; grupo lee, entra; resto lee, entra');
    expect(rules()[6]).toHaveTextContent('✗ Falta');
    expect(screen.getByText('Llevas 1 comando; se puede con 1.')).toBeInTheDocument();
    await user.click(input);
    await user.keyboard('{ArrowUp}');
    expect(input).toHaveValue('chmod 755 privado');
    await user.clear(input);
    await user.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(files()[0]).toEqual(['privado/', 'drwx------', 'ana', 'equipo']);
    expect(status()).toHaveTextContent('Volviste a como estaba antes del último comando.');
    expect(input).toHaveFocus();
    await type('chown carla privado');
    await user.click(screen.getByRole('button', { name: 'Volver al comienzo' }));
    expect(files()[0]).toEqual(['privado/', 'drwx------', 'ana', 'equipo']);
    expect(screen.queryByRole('list', { name: 'Lo que ya escribiste' })).not.toBeInTheDocument();
    expect(screen.getByText('Se puede con 1 comando.')).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('la pista está plegada, y una carpeta sin `x` se explica en la regla', async () => {
    const { user } = setup('el-camino-entero');
    const hint = screen.getByText('Una pista');
    expect(hint.closest('details')).not.toHaveAttribute('open');
    await user.click(hint);
    expect(hint.closest('details')).toHaveAttribute('open');
    expect(rules()[2]).toHaveTextContent('gabi no pasa por proyectos/: es del resto (ni dueño ni del grupo ana), con ---, sin x.');
    expect(rules()[8]).toHaveTextContent('bruno no ve qué hay en proyectos/');
  });
});
