// @vitest-environment jsdom
// El buscador de lecciones (#239), como lo usa el jugador: se abre con el botón de la barra o con «/», se escribe, se
// recorre con las flechas y Enter lleva a la guía del mundo, en la lección de ese nivel. Esc cierra.

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axeViolations, renderApp, seedProgress } from '../test/utils';

async function openSearch(hash = '#perfil') {
  seedProgress();
  const user = userEvent.setup();
  renderApp(hash);
  await user.click(screen.getByRole('button', { name: 'Buscar en las lecciones' }));
  const dialog = screen.getByRole('dialog', { name: 'Buscar en las lecciones' });
  const field = within(dialog).getByRole('combobox', { name: 'Una palabra o un comando' });
  // El índice llega aparte: mientras, el estado lo dice.
  await waitFor(() => expect(within(dialog).getByRole('status')).not.toHaveTextContent('Cargando'));
  return { user, dialog, field };
}

describe('el buscador de lecciones (#239)', () => {
  it('sin tildes: «codigo» encuentra los niveles, el lector oye cuántos, y Enter abre la guía en ese nivel', async () => {
    const { user, dialog, field } = await openSearch();
    expect(field).toHaveFocus();
    await user.type(field, 'objetos codigo');
    const status = within(dialog).getByRole('status');
    await waitFor(() => expect(status).toHaveTextContent(/^\d+ (nivel|niveles)\.$/));
    const options = within(dialog).getAllByRole('option');
    expect(status).toHaveTextContent(`${options.length} ${options.length === 1 ? 'nivel' : 'niveles'}.`);
    expect(await axeViolations()).toEqual([]);

    // La primera opción es la activa; las flechas la mueven, y la última vuelve a la primera.
    expect(field).toHaveAttribute('aria-activedescendant', options[0].id);
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    if (options.length > 1) {
      await user.keyboard('{ArrowDown}');
      expect(field).toHaveAttribute('aria-activedescendant', options[1].id);
      await user.keyboard('{ArrowUp}');
    }
    await user.keyboard('{ArrowUp}');
    expect(field).toHaveAttribute('aria-activedescendant', options[options.length - 1].id);
    await user.keyboard('{ArrowDown}');
    expect(field).toHaveAttribute('aria-activedescendant', options[0].id);

    const title = within(options[0]).getByText((_, el) => el?.classList.contains('search-result-title') ?? false).textContent!;
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.location.hash).toMatch(/^#guia-[a-z0-9-]+--\d+--[a-z0-9-]+$/);
    // La guía del mundo, con el foco en el título de la lección de ese nivel.
    const heading = await screen.findByRole('heading', { level: 2, name: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) }, { timeout: 4000 });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  }, 15_000);

  it('los comandos de Vim tal cual: `:s` solo trae niveles de Vim, y `<C-r>` la lección de deshacer y rehacer', async () => {
    const { user, dialog, field } = await openSearch();
    await user.type(field, ':s');
    await waitFor(() => expect(within(dialog).getAllByRole('option').length).toBeGreaterThan(0));
    const where = within(dialog).getAllByRole('option').map((o) => o.querySelector('.search-result-where')?.textContent);
    expect(where.every((t) => /^Vim · Mundo \d+: /.test(t ?? ''))).toBe(true);
    expect(within(dialog).getAllByRole('option').map((o) => o.querySelector('.search-result-title')?.textContent)).toContain('Sustituir con :s');

    await user.clear(field);
    // `<` y `{` son teclas especiales para user-event: se escriben escapadas.
    await user.type(field, '{<}C-r>');
    expect(field).toHaveValue('<C-r>');
    await waitFor(() => expect(within(dialog).getAllByRole('option').length).toBeGreaterThan(0));
    expect(within(dialog).getAllByRole('option').map((o) => o.querySelector('.search-result-title')?.textContent)).toContain('Deshacer, rehacer y el punto');
  });

  it('sin resultados lo dice, y Esc cierra y devuelve el foco al botón', async () => {
    const { user, dialog, field } = await openSearch();
    await user.type(field, 'zzyzx');
    // El estado espera a que se deje de escribir: no anuncia «z», «zz», «zzy»…
    expect(within(dialog).getByRole('status')).toHaveTextContent('');
    expect(within(dialog).getByRole('status')).not.toHaveTextContent('Ningún');
    await waitFor(() => expect(within(dialog).getByRole('status')).toHaveTextContent('Ningún nivel nombra «zzyzx».'));
    expect(within(dialog).queryAllByRole('option')).toEqual([]);
    expect(field).toHaveAttribute('aria-expanded', 'false');
    expect(await axeViolations()).toEqual([]);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buscar en las lecciones' })).toHaveFocus();
  });

  it('«/» lo abre desde la pantalla, pero no mientras se escribe en un campo', async () => {
    seedProgress();
    const user = userEvent.setup();
    renderApp('#practica');
    await user.click(screen.getByRole('tab', { name: 'Mecanografía' }));
    const own = screen.getByRole('textbox', { name: 'Tu texto para escribir' });
    await user.type(own, 'a/b');
    expect(own).toHaveValue('a/b');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(screen.getByRole('heading', { level: 1 }));
    await user.keyboard('/');
    const dialog = screen.getByRole('dialog', { name: 'Buscar en las lecciones' });
    // La barra no quedó escrita en el campo del buscador.
    expect(within(dialog).getByRole('combobox')).toHaveValue('');
    expect(within(dialog).getByRole('combobox')).toHaveFocus();
  });

  it('un clic fuera del diálogo lo cierra y el foco vuelve al botón de la barra', async () => {
    const { user, dialog } = await openSearch();
    await user.click(dialog.parentElement!);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Buscar en las lecciones' })).toHaveFocus();
  });

  it('Tab no sale del diálogo', async () => {
    const { user, dialog, field } = await openSearch();
    await user.tab();
    expect(within(dialog).getByRole('button', { name: 'Cerrar' })).toHaveFocus();
    await user.tab();
    expect(field).toHaveFocus();
    await user.tab({ shift: true });
    expect(within(dialog).getByRole('button', { name: 'Cerrar' })).toHaveFocus();
  });
});
