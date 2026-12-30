// El progreso guardado en el servidor: con la cuenta abierta, cada nivel terminado (y cada puzzle) se sube solo.

import { INVERNADERO } from '../../src/puzzles/invernadero/puzzles';
import { nivel } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { CLAVE, nombreUnico, progresoEnElServidor } from '../fixtures/servidor';
import { App } from '../paginas/App';
import { Nivel } from '../paginas/Nivel';
import { Perfil } from '../paginas/Perfil';
import { Puzzles } from '../paginas/Puzzles';

const vim = nivel('vim');

test('con la cuenta abierta, jugar un nivel lo deja guardado en el servidor', async ({ page }) => {
  const perfil = new Perfil(page);
  await perfil.abrir();
  await perfil.crearCuenta(nombreUnico('beto'), CLAVE);
  await perfil.esperarGuardado();

  // El nivel viene del servidor (la API de pistas), no del contenido empaquetado.
  const pistaDelServidor = page.waitForResponse((r) => r.url().endsWith('/api/tracks/vim/') && r.ok());
  await new App(page).abrir(`#nivel-vim--${vim.nivel.id}`);
  await pistaDelServidor;
  const jugador = new Nivel(page);
  await jugador.empezar(vim.nivel.title);
  await jugador.jugar(vim);
  await expect(jugador.estrellas).toHaveAccessibleName('3 de 3 estrellas');
  const xp = await jugador.xpGanada();

  await expect.poll(async () => (await progresoEnElServidor(page))?.levels[`vim/${vim.nivel.id}`]?.stars).toBe(3);
  expect((await progresoEnElServidor(page))?.xp).toBe(xp);

  await perfil.abrir();
  await perfil.esperarGuardado();
  await expect.poll(() => perfil.xpTotal()).toBe(xp);
});

test.describe('con los puzzles ya abiertos en el camino', () => {
  test.use({ caminoAndado: true });

  test('un puzzle del Invernadero también se guarda en el servidor (el tipo nuevo no rechaza el progreso)', async ({ page }) => {
    const perfil = new Perfil(page);
    await perfil.abrir();
    await perfil.crearCuenta(nombreUnico('rosa'), CLAVE);
    await perfil.esperarGuardado();

    const fila = INVERNADERO[0];
    const seccion = new Puzzles(page);
    await seccion.abrir();
    await seccion.jugarRecomendado('Invernadero', fila.title);
    await seccion.invernadero(fila);
    await expect(seccion.aviso).toBeVisible();
    await expect.poll(async () => (await progresoEnElServidor(page))?.puzzles?.[`invernadero/${fila.id}`]?.stars).toBe(3);
  });
});
