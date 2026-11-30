// La consola limpia y la CSP de producción. La vigilancia de fixtures/prueba.ts ya revisa cada prueba; aquí se
// comprueba que la CSP de verdad llega y se cumple (si no, «sin errores de CSP» no diría nada) y se recorren todas
// las pantallas, cargando el contenido de cada pista.

import { ordenDePistas, pista } from '../fixtures/contenido';
import { expect, test } from '../fixtures/prueba';
import { App } from '../paginas/App';
import { Nivel } from '../paginas/Nivel';
import { Practica, type Pestana } from '../paginas/Practica';
import { exacto } from '../paginas/texto';
import { cspDeNginx } from '../servidores/nginx';

test('la página llega con la CSP de nginx y el navegador la hace cumplir', async ({ page, vigilancia }) => {
  const respuesta = await page.goto('/');
  expect(respuesta?.headers()['content-security-policy']).toBe(cspDeNginx());
  expect(respuesta?.headers()['x-frame-options']).toBe('DENY');

  // Un script en línea inyectado a propósito: la CSP lo bloquea y lo avisa. Ese aviso, y solo ese, es esperado.
  vigilancia.permitir(/^consola \(error\): .*inline script.*Content Security Policy/);
  const directiva = await page.evaluate(
    () =>
      new Promise<string>((listo) => {
        document.addEventListener('securitypolicyviolation', (e) => listo(e.effectiveDirective), { once: true });
        const script = document.createElement('script');
        script.textContent = 'window.inyectado = true;';
        document.head.append(script);
        setTimeout(() => listo('ninguna'), 2_000);
      }),
  );
  expect(directiva).toBe('script-src-elem');
  expect(await page.evaluate(() => 'inyectado' in window)).toBe(false);
});

test('cada pista: su mapa, la lección del primer nivel y su primer ejercicio, sin errores de consola ni de CSP', async ({ page }) => {
  const app = new App(page);
  await app.abrir();
  await expect(app.titulo).toHaveText('Aprende a programar jugando');
  for (const id of ordenDePistas()) {
    const t = pista(id);
    const primero = t.worlds[0].levels[0];
    await app.abrir(`#pista-${id}`);
    await expect(app.titulo).toHaveText(t.name);
    await app.abrir(`#nivel-${id}--${primero.id}`);
    const jugador = new Nivel(page);
    await jugador.empezar(primero.title);
    await expect(jugador.consigna).toBeVisible();
  }
});

test('el resto de las pantallas sin servidor: perfil, ranking, práctica, repaso y la prueba de un mundo', async ({ page }) => {
  const app = new App(page);
  await app.abrir('#perfil');
  // Sin servidor, la tarjeta de la cuenta no ofrece entrar ni crear una.
  await expect(page.getByRole('heading', { level: 2, name: 'Cuenta' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Crear cuenta' })).toHaveCount(0);

  await app.ir('Ranking');
  await expect(app.titulo).toHaveText('Ranking');
  // Sin servidor no hay tabla ni períodos que elegir.
  await expect(page.getByRole('group', { name: 'Período' })).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('list')).toHaveCount(0);

  const practica = new Practica(page);
  await app.ir('Práctica');
  for (const pestana of ['Repaso', 'Por pista', 'Vim libre', 'Mecanografía', 'Código'] satisfies Pestana[]) {
    await practica.pestana(pestana);
  }
  await practica.ejecutar.click();
  await expect(practica.lineasDeConsola).toHaveCount(4);

  await app.abrir('#repaso');
  await expect(app.titulo).toHaveText('Nada que repasar hoy');

  const vim = pista('vim');
  await app.abrir('#prueba-vim--0');
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(exacto(vim.worlds[0].title)) })).toBeAttached();
  await expect(new Nivel(page).consigna).toBeVisible();
});
