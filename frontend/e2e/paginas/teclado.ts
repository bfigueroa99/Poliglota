// Teclas de verdad: una secuencia en la notación de los retos de Vim (`ciwhola<Esc>`, `<C-r>`, `:w<CR>`) se
// convierte en pulsaciones del teclado del navegador, con el mismo intérprete de notación que usa la app.

import type { Page } from '@playwright/test';
import { parseKeys } from '../../src/vim/keys';

/** Las teclas con nombre del editor y su nombre en Playwright. */
const NOMBRES: Record<string, string> = {
  Esc: 'Escape',
  CR: 'Enter',
  BS: 'Backspace',
  Tab: 'Tab',
  Del: 'Delete',
  Left: 'ArrowLeft',
  Right: 'ArrowRight',
  Up: 'ArrowUp',
  Down: 'ArrowDown',
};

export async function teclear(page: Page, notacion: string): Promise<void> {
  for (const tecla of parseKeys(notacion)) {
    const nombre = NOMBRES[tecla];
    if (nombre) await page.keyboard.press(nombre);
    else if (tecla.startsWith('C-')) await page.keyboard.press(`Control+${tecla.slice(2)}`);
    else await page.keyboard.type(tecla);
  }
}
