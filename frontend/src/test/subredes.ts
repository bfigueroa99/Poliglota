// Subredes en las pruebas de pantalla: escribir cada campo de una configuración con el teclado, campo por campo.

import { screen } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';
import { editableFields } from '../puzzles/subredes/net';
import type { SubredesDef } from '../puzzles/subredes/puzzles';

export async function fillNet(user: ReturnType<typeof userEvent.setup>, puzzle: SubredesDef, values: Readonly<Record<string, string>>): Promise<void> {
  for (const f of editableFields(puzzle)) {
    const box = screen.getByRole('textbox', { name: f.label });
    await user.clear(box);
    if (values[f.key]) await user.type(box, values[f.key]);
  }
}
