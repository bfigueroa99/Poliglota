// @vitest-environment jsdom
// Los datos del perfil: importar y borrar piden confirmación en la página, y nada cambia hasta confirmar.

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { emptyProgress } from '../core/game';
import { axeViolations, renderApp, savedProgress, seedProgress } from '../test/utils';

describe('los datos del perfil', () => {
  it('borrar pregunta antes; «No, conservarlo» no borra y devuelve el foco al botón', async () => {
    seedProgress({ xp: 300 });
    const user = userEvent.setup();
    renderApp('#perfil');
    const borrar = screen.getByRole('button', { name: 'Borrar progreso' });
    await user.click(borrar);

    const confirm = screen.getByRole('alertdialog', { name: 'Borrar progreso' });
    expect(confirm).toHaveAccessibleDescription('¿Borrar todo tu progreso? No se puede deshacer.');
    expect(screen.getByRole('button', { name: 'No, conservarlo' })).toHaveFocus();
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'No, conservarlo' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(borrar).toHaveFocus();
    expect(savedProgress().xp).toBe(300);
  });

  it('Esc también cancela', async () => {
    seedProgress({ xp: 300 });
    const user = userEvent.setup();
    renderApp('#perfil');
    await user.click(screen.getByRole('button', { name: 'Borrar progreso' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(savedProgress().xp).toBe(300);
  });

  it('importar muestra lo que trae el archivo y lo aplica al confirmar', async () => {
    seedProgress({ xp: 10 });
    const user = userEvent.setup();
    renderApp('#perfil');
    const file = new File([JSON.stringify({ ...emptyProgress(), xp: 900, onboarded: true })], 'progreso.json', { type: 'application/json' });
    // El selector de archivos está oculto detrás del botón «Importar».
    await user.upload(document.querySelector<HTMLInputElement>('input[type=file]')!, file);

    const confirm = await screen.findByRole('alertdialog', { name: 'Importar progreso' });
    expect(confirm).toHaveAccessibleDescription(/900 XP, 0 niveles/);
    await user.click(screen.getByRole('button', { name: 'Sí, reemplazar' }));
    expect(screen.getByText('Progreso importado.')).toHaveAttribute('role', 'status');
    expect(savedProgress().xp).toBe(900);
  });

  it('lo que trae el archivo y ya cumple un logro se anota solo', async () => {
    seedProgress({ xp: 10 });
    const user = userEvent.setup();
    renderApp('#perfil');
    // Un progreso exportado antes de que existiera «Mil XP»: tiene la XP, no el logro.
    const file = new File([JSON.stringify({ ...emptyProgress(), xp: 1500, onboarded: true })], 'progreso.json', { type: 'application/json' });
    await user.upload(document.querySelector<HTMLInputElement>('input[type=file]')!, file);
    await user.click(await screen.findByRole('button', { name: 'Sí, reemplazar' }));
    expect(savedProgress().xp).toBe(1500);
    expect(savedProgress().achievements).toHaveProperty('xp-1000');
  });

  it('un archivo que no es un progreso se rechaza sin preguntar', async () => {
    seedProgress({ xp: 10 });
    const user = userEvent.setup();
    renderApp('#perfil');
    await user.upload(document.querySelector<HTMLInputElement>('input[type=file]')!, new File(['hola'], 'x.json', { type: 'application/json' }));
    expect(await screen.findByText('Ese archivo no es un progreso de Políglota. Elige el .json que descargaste con «Exportar».')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(savedProgress().xp).toBe(10);
  });
});
