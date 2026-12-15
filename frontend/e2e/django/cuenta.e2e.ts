// Las cuentas contra un Django de verdad (sesión con cookie y token CSRF a través del proxy de `vite preview`).

import { expect, test } from '../fixtures/prueba';
import { CLAVE, nombreUnico } from '../fixtures/servidor';
import { Perfil } from '../paginas/Perfil';

test('crea una cuenta desde el perfil: la sesión sobrevive a recargar y se puede cerrar', async ({ page }) => {
  const perfil = new Perfil(page);
  const usuario = nombreUnico('ana');
  await perfil.abrir();
  // El teclado del teléfono no le pone mayúscula ni corrige el usuario.
  const campo = page.getByLabel('Usuario');
  await expect(campo).toHaveAttribute('autocapitalize', 'off');
  await expect(campo).toHaveAttribute('autocorrect', 'off');
  await expect(campo).toHaveAttribute('spellcheck', 'false');
  await perfil.crearCuenta(usuario, CLAVE);
  // Recién creada, la cuenta recibe el progreso de este navegador.
  await perfil.esperarGuardado();

  await page.reload();
  await perfil.esperarSesion(usuario);
  const yo = await page.request.get('/api/auth/me/');
  expect(await yo.json()).toEqual({ user: { username: usuario } });

  await perfil.cerrarSesion();
  await expect(page.getByRole('button', { name: 'Crear cuenta' })).toBeVisible();
  // Cerrada también en el servidor: al recargar sigue fuera.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Crear cuenta' })).toBeVisible();
  expect(await (await page.request.get('/api/auth/me/')).json()).toEqual({ user: null });

  // Con la mayúscula que pone otro teclado también entra, a la misma cuenta.
  await page.getByLabel('Usuario').fill(usuario.toUpperCase());
  await page.getByLabel('Contraseña').fill(CLAVE);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await perfil.esperarSesion(usuario);
});
