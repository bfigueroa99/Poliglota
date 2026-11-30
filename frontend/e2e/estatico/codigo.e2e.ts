// La zona de código de la Práctica: JavaScript de verdad en un Web Worker, con la CSP de producción en la página.
// jsdom no tiene workers: esto solo se puede probar en un navegador.

import { expect, test } from '../fixtures/prueba';
import { Practica } from '../paginas/Practica';

test.beforeEach(async ({ page }) => {
  await new Practica(page).abrir('Código');
});

test('corre el ejemplo en un worker y muestra lo que imprime', async ({ page }) => {
  const practica = new Practica(page);
  await expect(practica.consola).toContainText('Lo que imprimas con console.log aparece aquí.');
  await practica.ejecutar.click();
  await expect(practica.lineasDeConsola).toHaveText(['1. vim', '2. rust', '3. python', 'Suma: 10']);
  await expect(practica.ejecutar).toBeEnabled();
});

test('el código corre aislado: sin DOM ni almacenamiento de la página, y con await arriba de todo', async ({ page }) => {
  const practica = new Practica(page);
  await practica.correr(
    [
      "console.log(typeof document, typeof window, typeof localStorage);",
      'await new Promise((listo) => setTimeout(listo, 50));',
      "console.log('después de esperar', { n: [1, 2] });",
    ].join('\n'),
  );
  await expect(practica.lineasDeConsola).toHaveText(['undefined undefined undefined', 'después de esperar {"n":[1,2]}']);
});

test('un error del código se muestra en la consola y no rompe la página', async ({ page }) => {
  const practica = new Practica(page);
  await practica.correr("console.log('antes');\nnull.propiedad;");
  await expect(practica.lineasDeConsola).toHaveText(['antes', /^TypeError: Cannot read properties of null/]);
  await practica.correr("console.warn('cuidado'); console.log('sigue andando');");
  await expect(practica.lineasDeConsola).toHaveText(['cuidado', 'sigue andando']);
});

test('Ctrl+Enter ejecuta desde el editor', async ({ page }) => {
  const practica = new Practica(page);
  await practica.codigo.fill("console.log(2 ** 10)");
  await practica.codigo.press('Control+Enter');
  await expect(practica.lineasDeConsola).toHaveText(['1024']);
});

test('un bucle sin fin no cuelga la página: se detiene con el botón o se corta solo a los 3 segundos', async ({ page }) => {
  const practica = new Practica(page);
  await practica.correr('while (true) {}');
  await expect(page.getByRole('button', { name: 'Ejecutando…' })).toBeDisabled();
  // La página sigue respondiendo mientras el worker gira: se puede detener al tiro.
  await practica.detener.click();
  await expect(practica.ejecutar).toBeEnabled();

  await practica.correr('for (;;) {}');
  await expect(practica.lineasDeConsola).toHaveText(['Se cortó a los 3 segundos: ¿hay un bucle que no termina?'], { timeout: 6_000 });
  await expect(practica.ejecutar).toBeEnabled();
});
