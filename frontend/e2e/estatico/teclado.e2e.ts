// El teclado de verdad, que jsdom no tiene: eventos del navegador en el editor Vim y en la mecanografía, el foco que
// sale del editor con Tab, y los caracteres que no están en un teclado de EE. UU. (ñ, tildes, ¡), que el navegador
// entrega como texto escrito y no como una tecla.

import { nivel } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { App } from '../paginas/App';
import { Nivel } from '../paginas/Nivel';
import { Practica } from '../paginas/Practica';
import { teclear } from '../paginas/teclado';
import { exacto } from '../paginas/texto';

test('un reto de Vim rechaza las teclas que no valen, no las cuenta y se resuelve solo al llegar a la meta', async ({ page }) => {
  const vim = nivel('vim');
  const i = vim.nivel.exercises.findIndex((e) => e.kind === 'vim' && e.allowed !== undefined);
  const reto = vim.nivel.exercises[i];
  if (reto.kind !== 'vim' || !reto.allowed) throw new Error('El primer nivel de Vim ya no tiene un reto con teclas permitidas');

  await new App(page).abrir(`#nivel-vim--${vim.nivel.id}`);
  const jugador = new Nivel(page);
  await jugador.empezar(vim.nivel.title);
  for (const ej of vim.nivel.exercises.slice(0, i)) {
    await jugador.responder(ej);
    await jugador.continuar.click();
  }

  await expect(jugador.editorVim).toBeFocused();
  const prohibida = 'x';
  expect(reto.allowed).not.toContain(prohibida);
  await page.keyboard.type(prohibida);
  await expect(page.getByRole('status').filter({ hasText: `En este reto solo valen: ${reto.allowed.join(' ')}` })).toBeVisible();
  await expect(page.getByText(`0 / par ${reto.par} teclas`)).toBeVisible();

  await teclear(page, reto.solution);
  await expect(page.getByText(/^¡(En el par|Bajo par)!/)).toBeVisible();
  await expect(jugador.continuar).toBeFocused();
});

test('el editor Vim libre: borrar, deshacer, rehacer, insertar con tildes, un :s y Tab para salir', async ({ page }) => {
  const practica = new Practica(page);
  await practica.abrir('Vim libre');
  const editor = practica.editorVim;
  await editor.click();
  await expect(editor).toBeFocused();
  await expect(practica.modoVim('NORMAL')).toBeVisible();
  // El texto del editor está en su descripción accesible: «Texto: línea 1: …; línea 2: …».
  const [, linea1, linea2] = /Texto: línea 1: (.*?); línea 2: (.*?); línea 3: /.exec(await practica.textoDelEditor()) ?? [];
  expect(linea1, 'el editor libre empieza con texto de ejemplo').toBeTruthy();
  const empiezaCon = (...lineas: string[]) =>
    new RegExp(`Texto: ${lineas.map((l, i) => `línea ${i + 1}: ${exacto(l)};`).join(' ')}`);

  // dd borra la primera línea; u la devuelve; Ctrl+r la vuelve a borrar.
  await teclear(page, 'dd');
  await expect(editor).toHaveAccessibleDescription(empiezaCon(linea2));
  await teclear(page, 'u');
  await expect(editor).toHaveAccessibleDescription(empiezaCon(linea1, linea2));
  await teclear(page, '<C-r>');
  await expect(editor).toHaveAccessibleDescription(empiezaCon(linea2));

  // Una línea nueva arriba, con caracteres que llegan como texto (¡, ñ, tildes) y no como teclas.
  await teclear(page, 'O');
  await expect(practica.modoVim('INSERTAR')).toBeVisible();
  await page.keyboard.type('¡Señal: acción!');
  await teclear(page, '<Esc>');
  await expect(practica.modoVim('NORMAL')).toBeVisible();
  await expect(editor).toHaveAccessibleDescription(empiezaCon('¡Señal: acción!', linea2));

  // Un comando de la línea de comandos (también con una tilde), que corre con Enter.
  await page.keyboard.type(':s/acción/ACCIÓN/');
  await expect(practica.modoVim('COMANDO')).toBeVisible();
  await teclear(page, '<CR>');
  await expect(practica.modoVim('NORMAL')).toBeVisible();
  await expect(editor).toHaveAccessibleDescription(empiezaCon('¡Señal: ACCIÓN!', linea2));

  // En modo normal, Tab no es de Vim: el foco sale del editor y el texto no cambia.
  await page.keyboard.press('Tab');
  await expect(editor).not.toBeFocused();
  await expect(editor).toHaveAccessibleDescription(empiezaCon('¡Señal: ACCIÓN!', linea2));
});

test('mecanografía libre: la tecla equivocada cuenta como error y no avanza; la ñ y las tildes entran como texto', async ({ page }) => {
  const practica = new Practica(page);
  await practica.abrir('Mecanografía');
  const texto = 'Ñandú, café y acción.';
  await practica.usarMiTexto(texto);

  const caja = practica.cajaMecanografia;
  await expect(caja).toBeFocused();
  // El teclado de la pantalla dice cómo va la primera: la Ñ es Mayús más el meñique derecho.
  await expect(caja).toHaveAccessibleDescription(/(?=.*Mayús)(?=.*meñique derecho)/i);

  await page.keyboard.type('x');
  await expect(page.getByText(/^1\s+error$/)).toBeVisible();
  await expect(caja).toHaveAccessibleDescription(/(?=.*Mayús)(?=.*meñique derecho)/i);

  await page.keyboard.type(texto.slice(0, 4));
  // Lo que sigue es «ú»: primero la tilde y después la letra.
  await expect(caja).toHaveAccessibleDescription(/tilde/);
  await page.keyboard.type(texto.slice(4));

  await expect(page.getByText('¡Listo!').first()).toBeVisible();
  await expect(page.getByText(/^1\s+error$/)).toBeVisible();
  await expect(caja).toBeDisabled();
});

test('el primer nivel de Mecanografía se juega entero con el teclado', async ({ page }) => {
  const meca = nivel('mecanografia');
  await new App(page).abrir(`#nivel-mecanografia--${meca.nivel.id}`);
  const jugador = new Nivel(page);
  await jugador.empezar(meca.nivel.title);
  await jugador.jugar(meca);
  await expect(jugador.estrellas).toHaveAccessibleName('3 de 3 estrellas');
});

test('recargar a mitad de un texto de un nivel sigue en la misma letra, con el error que llevaba (#240)', async ({ page }) => {
  const meca = nivel('mecanografia');
  const i = meca.nivel.exercises.findIndex((e) => e.kind === 'typing');
  const ej = meca.nivel.exercises[i];
  if (ej.kind !== 'typing') throw new Error('El primer nivel de Mecanografía ya no tiene un texto');
  await new App(page).abrir(`#nivel-mecanografia--${meca.nivel.id}`);
  const jugador = new Nivel(page);
  await jugador.empezar(meca.nivel.title);
  for (const antes of meca.nivel.exercises.slice(0, i)) {
    await jugador.responder(antes);
    await jugador.continuar.click();
  }

  await expect(jugador.cajaMecanografia).toBeFocused();
  // Tres letras bien y una tecla que el texto no tiene: un error.
  await page.keyboard.type(ej.text.slice(0, 3));
  await page.keyboard.type('#');
  // La tercera cifra en vivo: «N errores».
  const errores = page.locator('.typing-stats > span').nth(2);
  await expect(errores).toHaveText('1 error');
  // Recargar recién cuando la partida guardada ya trae el error: si no, la prueba mide cuánto tarda en guardarse.
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('poliglota:partida:v1') ?? 'null')?.turn?.typing?.errors))
    .toBe(1);

  await page.reload();
  await expect(jugador.cajaMecanografia).toBeVisible();
  await expect(page.locator('.typing .tc.done')).toHaveCount(3);
  await expect(errores).toHaveText('1 error');
  await jugador.cajaMecanografia.click();
  await page.keyboard.type(ej.text.slice(3));
  await expect(jugador.continuar).toBeVisible();
  await expect(errores).toHaveText('1 error');
});

test('la distribución de España se elige a mitad de un texto de un nivel, sin perder lo escrito, y queda guardada (#238)', async ({ page }) => {
  const meca = nivel('mecanografia');
  const i = meca.nivel.exercises.findIndex((e) => e.kind === 'typing');
  const ej = meca.nivel.exercises[i];
  if (ej.kind !== 'typing') throw new Error('El primer nivel de Mecanografía ya no tiene un texto');
  await new App(page).abrir(`#nivel-mecanografia--${meca.nivel.id}`);
  const jugador = new Nivel(page);
  await jugador.empezar(meca.nivel.title);
  for (const antes of meca.nivel.exercises.slice(0, i)) {
    await jugador.responder(antes);
    await jugador.continuar.click();
  }

  const caja = jugador.cajaMecanografia;
  await expect(caja).toBeFocused();
  await page.keyboard.type(ej.text.slice(0, 3));
  const teclado = page.getByRole('combobox', { name: 'Teclado' });
  await expect(teclado).toHaveValue('latam');
  await expect(page.locator('.keyboard .kb-key', { hasText: /^Ç$/ })).toHaveCount(0);

  await teclado.selectOption('España');
  // El teclado dibujado es el de España, el foco vuelve al texto y lo escrito sigue escrito.
  await expect(page.locator('.keyboard .kb-key', { hasText: /^Ç$/ })).toBeVisible();
  await expect(caja).toBeFocused();
  await expect(page.locator('.typing .tc.done')).toHaveCount(3);
  await page.keyboard.type(ej.text.slice(3));
  await expect(jugador.continuar).toBeVisible();

  // Queda en el progreso: al recargar, el perfil la muestra.
  await new App(page).abrir('#perfil');
  await expect(page.getByRole('combobox', { name: 'Teclado' })).toHaveValue('es');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Teclado' })).toHaveValue('es');
});
