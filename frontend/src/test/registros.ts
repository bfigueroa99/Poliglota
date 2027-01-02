// Registros en las pruebas de pantalla: escribir el programa en el editor, tecla por tecla.

import { screen } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';

export async function fillRegistros(user: ReturnType<typeof userEvent.setup>, source: string): Promise<void> {
  const box = screen.getByRole('textbox', { name: 'Programa en ensamblador' });
  await user.clear(box);
  await user.type(box, source);
}
