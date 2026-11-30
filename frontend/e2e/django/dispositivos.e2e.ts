// Dos dispositivos con la misma cuenta: lo jugado sin cuenta se sube al crearla, y otro navegador (un contexto
// nuevo, sin nada guardado) lo recibe al entrar.

import { nivel } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { CLAVE, nombreUnico, progresoEnElServidor } from '../fixtures/servidor';
import { App } from '../paginas/App';
import { Mapa } from '../paginas/Mapa';
import { Nivel } from '../paginas/Nivel';
import { Perfil } from '../paginas/Perfil';

const vim = nivel('vim');

test('juega sin cuenta, la crea y entra desde otro dispositivo: el nivel aparece hecho', async ({ page, nuevoDispositivo }) => {
  const usuario = nombreUnico('carla');

  // Primer dispositivo: juega sin cuenta y después la crea.
  await new App(page).abrir(`#nivel-vim--${vim.nivel.id}`);
  const jugador = new Nivel(page);
  await jugador.empezar(vim.nivel.title);
  await jugador.jugar(vim.nivel);
  const xp = await jugador.xpGanada();
  const perfil = new Perfil(page);
  await perfil.abrir();
  await perfil.crearCuenta(usuario, CLAVE);
  await expect.poll(async () => (await progresoEnElServidor(page))?.levels[`vim/${vim.nivel.id}`]?.stars).toBe(3);

  // Segundo dispositivo: un navegador sin nada guardado.
  const otro = await nuevoDispositivo();
  const mapa = new Mapa(otro);
  await mapa.abrir('vim');
  await expect(mapa.nivel(vim.nivel.title, 'siguiente')).toBeVisible();

  const otroPerfil = new Perfil(otro);
  await otroPerfil.abrir();
  await otroPerfil.entrar(usuario, CLAVE);
  // La sesión se ve iniciada antes de que llegue el progreso del servidor: se espera a que se junte con el local.
  await expect.poll(() => otroPerfil.xpTotal()).toBe(xp);

  await mapa.abrir('vim');
  await expect(mapa.nivel(vim.nivel.title, 'terminado')).toBeVisible();
  await expect(mapa.nivel(vim.nivel.title, 'terminado').getByRole('img')).toHaveAccessibleName('3 de 3 estrellas');
  await expect(mapa.nivel(vim.siguiente!.title, 'siguiente')).toBeVisible();
  // Y queda también en ese navegador.
  expect((await new App(otro).progreso())?.levels[`vim/${vim.nivel.id}`]?.stars).toBe(3);
});
