// Las cuentas contra un Django de verdad (sesión con cookie y token CSRF a través del proxy de `vite preview`).

import { expect, test } from '../fixtures/prueba';
import { CLAVE, nombreUnico } from '../fixtures/servidor';
import { revisarConAxe } from '../paginas/diseno';
import { Perfil } from '../paginas/Perfil';

// El servidor de las e2e deja 10 registros por hora desde una IP (accounts/views.py), y la suite entera ya crea 10 cuentas
// (dos en amigos, progreso y ranking; una en cuenta, certificados, dispositivos y examen): no queda ninguna libre. Por eso borrar
// la cuenta (#181) se prueba con la de esta prueba, al final, y no con una nueva: la 11.ª recibiría 429 y caería otra
// prueba, la que llegara última.
test.describe('la cuenta, de punta a punta', () => {
  // La contraseña equivocada al borrar es un 400 esperado, y entrar con la cuenta ya borrada, también.
  test.use({ consolaEsperada: [/status of 400 \(Bad Request\) \[http:\/\/127\.0\.0\.1:\d+\/api\/auth\/(delete|login)\/\]/] });

  test('crea una cuenta desde el perfil: la sesión sobrevive a recargar, se puede cerrar y se puede borrar', async ({ page }) => {
    const perfil = new Perfil(page);
    const usuario = nombreUnico('ana');
    await perfil.abrir();
    // El teclado del teléfono no le pone mayúscula ni corrige el usuario.
    const campo = page.getByLabel('Usuario');
    await expect(campo).toHaveAttribute('autocapitalize', 'off');
    await expect(campo).toHaveAttribute('autocorrect', 'off');
    await expect(campo).toHaveAttribute('spellcheck', 'false');
    await perfil.crearCuenta(usuario, CLAVE);
    // El formulario se desmonta: el foco pasa a la sesión iniciada (que el lector lee), no al <body>.
    await expect(perfil.cuenta.getByText(/Sesión iniciada como/)).toBeFocused();
    // Recién creada, la cuenta recibe el progreso de este navegador.
    await perfil.esperarGuardado();

    await page.reload();
    await perfil.esperarSesion(usuario);
    const yo = await page.request.get('/api/auth/me/');
    expect(await yo.json()).toEqual({ user: { username: usuario } });

    await perfil.cerrarSesion();
    await expect(page.getByRole('button', { name: 'Crear cuenta' })).toBeVisible();
    // «Cerrar sesión» se desmonta: el foco pasa al título de la tarjeta, no al <body>, y el Tab siguiente llega a «Usuario».
    await expect(perfil.cuenta.getByRole('heading', { level: 2, name: 'Cuenta' })).toBeFocused();
    await expect(perfil.cuenta.getByRole('status')).toHaveText('Sesión cerrada.');
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Usuario')).toBeFocused();
    // Cerrada también en el servidor: al recargar sigue fuera.
    await page.reload();
    await expect(page.getByRole('button', { name: 'Crear cuenta' })).toBeVisible();
    expect(await (await page.request.get('/api/auth/me/')).json()).toEqual({ user: null });

    // Con la mayúscula que pone otro teclado también entra, a la misma cuenta.
    await page.getByLabel('Usuario').fill(usuario.toUpperCase());
    await page.getByLabel('Contraseña').fill(CLAVE);
    await page.getByLabel('Contraseña').press('Enter');
    await perfil.esperarSesion(usuario);
    // Con el teclado, el Tab siguiente sigue desde la tarjeta.
    await expect(perfil.cuenta.getByText(/Sesión iniciada como/)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(perfil.cuenta.getByRole('button', { name: 'Cerrar sesión' })).toBeFocused();

    // Borrarla (#181), a 320 px: pregunta en la página y pide la contraseña.
    await page.setViewportSize({ width: 320, height: 800 });
    await perfil.esperarGuardado();
    const xp = await perfil.xpTotal();
    await perfil.cuenta.getByRole('button', { name: 'Borrar mi cuenta' }).click();
    const pregunta = perfil.cuenta.getByRole('alertdialog', { name: 'Borrar mi cuenta' });
    await expect(pregunta).toContainText(`¿Borrar la cuenta ${usuario}?`);
    await expect(pregunta.getByLabel('Tu contraseña')).toBeFocused();
    // Los botones van uno bajo el otro y caben en la tarjeta.
    const tarjeta = (await perfil.cuenta.boundingBox())!;
    for (const nombre of ['No, conservarla', 'Sí, borrar mi cuenta']) {
      const caja = (await pregunta.getByRole('button', { name: nombre }).boundingBox())!;
      expect(caja.x + caja.width).toBeLessThanOrEqual(tarjeta.x + tarjeta.width);
      expect(caja.height).toBeGreaterThanOrEqual(24);
    }
    expect((await revisarConAxe(page)).faltas).toEqual([]);

    await page.keyboard.type('no-es-la-clave');
    await page.keyboard.press('Enter');
    await expect(pregunta.getByRole('alert')).toHaveText('La contraseña no es correcta.');
    await expect(pregunta.getByLabel('Tu contraseña')).toBeFocused();
    expect(await (await page.request.get('/api/auth/me/')).json()).toEqual({ user: { username: usuario } });
    expect((await revisarConAxe(page)).faltas).toEqual([]);

    // Sin la casilla, lo jugado queda en este navegador (con ella, que viene marcada, se borra: Profile lo prueba).
    await pregunta.getByRole('checkbox', { name: 'Borrar también lo jugado en este navegador' }).uncheck();
    await pregunta.getByLabel('Tu contraseña').fill(CLAVE);
    await pregunta.getByLabel('Tu contraseña').press('Enter');
    await expect(perfil.cuenta.getByRole('heading', { level: 2, name: 'Cuenta' })).toBeFocused();
    await expect(perfil.cuenta.getByRole('status')).toHaveText('Cuenta borrada.');
    expect(await (await page.request.get('/api/auth/me/')).json()).toEqual({ user: null });
    await page.reload();
    await expect(page.getByRole('button', { name: 'Crear cuenta' })).toBeVisible();
    expect(await perfil.xpTotal()).toBe(xp);
    // La cuenta ya no existe: entrar con ella no sirve.
    await page.getByLabel('Usuario').fill(usuario);
    await page.getByLabel('Contraseña').fill(CLAVE);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(perfil.cuenta.getByRole('alert')).toContainText('incorrectos');
  });
});

test.describe('con datos que el servidor rechaza', () => {
  // El 400 del servidor es la respuesta esperada: Chrome lo anota en la consola.
  test.use({ consolaEsperada: [/status of 400 \(Bad Request\) \[http:\/\/127\.0\.0\.1:\d+\/api\/auth\/(register|login)\/\]/] });

  test('con el teclado, un «Crear cuenta» o un «Entrar» que el servidor rechaza deja el foco en el botón', async ({ page }) => {
    const perfil = new Perfil(page);
    await perfil.abrir();
    await page.getByLabel('Usuario').fill('ana luz');
    await page.getByLabel('Contraseña').fill('abc');
    // Mientras espera al servidor, el botón no vuelve a mandar (lo prueba Profile.test.tsx), pero no suelta el foco:
    // si lo soltara, el siguiente Tab empezaría desde el principio de la página.
    for (const nombre of ['Crear cuenta', 'Entrar']) {
      const boton = page.getByRole('button', { name: nombre });
      await boton.focus();
      await page.keyboard.press('Enter');
      await expect(perfil.cuenta.getByRole('alert')).toContainText(nombre === 'Entrar' ? 'incorrectos' : 'sin espacios');
      await expect(boton).toBeFocused();
    }
  });

  test('mientras espera al servidor, la tarjeta dice «Entrando…» sin moverse, y axe no encuentra faltas', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // El servidor de las pruebas responde enseguida: el login se demora hasta soltarlo, para ver la espera.
    let soltar = () => {};
    const espera = new Promise<void>((r) => (soltar = r));
    await page.route('**/api/auth/login/', async (route) => {
      await espera;
      await route.continue();
    });
    const perfil = new Perfil(page);
    await perfil.abrir();
    await page.getByLabel('Usuario').fill('nadie');
    await page.getByLabel('Contraseña').fill('clave-larga-123');
    const boton = page.getByRole('button', { name: 'Entrar' });
    // El aviso va debajo de los botones: lo que se movería es el alto de la tarjeta y lo que tiene debajo.
    const alto = async () => (await perfil.cuenta.boundingBox())?.height;
    const antes = await alto();
    await boton.click();
    await expect(perfil.cuenta.getByRole('status')).toHaveText('Entrando…');
    expect(await alto()).toBe(antes);
    expect((await revisarConAxe(page)).faltas).toEqual([]);
    soltar();
    await expect(perfil.cuenta.getByRole('alert')).toContainText('incorrectos');
    await expect(perfil.cuenta.getByRole('status')).toHaveText('');
  });
});
