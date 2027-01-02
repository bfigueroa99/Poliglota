// Maquetar en las pruebas de pantalla: escribir el CSS de una solución en las cajas de texto, como lo pega alguien.

import { screen } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';
import { boxName, type MaquetarDef } from '../puzzles/maquetar/puzzles';

/** El nombre de la caja de texto de la bodega y el de la de cada caja. */
export const BODEGA = 'Declaraciones de .bodega';
export const cajaLabel = (k: number) => `Declaraciones de .${boxName(k).toLowerCase()}, la caja ${boxName(k)}`;

export async function fillLayout(user: ReturnType<typeof userEvent.setup>, solution: MaquetarDef['solution']): Promise<void> {
  const write = async (name: string, text: string) => {
    if (!text) return;
    const box = screen.getByRole('textbox', { name });
    await user.clear(box);
    await user.click(box);
    await user.paste(text);
  };
  await write(BODEGA, solution.bodega);
  for (const [k, text] of (solution.cajas ?? []).entries()) await write(cajaLabel(k), text);
}
