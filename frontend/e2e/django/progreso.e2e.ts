// El progreso guardado en el servidor: con la cuenta abierta, cada nivel terminado se sube solo.

import { nivel } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { CLAVE, nombreUnico, progresoEnElServidor } from '../fixtures/servidor';
import { App } from '../paginas/App';
import { Nivel } from '../paginas/Nivel';
import { Perfil } from '../paginas/Perfil';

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
  await jugador.jugar(vim.nivel);
  await expect(jugador.estrellas).toHaveAccessibleName('3 de 3 estrellas');
  const xp = await jugador.xpGanada();

  await expect.poll(async () => (await progresoEnElServidor(page))?.levels[`vim/${vim.nivel.id}`]?.stars).toBe(3);
  expect((await progresoEnElServidor(page))?.xp).toBe(xp);

  await perfil.abrir();
  await perfil.esperarGuardado();
  await expect.poll(() => perfil.xpTotal()).toBe(xp);
});
